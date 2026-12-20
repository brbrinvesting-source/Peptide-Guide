import 'server-only'
import crypto from 'crypto'
import type {
  CreatePaymentParams,
  PaymentIntentResult,
  PaymentProviderAdapter,
  ProviderWebhookEvent,
  RefundResult,
  VerifiedPayment,
} from './provider'
import { absoluteUrl } from '../site'

const API_BASE = 'https://api.oreganopay.com'

function apiKey(): string {
  const key = process.env.OREGANOPAY_API_KEY
  if (!key) throw new Error('OREGANOPAY_API_KEY is not configured')
  return key
}

// Shape of the `data` object returned by /intent/hosted, /intent/{id}, and the
// webhook body (the webhook sends these same fields at the root, with no
// `data` wrapper).
interface OreganoIntent {
  intent_uuid: string
  merchant_reference: string | null
  status: 'succeeded' | 'pending' | 'failed'
  status_detail: string
  redirect_url: string | null
  amount: number
  currency: string
  chargebacks: { id: number; status: string }[]
  refunds: { id: number; amount: number; status: string }[]
}

async function oreganoFetch(
  path: string,
  init: { method: string; body?: unknown; idempotencyKey?: string }
): Promise<Response> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey()}`,
    Accept: 'application/json',
  }
  if (init.idempotencyKey) headers['Idempotency-Key'] = init.idempotencyKey
  if (init.body !== undefined) headers['Content-Type'] = 'application/json'
  return fetch(`${API_BASE}${path}`, {
    method: init.method,
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  })
}

async function readIntent(res: Response, context: string): Promise<OreganoIntent> {
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`OreganoPay ${context} failed (${res.status}): ${text.slice(0, 300)}`)
  }
  const json = (await res.json()) as { data: OreganoIntent }
  return json.data
}

function mapStatus(status: OreganoIntent['status']): VerifiedPayment['status'] {
  switch (status) {
    case 'succeeded':
      return 'PAID'
    case 'failed':
      return 'FAILED'
    default:
      return 'PENDING'
  }
}

export const oreganopayAdapter: PaymentProviderAdapter = {
  name: 'oreganopay',

  async createPaymentIntent(params: CreatePaymentParams): Promise<PaymentIntentResult> {
    const res = await oreganoFetch('/intent/hosted', {
      method: 'POST',
      // One intent per order — a retried request (e.g. a network blip) replays
      // the same result instead of creating a second payment intent.
      idempotencyKey: `order-${params.orderId}`,
      body: {
        amount: params.amountCents,
        currency: params.currency,
        return_url: absoluteUrl(`/checkout/success?orderId=${params.orderId}`),
        customer_details: { email: params.customerEmail },
        merchant_reference: params.orderNumber,
        notification_url: absoluteUrl('/api/webhooks/oreganopay'),
      },
    })
    const data = await readIntent(res, 'intent creation')
    if (!data.redirect_url) throw new Error('OreganoPay did not return a redirect_url for the hosted payment page')
    return { providerPaymentId: data.intent_uuid, redirectUrl: data.redirect_url }
  },

  async verifyPayment(providerPaymentId: string): Promise<VerifiedPayment> {
    const res = await oreganoFetch(`/intent/${providerPaymentId}`, { method: 'GET' })
    const data = await readIntent(res, 'status lookup')
    return {
      providerPaymentId: data.intent_uuid,
      status: mapStatus(data.status),
      amountCents: data.amount,
      currency: data.currency.toLowerCase(),
    }
  },

  async refund(providerPaymentId: string, amountCents?: number): Promise<RefundResult> {
    const res = await oreganoFetch(`/intent/${providerPaymentId}/refund`, {
      method: 'POST',
      idempotencyKey: crypto.randomUUID(),
      body: amountCents !== undefined ? { amount: amountCents } : {},
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(`OreganoPay refund failed (${res.status}): ${text.slice(0, 300)}`)
    }
    // Refunds are processed asynchronously ({"status":"ok"} only confirms
    // acceptance) — the authoritative refunded total is reconciled when the
    // webhook reports the refund as approved.
    return { refundedCents: amountCents ?? 0 }
  },

  async parseWebhookEvent(rawBody: string, signature: string): Promise<ProviderWebhookEvent | null> {
    const secret = process.env.OREGANOPAY_WEBHOOK_SECRET
    if (!secret) {
      console.error('OREGANOPAY_WEBHOOK_SECRET is not configured; rejecting webhook')
      return null
    }
    const expected = `sha256=${crypto.createHmac('sha256', secret).update(rawBody).digest('hex')}`
    const sigBuf = Buffer.from(signature)
    const expectedBuf = Buffer.from(expected)
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null
    }

    let data: OreganoIntent
    try {
      data = JSON.parse(rawBody) as OreganoIntent
    } catch {
      return null
    }

    const hasChargeback = (data.chargebacks ?? []).length > 0
    const approvedRefundCents = (data.refunds ?? [])
      .filter((r) => r.status === 'approved')
      .reduce((sum, r) => sum + r.amount, 0)

    // A refund takes priority: it only ever exists against an already-
    // succeeded intent, so there's nothing else to report in that delivery.
    if (approvedRefundCents > 0) {
      return {
        type: 'refund.updated',
        providerPaymentId: data.intent_uuid,
        refundedCents: approvedRefundCents,
        hasChargeback,
      }
    }

    switch (data.status) {
      case 'succeeded':
        return { type: 'payment.succeeded', providerPaymentId: data.intent_uuid, amountCents: data.amount, hasChargeback }
      case 'failed':
        return {
          type: 'payment.failed',
          providerPaymentId: data.intent_uuid,
          errorMessage: data.status_detail || 'Payment failed',
          hasChargeback,
        }
      case 'pending':
        // 'awaiting_authorisation' means the intent has been submitted and is
        // mid-flow (closer to Stripe's "processing"); 'awaiting_redirect' is
        // just the initial state and needs no action yet.
        if (data.status_detail === 'awaiting_authorisation') {
          return { type: 'payment.processing', providerPaymentId: data.intent_uuid, hasChargeback }
        }
        return { type: 'other', providerPaymentId: data.intent_uuid, hasChargeback }
      default:
        return { type: 'other', providerPaymentId: data.intent_uuid, hasChargeback }
    }
  },
}
