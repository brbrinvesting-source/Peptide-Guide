'use client'

import { useActionState, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  saveContentPageAction,
  saveSettingsAction,
  saveShippingMethodAction,
  setHeroMediaAction,
  type AdminActionState,
} from '@/app/actions/admin'
import { Alert, SubmitButton } from '@/components/forms'

const K = {
  STORE_NAME: 'store.name',
  STORE_CONTACT_EMAIL: 'store.contactEmail',
  STORE_CONTACT_INFO: 'store.contactInfo',
  FREE_SHIPPING_THRESHOLD_CENTS: 'shipping.freeThresholdCents',
  SHIP_FROM_NAME: 'shipping.fromName',
  SHIP_FROM_LINE1: 'shipping.fromLine1',
  SHIP_FROM_LINE2: 'shipping.fromLine2',
  SHIP_FROM_CITY: 'shipping.fromCity',
  SHIP_FROM_STATE: 'shipping.fromState',
  SHIP_FROM_ZIP: 'shipping.fromZip',
  SHIP_FROM_PHONE: 'shipping.fromPhone',
  SHIP_PACKAGE_LENGTH_IN: 'shipping.packageLengthIn',
  SHIP_PACKAGE_WIDTH_IN: 'shipping.packageWidthIn',
  SHIP_PACKAGE_HEIGHT_IN: 'shipping.packageHeightIn',
  SHIP_PACKAGING_BUFFER_OZ: 'shipping.packagingBufferOz',
  SHIPPING_INSURANCE_ENABLED: 'shipping.insuranceEnabled',
  SHIPPING_INSURANCE_TIERS: 'shipping.insuranceTiers',
  BULK_TIERS: 'discounts.bulkTiers',
  BULK_DISCOUNT_ENABLED: 'discounts.bulkEnabled',
  PROMO_CODES_ENABLED: 'discounts.promoCodesEnabled',
  WELCOME_DISCOUNT_PERCENT: 'discounts.welcomePercent',
  WELCOME_PROMO_ENABLED: 'discounts.welcomeEnabled',
  WELCOME_PROMO_CODE: 'discounts.welcomeCode',
  POINTS_PROGRAM_ENABLED: 'rewards.pointsEnabled',
  POINTS_EARN_CENTS_PER_POINT: 'rewards.earnCentsPerPoint',
  POINTS_REDEMPTION_PER_DOLLAR: 'rewards.redemptionPerDollar',
  POINTS_REMINDER_ENABLED: 'rewards.reminderEnabled',
  POINTS_REMINDER_INTERVAL_DAYS: 'rewards.reminderIntervalDays',
  POINTS_REMINDER_MIN_POINTS: 'rewards.reminderMinPoints',
  REFERRAL_PROGRAM_ENABLED: 'rewards.referralEnabled',
  REFERRAL_POINTS_MULTIPLIER: 'rewards.referralMultiplier',
  REFERRAL_FIRST_ORDER_DISCOUNT_PERCENT: 'rewards.referralFirstOrderPercent',
  LOW_STOCK_DEFAULT_THRESHOLD: 'inventory.lowStockDefault',
  ABANDONED_CART_DELAY_MINUTES: 'email.abandonedCartDelayMinutes',
  ABANDONED_CART_SUBJECT: 'email.abandonedCartSubject',
  EMAIL_SENDER_NAME: 'email.senderName',
  EMAIL_SENDER_ADDRESS: 'email.senderAddress',
  WELCOME_SENDER_NAME: 'email.welcomeSenderName',
  WELCOME_SENDER_ADDRESS: 'email.welcomeSenderAddress',
  BROADCAST_SENDER_NAME: 'email.broadcastSenderName',
  BROADCAST_SENDER_ADDRESS: 'email.broadcastSenderAddress',
  ADMIN_NOTIFICATION_EMAIL: 'email.adminNotificationAddress',
  TAX_PROVIDER: 'tax.provider',
  TAX_FLAT_RATE_BPS: 'tax.flatRateBps',
  RESEARCHER_ATTESTATION_VERSION: 'legal.researcherAttestationVersion',
  HERO_MEDIA_URL: 'homepage.heroMediaUrl',
  HERO_MEDIA_TYPE: 'homepage.heroMediaType',
}

interface ShippingMethodRow {
  id: string
  name: string
  price: string
  deliveryEstimate: string
  active: boolean
  freeShippingEligible: boolean
  sortOrder: number
  rateType: string
  carrierServiceToken: string
}

interface ContentPageRow {
  slug: string
  title: string
  body: string
  version: string
}

function SettingsSection({
  title,
  children,
  description,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  const [state, formAction] = useActionState<AdminActionState, FormData>(saveSettingsAction, {})
  return (
    <section className="panel p-5">
      <p className="microlabel text-gold">{title}</p>
      {description && <p className="mt-1.5 text-xs text-muted">{description}</p>}
      <form action={formAction} className="mt-4 space-y-3">
        {state.error && <Alert kind="error">{state.error}</Alert>}
        {state.success && <Alert kind="success">{state.success}</Alert>}
        {children}
        <SubmitButton className="btn btn-outline btn-sm" pendingLabel="Saving…">
          Save
        </SubmitButton>
      </form>
    </section>
  )
}

const HERO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'video/mp4', 'video/webm']
const HERO_CHUNK_BYTES = 4 * 1024 * 1024 // stays well under Netlify's ~6MB per-request platform cap

function HeroMediaSection({ url, type }: { url: string; type: string }) {
  // The upload form is deliberately NOT a Server Action — a video of any
  // real size needs to be split into pieces and posted one at a time to
  // /api/admin/hero-chunk (see that route for why), which a <form action>
  // can't express. The URL and Remove forms stay as Server Actions since
  // their bodies are tiny.
  //
  // All three are independent forms — a shared <form> would bundle the file
  // input's bytes into every submit regardless of which button was clicked
  // (the browser serializes every field into the request), so pasting a URL
  // after selecting an oversized file still sent the file along and hit
  // Netlify's platform request-size cap.
  const [urlState, urlAction] = useActionState<AdminActionState, FormData>(setHeroMediaAction, {})
  const [removeState, removeAction] = useActionState<AdminActionState, FormData>(setHeroMediaAction, {})
  const router = useRouter()
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [uploadError, setUploadError] = useState('')
  const [uploadSuccess, setUploadSuccess] = useState('')

  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const input = form.elements.namedItem('heroFile') as HTMLInputElement
    const file = input.files?.[0]
    setUploadError('')
    setUploadSuccess('')
    if (!file) {
      setUploadError('Choose a file to upload.')
      return
    }
    if (!HERO_MIME_TYPES.includes(file.type)) {
      setUploadError('File must be JPEG, PNG, WebP, AVIF, MP4, or WebM.')
      return
    }

    setUploading(true)
    setProgress(0)
    try {
      const uploadId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
      const total = Math.max(1, Math.ceil(file.size / HERO_CHUNK_BYTES))

      for (let i = 0; i < total; i++) {
        const chunk = file.slice(i * HERO_CHUNK_BYTES, (i + 1) * HERO_CHUNK_BYTES)
        const body = new FormData()
        body.set('phase', 'chunk')
        body.set('uploadId', uploadId)
        body.set('index', String(i))
        body.set('chunk', chunk)
        const res = await fetch('/api/admin/hero-chunk', { method: 'POST', body })
        if (!res.ok) {
          const data = await res.json().catch(() => ({}) as { error?: string })
          throw new Error(data.error || `Upload failed on part ${i + 1} of ${total}.`)
        }
        setProgress(Math.round(((i + 1) / total) * 100))
      }

      const finalizeBody = new FormData()
      finalizeBody.set('phase', 'finalize')
      finalizeBody.set('uploadId', uploadId)
      finalizeBody.set('total', String(total))
      finalizeBody.set('mimeType', file.type)
      const finalizeRes = await fetch('/api/admin/hero-chunk', { method: 'POST', body: finalizeBody })
      const finalizeData = await finalizeRes.json().catch(() => ({}) as { error?: string })
      if (!finalizeRes.ok) throw new Error(finalizeData.error || 'Could not finalize the upload.')

      setUploadSuccess('Homepage hero media updated.')
      form.reset()
      router.refresh()
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <section className="panel p-5">
      <p className="microlabel text-gold">Homepage hero media</p>
      <p className="mt-1.5 text-xs text-muted">
        Replaces the branded vial graphic on the right side of the homepage hero with a custom
        photo or short looping video. Not tied to any product. Leave empty to show the default
        placeholder.
      </p>
      {url ? (
        <div className="mt-4 aspect-square w-full max-w-[220px] overflow-hidden rounded-md border border-line">
          {type === 'video' ? (
            <video src={url} autoPlay muted loop playsInline className="h-full w-full object-cover" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="Current hero media" className="h-full w-full object-cover" />
          )}
        </div>
      ) : (
        <p className="mt-4 text-xs text-muted">No custom hero media set — showing the default vial placeholder.</p>
      )}

      <form onSubmit={handleUpload} className="mt-4 space-y-3">
        {uploadError && <Alert kind="error">{uploadError}</Alert>}
        {uploadSuccess && <Alert kind="success">{uploadSuccess}</Alert>}
        <label className="microlabel block">
          Upload image or video
          <input
            type="file"
            name="heroFile"
            accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm"
            disabled={uploading}
            className="field mt-1.5"
          />
          <span className="mt-1 block text-[0.65rem] normal-case text-muted">
            JPEG, PNG, WebP, AVIF, MP4, or WebM, up to 150 MB — uploaded in small pieces
            automatically so a single large video isn&apos;t capped by Netlify&apos;s per-request
            size limit. Video autoplays muted and loops.
          </span>
        </label>
        <button type="submit" className="btn btn-outline btn-sm" disabled={uploading}>
          {uploading ? `Uploading… ${progress}%` : 'Upload'}
        </button>
      </form>

      <form action={urlAction} className="mt-4 space-y-3 border-t border-line pt-4">
        {urlState.error && <Alert kind="error">{urlState.error}</Alert>}
        {urlState.success && <Alert kind="success">{urlState.success}</Alert>}
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <label className="microlabel block">
            …or media URL (for a video over 6 MB — host it elsewhere and link it here)
            <input type="url" name="heroUrl" placeholder="https://…" className="field mt-1.5" />
          </label>
          <label className="microlabel block">
            Type
            <select name="heroUrlType" defaultValue="video" className="field mt-1.5">
              <option value="image">Image</option>
              <option value="video">Video</option>
            </select>
          </label>
        </div>
        <SubmitButton className="btn btn-outline btn-sm" pendingLabel="Saving…">
          Use URL
        </SubmitButton>
      </form>

      {url && (
        <form action={removeAction} className="mt-4 border-t border-line pt-4">
          {removeState.error && <Alert kind="error">{removeState.error}</Alert>}
          {removeState.success && <Alert kind="success">{removeState.success}</Alert>}
          <input type="hidden" name="remove" value="1" />
          <SubmitButton className="btn btn-outline btn-sm" pendingLabel="Removing…">
            Remove current hero media
          </SubmitButton>
        </form>
      )}
    </section>
  )
}

function Field({
  label,
  name,
  defaultValue,
  hint,
  type = 'text',
}: {
  label: string
  name: string
  defaultValue: string
  hint?: string
  type?: string
}) {
  return (
    <label className="microlabel block">
      {label}
      <input type={type} name={name} defaultValue={defaultValue} className="field mt-1.5" />
      {hint && <span className="mt-1 block text-[0.65rem] normal-case text-muted">{hint}</span>}
    </label>
  )
}

export function SettingsForms({
  settings,
  defaults,
  shippingMethods,
  contentPages,
}: {
  settings: Record<string, string>
  defaults: Record<string, string>
  shippingMethods: ShippingMethodRow[]
  contentPages: ContentPageRow[]
}) {
  const v = (key: string) => settings[key] ?? defaults[key] ?? ''

  return (
    <div className="mt-6 grid gap-5 lg:grid-cols-2">
      <SettingsSection title="Store">
        <Field label="Business name" name={K.STORE_NAME} defaultValue={v(K.STORE_NAME)} />
        <Field label="Contact email" name={K.STORE_CONTACT_EMAIL} defaultValue={v(K.STORE_CONTACT_EMAIL)} />
        <label className="microlabel block">
          Contact information (footer / contact page)
          <textarea name={K.STORE_CONTACT_INFO} rows={3} defaultValue={v(K.STORE_CONTACT_INFO)} className="field mt-1.5" />
        </label>
      </SettingsSection>

      <HeroMediaSection url={v(K.HERO_MEDIA_URL)} type={v(K.HERO_MEDIA_TYPE)} />

      <SettingsSection
        title="Discounts"
        description="Bulk tiers apply automatically per line item and stack with one promo code."
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="microlabel block">
            Bulk discount pricing
            <select name={K.BULK_DISCOUNT_ENABLED} defaultValue={v(K.BULK_DISCOUNT_ENABLED)} className="field mt-1.5">
              <option value="true">Enabled</option>
              <option value="false">Disabled</option>
            </select>
          </label>
          <label className="microlabel block">
            Customer promo codes
            <select name={K.PROMO_CODES_ENABLED} defaultValue={v(K.PROMO_CODES_ENABLED)} className="field mt-1.5">
              <option value="true">Enabled</option>
              <option value="false">Disabled</option>
            </select>
          </label>
        </div>
        <Field
          label="Bulk tiers (JSON)"
          name={K.BULK_TIERS}
          defaultValue={v(K.BULK_TIERS)}
          hint='Only applied while Bulk discount pricing above is Enabled. e.g. [{"minQty":5,"percentOff":5},{"minQty":10,"percentOff":10}]'
        />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Welcome discount %" name={K.WELCOME_DISCOUNT_PERCENT} defaultValue={v(K.WELCOME_DISCOUNT_PERCENT)} />
          <label className="microlabel block">
            Welcome promo
            <select name={K.WELCOME_PROMO_ENABLED} defaultValue={v(K.WELCOME_PROMO_ENABLED)} className="field mt-1.5">
              <option value="true">Enabled</option>
              <option value="false">Disabled</option>
            </select>
          </label>
        </div>
        <Field
          label="Welcome promo code"
          name={K.WELCOME_PROMO_CODE}
          defaultValue={v(K.WELCOME_PROMO_CODE)}
          hint="Shared code emailed to every new customer. Each account may redeem it once. Changing this only affects future welcome emails — to edit the discount % or deactivate the current code, use Promo Codes."
        />
      </SettingsSection>

      <SettingsSection
        title="Rewards points"
        description="Points are earned on the final merchandise total (after all discounts, before shipping/tax) and redeemed for a dollar discount at checkout."
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="microlabel block">
            Points program
            <select name={K.POINTS_PROGRAM_ENABLED} defaultValue={v(K.POINTS_PROGRAM_ENABLED)} className="field mt-1.5">
              <option value="true">Enabled</option>
              <option value="false">Disabled</option>
            </select>
          </label>
          <Field
            label="Cents spent per point earned"
            name={K.POINTS_EARN_CENTS_PER_POINT}
            defaultValue={v(K.POINTS_EARN_CENTS_PER_POINT)}
            hint="2000 = 1 point per $20 spent"
          />
        </div>
        <Field
          label="Points redeemed per $1 discount"
          name={K.POINTS_REDEMPTION_PER_DOLLAR}
          defaultValue={v(K.POINTS_REDEMPTION_PER_DOLLAR)}
          hint="1 = 1 point redeems for $1 off"
        />
      </SettingsSection>

      <SettingsSection
        title="Rewards reminder email"
        description={'Periodic "you have points waiting" email, e.g. "don\'t forget you have 37 points — that\'s $37 off your next order." Only sent to customers above the minimum balance, at most once per interval, and skips anyone opted out of marketing emails.'}
      >
        <label className="microlabel block">
          Reminder email
          <select name={K.POINTS_REMINDER_ENABLED} defaultValue={v(K.POINTS_REMINDER_ENABLED)} className="field mt-1.5">
            <option value="true">Enabled</option>
            <option value="false">Disabled</option>
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Days between reminders"
            name={K.POINTS_REMINDER_INTERVAL_DAYS}
            defaultValue={v(K.POINTS_REMINDER_INTERVAL_DAYS)}
            hint="30 = monthly"
          />
          <Field
            label="Minimum points balance"
            name={K.POINTS_REMINDER_MIN_POINTS}
            defaultValue={v(K.POINTS_REMINDER_MIN_POINTS)}
            hint="Skip customers below this balance"
          />
        </div>
      </SettingsSection>

      <SettingsSection
        title="Referral program"
        description="Every account gets a shareable link (Account page). A referred customer's first paid order earns the discount and point multiplier below; the referrer earns the same multiplier only on that friend's first purchase, then the normal rate on every purchase after that."
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="microlabel block">
            Referral program
            <select name={K.REFERRAL_PROGRAM_ENABLED} defaultValue={v(K.REFERRAL_PROGRAM_ENABLED)} className="field mt-1.5">
              <option value="true">Enabled</option>
              <option value="false">Disabled</option>
            </select>
          </label>
          <Field
            label="Referral points multiplier"
            name={K.REFERRAL_POINTS_MULTIPLIER}
            defaultValue={v(K.REFERRAL_POINTS_MULTIPLIER)}
            hint="2 = double points"
          />
        </div>
        <Field
          label="Referred friend's first-order discount %"
          name={K.REFERRAL_FIRST_ORDER_DISCOUNT_PERCENT}
          defaultValue={v(K.REFERRAL_FIRST_ORDER_DISCOUNT_PERCENT)}
          hint="Applied automatically, no code needed — stacks with a manually-entered promo code."
        />
      </SettingsSection>

      <SettingsSection
        title="Shipping threshold"
        description="Orders at or above this merchandise total ship free (eligible methods)."
      >
        <Field
          label="Free-shipping threshold (cents)"
          name={K.FREE_SHIPPING_THRESHOLD_CENTS}
          defaultValue={v(K.FREE_SHIPPING_THRESHOLD_CENTS)}
          hint="25000 = $250.00"
        />
        <Field
          label="Default low-stock threshold"
          name={K.LOW_STOCK_DEFAULT_THRESHOLD}
          defaultValue={v(K.LOW_STOCK_DEFAULT_THRESHOLD)}
        />
      </SettingsSection>

      <SettingsSection
        title="Shipping origin & packaging"
        description="Used to calculate live carrier rates (2-Day Air, Next Day Air, etc.). Also required for Shippo domain/rate lookups."
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ship-from name" name={K.SHIP_FROM_NAME} defaultValue={v(K.SHIP_FROM_NAME)} />
          <Field label="Ship-from phone" name={K.SHIP_FROM_PHONE} defaultValue={v(K.SHIP_FROM_PHONE)} />
        </div>
        <Field
          label="Street address"
          name={K.SHIP_FROM_LINE1}
          defaultValue={v(K.SHIP_FROM_LINE1)}
          hint="Required for live rates to work."
        />
        <Field label="Apt / suite (optional)" name={K.SHIP_FROM_LINE2} defaultValue={v(K.SHIP_FROM_LINE2)} />
        <div className="grid grid-cols-3 gap-3">
          <Field label="City" name={K.SHIP_FROM_CITY} defaultValue={v(K.SHIP_FROM_CITY)} />
          <Field label="State" name={K.SHIP_FROM_STATE} defaultValue={v(K.SHIP_FROM_STATE)} />
          <Field label="ZIP" name={K.SHIP_FROM_ZIP} defaultValue={v(K.SHIP_FROM_ZIP)} />
        </div>
        <div className="grid grid-cols-4 gap-3">
          <Field
            label="Box length (in)"
            name={K.SHIP_PACKAGE_LENGTH_IN}
            defaultValue={v(K.SHIP_PACKAGE_LENGTH_IN)}
          />
          <Field label="Box width (in)" name={K.SHIP_PACKAGE_WIDTH_IN} defaultValue={v(K.SHIP_PACKAGE_WIDTH_IN)} />
          <Field
            label="Box height (in)"
            name={K.SHIP_PACKAGE_HEIGHT_IN}
            defaultValue={v(K.SHIP_PACKAGE_HEIGHT_IN)}
          />
          <Field
            label="Packaging buffer (oz)"
            name={K.SHIP_PACKAGING_BUFFER_OZ}
            defaultValue={v(K.SHIP_PACKAGING_BUFFER_OZ)}
            hint="Added to item weight for box/padding."
          />
        </div>
      </SettingsSection>

      <SettingsSection
        title="Shipping insurance"
        description="Optional add-on customers can elect at checkout, priced by tier on the merchandise subtotal (before shipping/tax/discounts)."
      >
        <label className="microlabel block">
          Offer shipping insurance
          <select
            name={K.SHIPPING_INSURANCE_ENABLED}
            defaultValue={v(K.SHIPPING_INSURANCE_ENABLED)}
            className="field mt-1.5"
          >
            <option value="true">Enabled</option>
            <option value="false">Disabled</option>
          </select>
        </label>
        <Field
          label="Insurance tiers (JSON)"
          name={K.SHIPPING_INSURANCE_TIERS}
          defaultValue={v(K.SHIPPING_INSURANCE_TIERS)}
          hint='Ascending by maxCents; the last tier can use "maxCents":null for "and up". e.g. [{"maxCents":10000,"priceCents":200},{"maxCents":null,"priceCents":3000}]'
        />
      </SettingsSection>

      <SettingsSection
        title="Tax"
        description="A single flat rate applied to every order, regardless of destination — not real per-state tax calculation. Review the rate against your actual nexus/filing obligations."
      >
        <label className="microlabel block">
          Provider
          <select name={K.TAX_PROVIDER} defaultValue={v(K.TAX_PROVIDER)} className="field mt-1.5">
            <option value="flat">Flat rate</option>
            <option value="none">No tax</option>
          </select>
        </label>
        <Field
          label="Flat rate (basis points)"
          name={K.TAX_FLAT_RATE_BPS}
          defaultValue={v(K.TAX_FLAT_RATE_BPS)}
          hint="Only used in flat mode. 725 = 7.25%"
        />
      </SettingsSection>

      <SettingsSection title="Email">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Sender name" name={K.EMAIL_SENDER_NAME} defaultValue={v(K.EMAIL_SENDER_NAME)} />
          <Field label="Sender address" name={K.EMAIL_SENDER_ADDRESS} defaultValue={v(K.EMAIL_SENDER_ADDRESS)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Welcome email sender name"
            name={K.WELCOME_SENDER_NAME}
            defaultValue={v(K.WELCOME_SENDER_NAME)}
            hint="Optional override for the welcome email only. Empty = use sender name above."
          />
          <Field
            label="Welcome email sender address"
            name={K.WELCOME_SENDER_ADDRESS}
            defaultValue={v(K.WELCOME_SENDER_ADDRESS)}
            hint="Optional override. Empty = use sender address above."
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Broadcast sender name"
            name={K.BROADCAST_SENDER_NAME}
            defaultValue={v(K.BROADCAST_SENDER_NAME)}
            hint="Used for Admin -> Broadcast Email. Empty = use sender name above."
          />
          <Field
            label="Broadcast sender address"
            name={K.BROADCAST_SENDER_ADDRESS}
            defaultValue={v(K.BROADCAST_SENDER_ADDRESS)}
            hint="Empty = use sender address above."
          />
        </div>
        <Field
          label="Admin notification email"
          name={K.ADMIN_NOTIFICATION_EMAIL}
          defaultValue={v(K.ADMIN_NOTIFICATION_EMAIL)}
          hint="New orders, low stock, payment issues. Empty = off."
        />
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Abandoned-cart delay (minutes)"
            name={K.ABANDONED_CART_DELAY_MINUTES}
            defaultValue={v(K.ABANDONED_CART_DELAY_MINUTES)}
          />
          <Field label="Abandoned-cart subject" name={K.ABANDONED_CART_SUBJECT} defaultValue={v(K.ABANDONED_CART_SUBJECT)} />
        </div>
      </SettingsSection>

      <section className="panel p-5">
        <p className="microlabel text-gold">Shipping methods</p>
        <div className="mt-4 space-y-4">
          {shippingMethods.map((m) => (
            <ShippingMethodForm key={m.id} method={m} />
          ))}
          <details>
            <summary className="cursor-pointer text-xs tracking-wide text-gold uppercase">+ Add shipping method</summary>
            <div className="pt-3">
              <ShippingMethodForm method={null} />
            </div>
          </details>
        </div>
      </section>

      <SettingsSection
        title="Researcher attestation"
        description="Required at registration — every new account must check this before it can be created. The text is fixed in code (lib/constants.ts); bump the version below if it's ever revised, so older acceptances stay distinguishable from new ones."
      >
        <div className="rounded-md border border-line/60 bg-ink/40 p-3 text-xs leading-relaxed text-muted">
          &ldquo;I certify that I am creating this account as a qualified researcher, or on behalf
          of a research institution or organization, and that any products purchased through this
          account will be used solely for laboratory research purposes — not for personal, human,
          or veterinary use. All-Access Peptides does not provide dosing, titration, or
          administration guidance of any kind.&rdquo;
        </div>
        <Field
          label="Attestation version"
          name={K.RESEARCHER_ATTESTATION_VERSION}
          defaultValue={v(K.RESEARCHER_ATTESTATION_VERSION)}
        />
      </SettingsSection>

      <section className="panel p-5 lg:col-span-2">
        <p className="microlabel text-gold">Legal &amp; informational pages</p>
        <p className="mt-1.5 text-xs text-muted">
          Editing the Research Use Disclaimer bumps the version recorded with each checkout
          acknowledgement — update the version field when the language changes.
        </p>
        <div className="mt-4 space-y-3">
          {contentPages.map((p) => (
            <ContentPageForm key={p.slug} page={p} />
          ))}
        </div>
      </section>
    </div>
  )
}

function ShippingMethodForm({ method }: { method: ShippingMethodRow | null }) {
  const [state, formAction] = useActionState<AdminActionState, FormData>(saveShippingMethodAction, {})
  const [rateType, setRateType] = useState(method?.rateType ?? 'FLAT')
  return (
    <form action={formAction} className="space-y-2.5 rounded-md border border-line/60 p-3">
      {state.error && <Alert kind="error">{state.error}</Alert>}
      {state.success && <Alert kind="success">{state.success}</Alert>}
      {method && <input type="hidden" name="id" value={method.id} />}
      <div className="grid grid-cols-2 gap-2.5">
        <input name="name" required defaultValue={method?.name} placeholder="Method name" aria-label="Method name" className="field" />
        <select
          name="rateType"
          value={rateType}
          onChange={(e) => setRateType(e.target.value)}
          aria-label="Rate type"
          className="field"
        >
          <option value="FLAT">Flat price</option>
          <option value="LIVE_CARRIER">Live carrier rate</option>
        </select>
        {rateType === 'FLAT' ? (
          <input name="price" required inputMode="decimal" defaultValue={method?.price} placeholder="Price USD" aria-label="Price" className="field" />
        ) : (
          <input
            name="carrierServiceToken"
            defaultValue={method?.carrierServiceToken}
            placeholder="Shippo service token, e.g. ups_second_day_air"
            aria-label="Carrier service token"
            className="field"
          />
        )}
        <input name="deliveryEstimate" defaultValue={method?.deliveryEstimate} placeholder="Delivery estimate (e.g. 2–4 business days)" aria-label="Delivery estimate" className="field col-span-2" />
      </div>
      {rateType === 'LIVE_CARRIER' && (
        <p className="text-[0.65rem] leading-relaxed text-muted">
          Price is fetched live from Shippo for each order&apos;s address and package weight. Common
          tokens: <code className="text-gold">ups_second_day_air</code>,{' '}
          <code className="text-gold">ups_next_day_air</code>. Requires{' '}
          <code className="text-gold">SHIPPO_API_KEY</code> and the shipping origin address below to
          be configured.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4 text-xs">
        <label className="flex items-center gap-1.5"><input type="checkbox" name="active" defaultChecked={method?.active ?? true} className="h-3.5 w-3.5 accent-[#c9a961]" /> Active</label>
        <label className="flex items-center gap-1.5"><input type="checkbox" name="freeShippingEligible" defaultChecked={method?.freeShippingEligible ?? (rateType === 'FLAT')} className="h-3.5 w-3.5 accent-[#c9a961]" /> Free above threshold</label>
        <input name="sortOrder" inputMode="numeric" defaultValue={method?.sortOrder ?? 0} aria-label="Sort order" className="field w-16 py-1.5" />
        <SubmitButton className="btn btn-outline btn-sm" pendingLabel="…">
          {method ? 'Save' : 'Add'}
        </SubmitButton>
      </div>
    </form>
  )
}

function ContentPageForm({ page }: { page: ContentPageRow }) {
  const [state, formAction] = useActionState<AdminActionState, FormData>(saveContentPageAction, {})
  const [open, setOpen] = useState(false)
  return (
    <details className="rounded-md border border-line/60" onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">
        {page.title} <span className="text-xs font-normal text-muted">/legal/{page.slug} · v{page.version}</span>
      </summary>
      {open && (
        <form action={formAction} className="space-y-3 border-t border-line/60 p-4">
          {state.error && <Alert kind="error">{state.error}</Alert>}
          {state.success && <Alert kind="success">{state.success}</Alert>}
          <input type="hidden" name="slug" value={page.slug} />
          <div className="grid grid-cols-[1fr_120px] gap-3">
            <input name="title" required defaultValue={page.title} aria-label="Page title" className="field" />
            <input name="version" defaultValue={page.version} aria-label="Version" className="field" />
          </div>
          <textarea name="body" rows={12} required defaultValue={page.body} aria-label="Page body" className="field font-mono text-xs" />
          <SubmitButton className="btn btn-outline btn-sm" pendingLabel="Saving…">
            Save Page
          </SubmitButton>
        </form>
      )}
    </details>
  )
}
