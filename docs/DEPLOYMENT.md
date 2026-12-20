# Deployment Guide

## 1. Requirements

- Node.js 20+ (22 recommended)
- A **Postgres** database (this project uses Netlify DB, which is Neon under the hood — provision
  it from the Netlify site's **Database** tab)
- An **OreganoPay** account (payments, via its hosted-page flow)
- A transactional email provider (Resend supported out of the box)
- A host that supports Next.js SSR **with a persistent or external file store** for COA PDFs —
  this project deploys on **Netlify**, whose functions have an *ephemeral* filesystem (see §7)

## 2. Database

The schema targets Postgres directly (`prisma/schema.prisma`, `datasource db { provider =
"postgresql" }`), with a single `DATABASE_URL`. On Netlify DB (Neon-based, built-in — not the
older Neon marketplace extension), there is only ever one connection string provided; there's no
separate pooled/direct pair to choose between the way raw Neon exposes.

**The app connects via Prisma's Neon serverless driver adapter** (`lib/db.ts`, `@prisma/adapter-neon`
+ `@neondatabase/serverless`), not a raw Postgres connection. This matters for cost: a standard
Prisma client holds a persistent connection pool open for the life of the process, which on a
warm serverless function container can keep Neon's database "active" — and billing compute —
indefinitely, even with zero real traffic, because it never idles long enough to auto-suspend
regardless of how aggressive the sleep-on-inactivity setting is. If you ever see database compute
dominating your Netlify credit usage despite low traffic, this connection-management mismatch is
the first thing to check. The Neon driver adapter is built specifically for serverless lifecycles
to avoid it. (It needs the WebSocket path, not plain HTTP, because this app uses
`prisma.$transaction(...)` — Neon's stateless HTTP mode doesn't support interactive transactions.)

To bootstrap a brand new database (only needed once, or after a schema change
with no migrations committed yet):

```bash
DATABASE_URL="<your Postgres connection string>" npx prisma migrate dev --name init
```

This creates `prisma/migrations/` and applies it directly. Commit and push that folder — every
subsequent Netlify build runs `prisma migrate deploy` automatically (it's part of the `build`
script in `package.json`), so future schema changes just need a normal migration committed to
the repo; no manual production migration step required after this first one.

Notes:
- All money fields are integer cents — no decimal-type concerns.
- Search uses `contains`; on Postgres add `mode: 'insensitive'` in the catalog/COA queries or
  add trigram indexes if case-sensitivity becomes an issue.

## 3. Environment variables

See `.env.example` for the full annotated list. Production checklist:

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | ✅ | Postgres connection string (see §2 — app connects via the Neon serverless driver adapter) |
| `NEXT_PUBLIC_SITE_URL` | ✅ | `https://all-accesspeptides.com` — used in emails/redirects |
| `SITE_TIMEZONE` | recommended | IANA zone for displayed dates (default `America/Los_Angeles`). Without it the host's zone (UTC on Netlify) is used, so evening orders show the next day |
| `OREGANOPAY_API_KEY` | ✅ | Live API key (the key itself determines live vs. sandbox) |
| `OREGANOPAY_WEBHOOK_SECRET` | ✅ | From the OreganoPay portal's webhook/integration config |
| `POSTMARK_API_TOKEN` | ✅ | Or `RESEND_API_KEY`, or `EMAIL_PROVIDER=console` (dev only) |
| `CRON_SECRET` | ✅ | Long random string for the abandoned-cart endpoint |
| `FILE_STORAGE_DIR` | not on Netlify | COA PDFs use Netlify Blobs automatically on Netlify; this only matters for local dev (see §8) |
| `SHIPPO_API_KEY` | only if used | Required for any shipping method set to "Live carrier rate" in Admin -> Settings |
| `INITIAL_ADMIN_EMAIL` / `INITIAL_ADMIN_PASSWORD` | once | Bootstraps/promotes the Super Admin automatically on every build (idempotent — safe to leave set, or remove after the first successful deploy) |

## 4. OreganoPay configuration

1. **API key**: from the OreganoPay portal. The same key value is used for both sandbox and
   production — which mode applies is determined by the key itself, not the URL.
2. **Webhook**: set the webhook secret in the OreganoPay portal's integration config, and copy it
   into `OREGANOPAY_WEBHOOK_SECRET`. The app sends its own `notification_url`
   (`https://<site>/api/webhooks/oreganopay`) on every payment intent it creates, so no separate
   endpoint registration is needed in the portal.
3. **Tax**: this app does not calculate destination-based sales tax automatically — Admin →
   Settings → Tax uses a single flat basis-points rate (or `none`) applied to every order
   regardless of destination. Set a real rate there; review it against actual nexus/filing
   obligations, since it is an approximation, not per-state calculation.
4. Test with a sandbox API key first; see OreganoPay's Test Cards documentation for simulating
   outcomes before switching to the live key.

## 5. Shipping (live carrier rates, optional)

Shipping methods default to flat prices set in Admin → Settings. To offer live-calculated rates
(e.g. 2-Day Air, Next Day Air):

1. Create a [Shippo](https://goshippo.com) account and grab an API token (Settings → API) →
   set `SHIPPO_API_KEY`.
2. In **Admin → Settings → Shipping origin & packaging**, fill in the ship-from street address
   (city/state/ZIP default to Glendale, CA 91206) and typical package dimensions.
3. In **Admin → Settings → Shipping methods**, add a method with rate type "Live carrier rate"
   and a Shippo service token (e.g. `ups_second_day_air`, `ups_next_day_air`). Token names vary by
   account/carrier setup — if a token 404s with "not available for that address," check the
   server logs for `Shippo: no rate for service "..."`, which lists every token your account
   actually returned so you can copy the exact spelling.
4. Set an accurate **shipping weight** per product in **Admin → Products** (defaults to 4 oz) —
   live rates are calculated from real package weight, so this matters for pricing accuracy.

The live rate is always recalculated server-side at order creation regardless of what the
customer's browser displayed — the client-side quote is preview-only.

## 6. First deploy

```bash
npm ci
npx prisma migrate deploy
npm run db:seed                  # idempotent; never overwrites admin-edited content
INITIAL_ADMIN_EMAIL=... INITIAL_ADMIN_PASSWORD=... npm run create-admin
npm run build
npm start
```

Then in **Admin → Settings** configure: contact info, shipping methods + free-shipping
threshold, tax provider, sender identity, admin notification email, welcome discount, and review
all legal pages (seeded text is placeholder language).
Set prices/inventory in **Admin → Products / Inventory** and upload COAs in **Admin → COA
Management** — nothing is hard-coded.

## 7. Scheduled jobs

Two Netlify Scheduled Functions already run automatically — no external cron service or manual
scheduling needed. Both are picked up automatically on deploy since `netlify.toml` points Netlify
at the `netlify/functions` directory.

| Function | Calls | Schedule | Purpose |
|---|---|---|---|
| `abandoned-carts-cron.mts` | `POST /api/cron/abandoned-carts` | Every 30 minutes | Abandoned-cart reminder emails |
| `points-reminder-cron.mts` | `POST /api/cron/points-reminder` | Daily, 16:00 UTC | "You have points waiting" reminder (Admin -> Settings -> Rewards reminder email controls whether it's on, how often a given customer is actually emailed, and the minimum balance) |

The only setup step is setting `CRON_SECRET` in Netlify's environment variables (same value every
route and scheduled function reads) — generate one with:

```
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

If `CRON_SECRET` isn't set, a scheduled function logs a warning and skips its run rather than
failing loudly — check the function's logs in Netlify (Functions tab) if an expected email isn't
going out.

If you ever need to trigger either manually instead of waiting for its schedule:

```
curl -s -X POST -H "Authorization: Bearer $CRON_SECRET" https://<site>/api/cron/abandoned-carts
curl -s -X POST -H "Authorization: Bearer $CRON_SECRET" https://<site>/api/cron/points-reminder
```

## 8. File storage (COAs & product images)

- COA PDFs are stored **outside** the public web root and streamed only to authenticated users
  via `/api/coa/[id]/file`. `lib/storage.ts` picks the backend automatically:
  - **On Netlify** (`NETLIFY=true`, set automatically in every Netlify build/function runtime):
    files go to **Netlify Blobs** — durable, survives deploys, no extra credentials needed.
  - **Everywhere else** (plain `next dev` locally): falls back to the local filesystem at
    `FILE_STORAGE_DIR` (default `./storage`), so local development needs no Netlify-specific
    setup. This path is **not durable** on a serverless host — it exists for local dev only.
  - The interface (`storeFile`/`readStoredFile`/`deleteStoredFile`) is deliberately small so a
    different backend (S3, R2) could replace either branch later without touching call sites.
    Each caller passes a `store` name (see `STORES` in `lib/storage.ts`) so COA documents and
    product images never collide.
- Admin-uploaded product images use the same storage backend as COAs (Netlify Blobs on Netlify,
  local filesystem otherwise) and are served publicly, unauthenticated, through
  `/api/uploads/products/[...key]`. You can still paste an external image URL instead if you'd
  rather host images on your own CDN/bucket.

## 9. Hosting notes (Netlify)

- The repo includes `netlify.toml`, already configured for Netlify's official Next.js runtime
  (`@netlify/plugin-nextjs`) — connecting the GitHub repo as a new Netlify site should need no
  extra build configuration.
- **Netlify's functions have an ephemeral filesystem** — both COA PDFs and admin-uploaded
  product image files are safe from this, since `lib/storage.ts` uses Netlify Blobs for both
  on Netlify (see §8).
- HTTPS is provisioned automatically once a custom domain's DNS is verified in Netlify's
  **Domain management**.

## 10. Post-deploy verification

1. Register a customer → verify email → welcome email contains a unique `WELCOME-…` code.
2. Set a price/inventory on one product → buy it with an OreganoPay sandbox test card.
3. Confirm: order goes PAID, inventory decrements, confirmation email sends, webhook log clean.
4. Test a declined card from OreganoPay's sandbox test-card list: order shows FAILED, inventory
   unchanged, promo not consumed.
5. Upload a COA → verify View COA appears on the product card, product page, and COA center.
