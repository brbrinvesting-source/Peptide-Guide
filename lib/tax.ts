import 'server-only'
import { getSetting, SETTING_KEYS } from './settings'

// Sales tax. Provider is configurable:
//   'flat' — a single flat basis-points rate from settings, applied to every
//            order regardless of destination. This is an approximation, not
//            real destination-based tax calculation — review the configured
//            rate(s) against actual nexus/state obligations.
//   'none' — no tax collected (only if legally appropriate)

export interface TaxDestination {
  line1: string
  line2?: string | null
  city: string
  state: string
  postalCode: string
}

export interface TaxResult {
  taxCents: number
  provider: string
}

export async function calculateTax(params: {
  merchandiseTotalCents: number
  shippingCents: number
  destination: TaxDestination
}): Promise<TaxResult> {
  const provider = await getSetting(SETTING_KEYS.TAX_PROVIDER)

  if (provider === 'none') return { taxCents: 0, provider: 'none' }

  // 'flat' is the only remaining real provider.
  const bps = parseInt(await getSetting(SETTING_KEYS.TAX_FLAT_RATE_BPS), 10) || 0
  return {
    taxCents: Math.round(((params.merchandiseTotalCents + params.shippingCents) * bps) / 10_000),
    provider: 'flat',
  }
}
