import { NextRequest, NextResponse } from 'next/server'
import { getPaymentProvider } from '@/lib/payments/provider'
import {
  finalizeOrderPayment,
  markPaymentFailed,
  markPaymentProcessing,
  recordRefund,
} from '@/lib/orders'
import { prisma } from '@/lib/db'
import { getSetting, SETTING_KEYS } from '@/lib/settings'
import { sendEmail } from '@/lib/email/provider'
import { adminNotificationEmail } from '@/lib/email/templates'
import { absoluteUrl } from '@/lib/site'

// OreganoPay webhook endpoint. Signature is cryptographically verified before
// any event is processed; unverifiable requests are rejected.

export async function POST(req: NextRequest) {
  const signature = req.headers.get('x-webhook-signature')
  if (!signature) return NextResponse.json({ error: 'Missing signature' }, { status: 400 })

  const rawBody = await req.text()
  const event = await getPaymentProvider().parseWebhookEvent(rawBody, signature)
  if (!event) return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })

  try {
    switch (event.type) {
      case 'payment.succeeded':
        if (event.providerPaymentId) await finalizeOrderPayment(event.providerPaymentId)
        break
      case 'payment.failed':
        if (event.providerPaymentId) {
          await markPaymentFailed(event.providerPaymentId, event.errorMessage ?? 'Payment failed')
        }
        break
      case 'payment.processing':
        if (event.providerPaymentId) await markPaymentProcessing(event.providerPaymentId)
        break
      case 'refund.updated':
        if (event.providerPaymentId && event.refundedCents !== undefined) {
          await recordRefund(event.providerPaymentId, event.refundedCents)
        }
        break
      default:
        break
    }

    // A chargeback can accompany any status — flag it to admin regardless,
    // since nothing else in the app reacts to one and a dispute needs a human.
    if (event.hasChargeback && event.providerPaymentId) {
      await notifyChargeback(event.providerPaymentId)
    }
  } catch (err) {
    console.error('webhook processing error', err)
    // 500 signals the provider to retry the delivery.
    return NextResponse.json({ error: 'Processing error' }, { status: 500 })
  }

  return NextResponse.json({ received: true })
}

async function notifyChargeback(providerPaymentId: string): Promise<void> {
  const adminEmail = await getSetting(SETTING_KEYS.ADMIN_NOTIFICATION_EMAIL)
  if (!adminEmail) return
  const payment = await prisma.payment.findUnique({
    where: { providerPaymentId },
    include: { order: true },
  })
  if (!payment) return
  const note = adminNotificationEmail({
    title: `Chargeback opened — order ${payment.order.orderNumber}`,
    bodyText: `A chargeback has been raised against this order's payment. Check the OreganoPay portal for details and respond before the dispute deadline.`,
    url: absoluteUrl(`/admin/orders/${payment.orderId}`),
  })
  await sendEmail('ADMIN_PAYMENT_ISSUE', { to: adminEmail, ...note }, { orderId: payment.orderId })
}
