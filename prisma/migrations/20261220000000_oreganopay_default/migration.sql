-- Payment.provider default follows the switch from Stripe to OreganoPay.
-- Existing rows (all "stripe") are left as an accurate historical record —
-- only the default for newly-created rows changes.
ALTER TABLE "Payment" ALTER COLUMN "provider" SET DEFAULT 'oreganopay';
