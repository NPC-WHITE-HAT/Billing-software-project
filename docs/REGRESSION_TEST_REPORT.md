# QELANTO Regression Test Report

## Build & Static Verification (Post-Final Edit)
- **TypeScript (`npx tsc --noEmit`)**: Passed (0 errors).
- **ESLint (`npm run lint`)**: Passed (0 errors, 0 warnings).
- **Production Build (`npm run build`)**: Passed (23/23 routes compiled and generated cleanly via Next.js 16.4.5 Turbopack).

## Automated Test Suites
- **`npm run test:public-invoice-access`**: 13/13 passed (including `InvoiceSuccessModal` manual WhatsApp share URL issuance and Cloud API tests).
- **`npm run test:bulk-import`**: 3/3 passed (product & customer tenant isolation and unauthenticated rejection).
- **`npm run test:stage2`**: 3/3 passed (suppliers, purchases, expenses RLS and calculation rules).
- **`npm run test:categories-onboarding`**: 6/7 passed; 1 pre-existing SQL whitespace/formatting assertion failure in subtest 5 (`Legacy onboarding input ('Retail / Clothing') maps safely and prevents destructive migration SQL`), unrelated to UI changes.

## Unverified / Environment-Dependent Workflows
- Live end-to-end browser verification against a running Supabase instance (login/signup/onboarding, live POS invoice creation, WhatsApp Cloud API dispatch) was not executed because live Supabase and WhatsApp credentials are not configured in this local environment.
