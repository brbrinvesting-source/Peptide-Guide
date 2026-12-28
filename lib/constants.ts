// Enum-like string constants (schema stays portable between SQLite/Postgres)

export const ROLES = ['CUSTOMER', 'ADMIN', 'SUPER_ADMIN'] as const
export type Role = (typeof ROLES)[number]

export const ORDER_STATUSES = [
  'PENDING',
  'PAYMENT_PROCESSING',
  'PAID',
  'PROCESSING',
  'SHIPPED',
  'FULFILLED',
  'CANCELLED',
  'REFUNDED',
] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const PAYMENT_STATUSES = [
  'PENDING',
  'PROCESSING',
  'PAID',
  'FAILED',
  'REFUNDED',
  'PARTIALLY_REFUNDED',
] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

export const INVENTORY_REASONS = [
  'INITIAL',
  'RESTOCK',
  'SALE',
  'MANUAL_CORRECTION',
  'DAMAGED',
  'LOST',
  'REFUND_RESTOCK',
  'OTHER',
] as const
export type InventoryReason = (typeof INVENTORY_REASONS)[number]

// Continental (contiguous) US only — Alaska and Hawaii are deliberately
// excluded, since that's currently all this store ships to. This is the
// single source of truth for both the checkout state dropdown and
// server-side address validation, so removing a state here also blocks it
// from being submitted at checkout.
export const SHIPPING_STATES: Record<string, string> = {
  AL: 'Alabama', AZ: 'Arizona', AR: 'Arkansas', CA: 'California',
  CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia',
  ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri',
  MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey',
  NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio',
  OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina',
  SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont',
  VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
  DC: 'District of Columbia',
}

export const RESEARCH_DISCLAIMER_SHORT =
  'For research use only. Not for human or veterinary consumption.'

// CAN-SPAM requires a valid physical postal address in every commercial
// (marketing) email — used only in the broadcast email footer, not in
// transactional emails (order confirmations, password resets, etc.), which
// aren't "commercial" mailings under the Act.
export const BUSINESS_MAILING_ADDRESS = 'All-Access Peptides\n8605 Santa Monica Blvd PMB 515803\nWest Hollywood, California 90069-4109'

export const CHECKOUT_ACKNOWLEDGEMENT_TEXT =
  'I understand and agree that the products purchased through All-Access Peptides are intended for research purposes only and are not intended for human or veterinary consumption.'

export const RESEARCHER_ATTESTATION_TEXT =
  'I certify that I am creating this account as a qualified researcher, or on behalf of a research institution or organization, and that any products purchased through this account will be used solely for laboratory research purposes — not for personal, human, or veterinary use. All-Access Peptides does not provide dosing, titration, or administration guidance of any kind.'

// Registration-time checkboxes required by the payment processor's
// merchant-underwriting compliance review (separate from, and in addition
// to, the researcher attestation above and the site-entry gate in
// SITE_GATE_STATEMENTS).
export const REGISTER_AGE_CERT_TEXT = 'I certify that I am at least 21 years of age.'
export const REGISTER_TERMS_TEXT = 'I agree to the Terms and Conditions and the Research Use Policy.'
export const REGISTER_PRIVACY_TEXT = 'I have read and accept the Privacy Policy.'

export const INDUSTRY_CLASSIFICATIONS = [
  'Academic / university research institution',
  'Biotechnology / pharmaceutical research',
  'Contract research organization (CRO)',
  'Independent / private research',
  'Government or public health research',
  'Other research organization',
] as const

export const RESEARCH_CATEGORIES = [
  'Metabolic & weight management research',
  'Longevity & anti-aging research',
  'Tissue repair & regenerative research',
  'Cognitive & neurological research',
  'Performance & recovery research',
  'General laboratory research',
] as const

// Site-entry gate — shown once per visitor (cookie-gated) before any page
// content is reachable, independent of and prior to account registration.
export const SITE_GATE_MIN_AGE = 21
// The third statement (Terms/Privacy/Research Disclaimer agreement) is
// rendered directly in SiteGateModal with real links rather than as plain
// text here, so there's one source of truth for its wording.
export const SITE_GATE_STATEMENTS = {
  age: `I am ${SITE_GATE_MIN_AGE} years of age or older.`,
  researchUse:
    'I understand that all products are for research use only and are not for human or veterinary consumption.',
}
export const SITE_GATE_COOKIE = 'aap_gate_accepted'

export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

export type StockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'SOLD_OUT'

export function stockStatus(qty: number, lowThreshold: number): StockStatus {
  if (qty <= 0) return 'SOLD_OUT'
  if (qty <= lowThreshold) return 'LOW_STOCK'
  return 'IN_STOCK'
}

export const STOCK_LABELS: Record<StockStatus, string> = {
  IN_STOCK: 'In Stock',
  LOW_STOCK: 'Low Stock',
  SOLD_OUT: 'Sold Out',
}
