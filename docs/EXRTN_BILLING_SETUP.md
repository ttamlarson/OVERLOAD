# EXRTN accounts and subscriptions — deployment checklist

This branch contains the isolated EXRTN account and billing implementation. It is deliberately **not live** until external services are provisioned and verified.

## Staging infrastructure

The dedicated Cloudflare D1 database `exrtn-subscriptions-staging` (UUID `7e71b281-5dbf-4419-9d43-2eca1c57bc51`) holds the staging billing schema. The staging Worker is `exrtn-billing-staging`; it has no production route and must never be pointed at the OVERLOAD production database. Wrangler's default and preview bindings now both target this staging database. AI is disabled in staging until its provider credentials and controls are configured.

The EXRTN Supabase project URL and browser-safe publishable key are now configured in `exrtn-config.js` on both staging branches. The Worker `SUPABASE_URL` variable is configured in Cloudflare and in `wrangler.jsonc`. The staging D1 billing schema is present and verified. Supabase dashboard Auth URL allowlists and signing algorithm still require verification in the Supabase dashboard. Stripe price IDs are configured; checkout remains fail-closed until the Stripe API and webhook secrets are installed.

## Services and required configuration

### 1. Supabase Auth

Create a dedicated Supabase project for EXRTN. Enable email/password sign-up and email confirmation. Configure JWT signing to use ES256 or RS256; legacy HS256 JWTs are intentionally rejected.

Set:
- `SUPABASE_URL` in Worker vars to the project URL.
- `supabaseUrl` in `exrtn-config.js` to the same project URL.
- `supabaseAnonKey` in `exrtn-config.js` to the public anon/publishable key only. Never put a service-role key in browser code.

Set the Supabase Site URL to `https://ttamlarson.github.io/OVERLOAD/`. Add the exact redirect allowlist entry `https://ttamlarson.github.io/OVERLOAD/**` (or the exact page path used by the app) and verify password-recovery redirects return to `https://ttamlarson.github.io/OVERLOAD/`. Verify the project's JWT signing algorithm is ES256 or RS256; the Worker intentionally rejects legacy HS256 tokens. Allow the exact deployed EXRTN origin and success/cancel URLs in Supabase Auth. The browser stores the short-lived auth session in sessionStorage, not localStorage. Do not disable email confirmation for production.

### 2. Stripe

The connected live Stripe account already has an EXRTN product and two live AUD recurring prices:
- Product: `prod_Vlv2PIre6rKFIs` (`EXRTN — Premium`)
- Monthly: A$9.99 / month — `price_1UkNCAAfaAE6h3ivmP2r0OEy`
- Annual: A$69.99 / year — `price_1UkNCHAfaAE6h3ivatiy0Lp5`

**These are live-mode prices. They have deliberately been removed from the staging Worker configuration. Do not add them to staging or use a live Stripe secret for staging tests.** The staging checkout must remain fail-closed until test-mode prices and a test-mode API key/webhook secret are available. The currently connected Stripe connector exposes only the live account context, so test-mode resources cannot be created or inspected through that connection.

For staging, create a separate test-mode EXRTN product with A$9.99 monthly and A$69.99 annual recurring prices, then set the resulting test price IDs as staging-only Worker variables:
- `STRIPE_PRICE_MONTHLY`
- `STRIPE_PRICE_ANNUAL`

Set staging Worker secrets without committing them:
- `STRIPE_SECRET_KEY` (test-mode key beginning `sk_test_`)
- `STRIPE_WEBHOOK_SECRET` (signing secret for the staging test-mode webhook)

For staging, configure the test-mode webhook at:
`https://exrtn-billing-staging.ttamlarson.workers.dev/v1/billing/webhook`

Subscribe to `checkout.session.completed`, `customer.subscription.updated`, and `customer.subscription.deleted`. The webhook validates Stripe's timestamped HMAC signature and records event IDs for idempotency. Card details are collected by Stripe Checkout and are not stored by EXRTN. Create a separate production webhook only after a separate production Worker and database are provisioned.
### 3. Cloudflare

The staging D1 database is already provisioned and its billing schema has been applied. Never apply the EXRTN migration to the existing OVERLOAD encrypted-sync database. Before production, provision a separate production D1 database and apply `migrations/0002_exrtn_billing.sql` to it.

Set staging Worker secrets securely:
`npx wrangler secret put STRIPE_SECRET_KEY`
`npx wrangler secret put STRIPE_WEBHOOK_SECRET`

Set Worker vars in `wrangler.jsonc`:
- `SUPABASE_URL`
- `EXRTN_ALLOWED_ORIGIN`
- `EXRTN_SUCCESS_URL`
- `EXRTN_CANCEL_URL`
- `STRIPE_PRICE_MONTHLY`
- `STRIPE_PRICE_ANNUAL`

Never deploy with example placeholders as if they were real provider configuration. Keep `AI_ENABLED=false` until the AI provider and safety controls are configured and tested.

### 4. Security and release gates

- Verify signup, email confirmation, sign-in, sign-out and expired-session behaviour on iOS Safari and desktop.
- Verify free accounts receive HTTP 402 from AI endpoints; active/trialing accounts succeed.
- Verify checkout, successful payment, renewal, cancellation, failed payment and webhook replay.
- Verify webhook signature rejection, event idempotency and user/Stripe customer ownership.
- Password-reset UI and the authenticated billing-portal route exist, but must be end-to-end tested after Supabase and Stripe secrets are configured. Account deletion is not implemented and remains a public-launch blocker.
- Complete privacy policy, terms, cancellation/refund disclosures, support contact and Australian consumer-law review.
- Test migration and rollback on a non-production D1 database first.

## Current limitations

This is an integration foundation, not a production launch. The static client config now contains the Supabase project URL and public publishable key. The Stripe API secret and webhook signing secret are still absent from the staging Worker. The Stripe product and live recurring prices are created, but checkout and webhooks remain fail-closed until the Worker API key and webhook secret are installed. Password reset and the billing portal are implemented but unverified; account deletion and full subscription lifecycle QA remain release blockers. No payment can be taken through EXRTN until external configuration is completed.
