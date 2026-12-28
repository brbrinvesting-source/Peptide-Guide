# Merchant compliance changes (Dec 2026)

Tracks what was disabled in response to the payment processor's merchant-
underwriting compliance review, and exactly how to turn each thing back on
once payment integration is live. Nothing listed here was deleted — all
configuration (bulk tiers, promo codes, points balances, referral settings)
is preserved and will resume exactly as configured once re-enabled.

## What was disabled and why

The compliance report flagged "sale offers and consumer promotions" (bulk
discounts, promo codes, BOGO-style offers) as making the site look like a
consumer store rather than a research-use supplier. Discussed in the same
conversation and extended to loyalty points and the referral discount for
the same reason, since both are also discount/incentive mechanisms.

| Feature | Where it's controlled | State as of this change |
|---|---|---|
| Bulk-order discount pricing | Admin → Settings → Discounts → "Bulk discount pricing" (new toggle, `discounts.bulkEnabled`) | **Disabled** (set in code, no DB row existed yet so this took effect immediately) |
| Customer-entered promo codes | Admin → Settings → Discounts → "Customer promo codes" (new toggle, `discounts.promoCodesEnabled`) | **Disabled** (same as above — new setting, took effect immediately) |
| Welcome promo (`WELCOME20` auto-emailed to new customers) | Admin → Settings → Discounts → "Welcome promo" (pre-existing toggle, `discounts.welcomeEnabled`) | **Needs a manual flip** — this setting already existed in the database with a seeded value, so a code change alone does not turn it off. Go to Admin → Settings and set it to Disabled. |
| Rewards / loyalty points program | Admin → Settings → Rewards points → "Points program" (pre-existing toggle, `rewards.pointsEnabled`) | **Needs a manual flip** — same reason as above. |
| Referral program (automatic 10% first-order discount + bonus points) | Admin → Settings → Rewards points → "Referral program" (pre-existing toggle, `rewards.referralEnabled`) | **Needs a manual flip** — same reason as above. |

**Why some needed a manual flip and some didn't:** settings are stored in
the database, read with a code-level fallback default only when no row
exists yet. Pre-existing settings (welcome promo, points, referral) already
had a saved value in production, so changing the code default has no effect
on the live site — only an admin changing them in the Settings UI does.
Brand-new settings (bulk discount enabled, promo codes enabled) had no row
yet, so their code default of `false` took effect immediately on deploy.

## Code changes made

- `lib/settings.ts` — added `BULK_DISCOUNT_ENABLED` and `PROMO_CODES_ENABLED`
  settings, both defaulting to `false`. `getBulkTiers()` now returns `[]`
  whenever bulk discounts are disabled (the configured tiers in
  `discounts.bulkTiers` are left untouched for when it's re-enabled).
- `lib/pricing.ts` — `validatePromoCode()` now rejects every code while
  `discounts.promoCodesEnabled` is not `true` (covers both a customer
  entering a new code and re-validation of an already-attached one).
- `app/admin/settings/SettingsForms.tsx` — added the two new toggles to the
  Discounts section.
- `app/page.tsx` — removed homepage copy that advertised "Automatic bulk
  pricing, one promo code per order" (the specific line the compliance scan
  flagged).
- `app/cart/page.tsx` — promo code input field now hidden while promo codes
  are disabled; removed the "one promo code per order, bulk discounts stack"
  footer copy.
- `app/account/page.tsx` — the welcome first-order-discount panel now also
  checks the welcome-promo enabled setting, so an account that already had
  an unredeemed welcome code stops displaying it once the setting is turned
  off.
- `app/verify-email/page.tsx` — the post-verification message no longer
  promises a "first-order discount code" when the welcome promo is disabled.
- Bulk-pricing badges/panels on the catalog, product pages, and cart lines
  were already conditional on tiers existing, so they disappear automatically
  once bulk discounts are disabled — no separate code change needed there.

## To re-enable everything after payment integration

1. Admin → Settings → Discounts: set "Bulk discount pricing" and "Customer
   promo codes" back to Enabled, and set "Welcome promo" back to Enabled.
2. Admin → Settings → Rewards points: set "Points program" and "Referral
   program" back to Enabled.
3. Restore the homepage/cart copy removed above if you want the marketing
   language back (not required functionally — the features work either way
   once the toggles above are flipped).
