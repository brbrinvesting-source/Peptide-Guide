-- Fields required by the payment processor's merchant-underwriting compliance
-- review: additional registration fields and separate acceptance timestamps
-- for age/Terms/Privacy, captured per-account going forward.
ALTER TABLE "User" ADD COLUMN "fullLegalName" TEXT;
ALTER TABLE "User" ADD COLUMN "industryClassification" TEXT;
ALTER TABLE "User" ADD COLUMN "researchCategory" TEXT;
ALTER TABLE "User" ADD COLUMN "researchPurposeDescription" TEXT;
ALTER TABLE "User" ADD COLUMN "ageCertifiedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "termsAcceptedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "privacyAcceptedAt" TIMESTAMP(3);
