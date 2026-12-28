'use client'

import { useActionState } from 'react'
import { registerAction, type FormState } from '@/app/actions/auth'
import { Alert, SubmitButton } from '@/components/forms'
import {
  INDUSTRY_CLASSIFICATIONS,
  REGISTER_AGE_CERT_TEXT,
  RESEARCH_CATEGORIES,
  RESEARCHER_ATTESTATION_TEXT,
} from '@/lib/constants'
import Link from 'next/link'

export function RegisterForm() {
  const [state, formAction] = useActionState<FormState, FormData>(registerAction, {})
  return (
    <form action={formAction} className="space-y-4">
      {state.error && <Alert kind="error">{state.error}</Alert>}
      <div>
        <label htmlFor="email" className="microlabel mb-1.5 block">
          Email
        </label>
        <input id="email" name="email" type="email" autoComplete="email" required className="field" placeholder="you@lab.com" />
      </div>
      <div>
        <label htmlFor="password" className="microlabel mb-1.5 block">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          className="field"
          placeholder="At least 10 characters"
        />
      </div>
      <div>
        <label htmlFor="confirmPassword" className="microlabel mb-1.5 block">
          Confirm password
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          className="field"
          placeholder="Repeat your password"
        />
      </div>
      <div>
        <label htmlFor="fullLegalName" className="microlabel mb-1.5 block">
          Full legal name
        </label>
        <input
          id="fullLegalName"
          name="fullLegalName"
          type="text"
          autoComplete="name"
          required
          minLength={2}
          className="field"
          placeholder="As it appears on official identification"
        />
      </div>
      <div>
        <label htmlFor="industryClassification" className="microlabel mb-1.5 block">
          Industry / business classification
        </label>
        <select id="industryClassification" name="industryClassification" required className="field" defaultValue="">
          <option value="" disabled>
            Select one
          </option>
          {INDUSTRY_CLASSIFICATIONS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="researchCategory" className="microlabel mb-1.5 block">
          Intended research category
        </label>
        <select id="researchCategory" name="researchCategory" required className="field" defaultValue="">
          <option value="" disabled>
            Select one
          </option>
          {RESEARCH_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="researchPurposeDescription" className="microlabel mb-1.5 block">
          Research purpose description
        </label>
        <textarea
          id="researchPurposeDescription"
          name="researchPurposeDescription"
          required
          minLength={20}
          maxLength={500}
          rows={3}
          className="field"
          placeholder="Briefly describe the laboratory research this account will be used for"
        />
      </div>
      <div className="rounded-md border border-gold/40 bg-panel-2 p-4">
        <label className="flex items-start gap-3 text-sm leading-relaxed">
          <input
            type="checkbox"
            name="researcherAttestation"
            required
            className="mt-1 h-4 w-4 shrink-0 accent-[#c9a961]"
          />
          <span>{RESEARCHER_ATTESTATION_TEXT}</span>
        </label>
      </div>
      <div className="space-y-3 rounded-md border border-line p-4">
        <label className="flex items-start gap-3 text-sm leading-relaxed">
          <input type="checkbox" name="ageCert" required className="mt-1 h-4 w-4 shrink-0 accent-[#c9a961]" />
          <span>{REGISTER_AGE_CERT_TEXT}</span>
        </label>
        <label className="flex items-start gap-3 text-sm leading-relaxed">
          <input type="checkbox" name="termsAccepted" required className="mt-1 h-4 w-4 shrink-0 accent-[#c9a961]" />
          <span>
            I agree to the{' '}
            <Link href="/legal/terms" className="text-gold hover:text-gold-bright">
              Terms and Conditions
            </Link>{' '}
            and the{' '}
            <Link href="/legal/research-disclaimer" className="text-gold hover:text-gold-bright">
              Research Use Policy
            </Link>
            .
          </span>
        </label>
        <label className="flex items-start gap-3 text-sm leading-relaxed">
          <input type="checkbox" name="privacyAccepted" required className="mt-1 h-4 w-4 shrink-0 accent-[#c9a961]" />
          <span>
            I have read and accept the{' '}
            <Link href="/legal/privacy" className="text-gold hover:text-gold-bright">
              Privacy Policy
            </Link>
            .
          </span>
        </label>
      </div>
      <SubmitButton pendingLabel="Creating account…">Create Account</SubmitButton>
    </form>
  )
}
