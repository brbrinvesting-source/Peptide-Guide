# CLAUDE.md

Project-level context for Claude Code sessions on this repository. See
`README.md` for the technical/product overview of the All-Access Peptides
platform.

## Business / legal entity reference

Reference details for the LLC currently being formed (via LegalZoom).
Useful context for any future filings, EIN application, bank account
setup, tax filings, or other business-admin tasks — not used by the
running application itself.

- **Legal name per Articles of Organization (correct):** All-Access Peptides LLC
- **⚠️ Legal name on file with the IRS for this EIN (WRONG — pending correction):** "All-Access
  Peptides" — missing the "LLC" suffix due to a data-entry error on the EIN application, not an
  actual name change. **Must be corrected before opening the business bank account** (banks check
  the EIN name against the Articles of Organization). Fix: call the IRS Business & Specialty Tax
  Line, 800-829-4933, reference EIN 43-3001924, explain it's a clerical SS-4 error, ask for a
  corrected Form 147C showing "All-Access Peptides LLC." Remove this warning once resolved and a
  corrected 147C is in hand.
- **EIN:** 43-3001924
- **IRS name control:** ALL-
- **IRS Business & Specialty Tax Line:** 1-800-829-4933 (for EIN verification/147C letters, the
  name-mismatch correction above, and other EIN-specific matters — there is no self-service online
  option for these; see ARCHITECTURE note: single-member LLCs filing Schedule C aren't yet
  supported by the IRS's online Business Tax Account tool)
- **Business address:** 8605 Santa Monica Blvd #515803, West Hollywood, CA 90069
- **Registered agent (CA Agent for Service of Process):** LegalZoom
- **Fiscal year end:** December 31
- **State of formation:** California
- **Suggested industry / business purpose framing:** "Sells research peptides for laboratory use only; not for human or veterinary consumption." Use this framing (laboratory/research chemical supplier, not "supplements"/"nutraceuticals") consistently across filings, EIN application, bank account, and payment-processor underwriting — it's the difference between being read as a legitimate research supplier vs. getting flagged like the earlier Shippo account hold.

Update this section as formation details are finalized (SOS file number,
member- vs. manager-managed, business bank account, etc.).

**Business expenses:** tracked in `docs/business-expenses.md` until a
business bank account exists. Add a row there any time a new
formation/business expense comes up.

**Batch numbers:** tracked per compound in `docs/batch-numbers.md`. Append a
row there any time a new batch/lot number is issued.

**Member loan:** the personal-funds business expenses above are formalized as
a loan from the member to the LLC (not a non-repayable capital contribution),
tracked in `docs/member-loan.md`. Update it any time a repayment is made from
the business bank account back to the member.
