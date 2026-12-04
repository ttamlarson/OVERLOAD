# EXRTN accounts and subscriptions — deployment checklist

This branch contains the first real account/billing implementation. It is deliberately **not live** until the external services below are provisioned and verified.

## Current staging infrastructure (4 December 2026)

A separate Cloudflare D1 database `exrtn-subscriptions-staging` has been provisioned in APAC (UUID `7e71b281-5dbf-4419-9d43-2eca1c57bc51`) and the four billing tables/index have been created there. A separate Worker, `exrtn-billing-staging`, has been deployed with that D1 binding and the billing + subscription-gated API code. The EXRTN development branch points its account and AI clients at this staging Worker. AI is deliberately disabled until its provider credentials and controls are configured. The staging Worker has no production route and is not the OVERLOAD production Worker.

The Supabase URL/public key and Stripe price IDs/secrets have not yet been configured. Therefore account signup and checkout cannot complete yet, and the API correctly fails closed rather than accepting demo entitlements.

## Services and required configuration

### 1. Supabase Auth
Create a Supabase project for EXRTN. Enable email/password sign-up and email confirmation. Configure the project JWT signing keys to use an asymmetric signing algorithm supported by the Worker (ES256 or RS256); legacy HS256 JWTs are intentionally rejected.

In Supabase Auth URL configuration, allow the deployed EXRTN origin and the exact success/cancel return URLs. Set:
- `SUPABASE_URL` in Worker vars to the project URL.
- `supabaseUrl` in `exrtn-config.js` to the same project URL.
- `supabaseAnonKey` in `exrtn-config.js` to the project's public anon/publishable key. This key is intended for browser use; never put a service-role key here.

The browser stores the short-lived auth session in sessionStorage, not localStorage. Passwords are sent only to Supabase Auth over HTTPS. Do not disable email confirmation for production.

### 2. Stripe
Create two recurring prices in AUD:
- Monthly: A$9.99 / month.
- Annual: A$69.99 / year.

Set Worker vars `STRIPE_PRICE_MONTHLY` and `STRIPE_PRICE_ANNUAL` to their Stripe Price IDs. Set secrets (never commit them):
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`

Create a Stripe webhook endpoint at:
`https://overload.ttamlarson.workers.dev/v1/billing/webhook`

Subscribe to:
- `checkout.session.completed`
- `customer.subscription.updated`
- `customer.subscription.deleted`

The webhook validates Stripe's timestamped HMAC signature and records event IDs for idempotency. Card details are collected by Stripe Checkout and are not stored by EXRTN.

### 3. Cloudflare
For staging, the dedicated `exrtn-subscriptions-staging` D1 database is already provisioned and its billing schema has been applied. Do not apply the EXRTN migration to the existing OVERLOAD encrypted-sync database. Before production, provision a separate production D1 database and apply `migrations/0002_exrtn_billing.sql` to it, then bind that database as `SYNC_DB` on the production EXRTN Worker.

Set the Worker secrets:
`npx wrangler secret put STRIPE_SECRET_KEY`
`npx wrangler secret put STRIPE_WEBHOOK_SECRET`

Set the Worker vars in `wrangler.jsonc`:
- `SUPABASE_URL`
- `EXRTN_ALLOWED_ORIGIN`
- `EXRTN_SUCCESS_URL`
- `EXRTN_CANCEL_URL`
- `STRIPE_PRICE_MONTHLY`
- `STRIPE_PRICE_ANNUAL`

Deploy the Worker only after the migration and secrets are configured. Never deploy with the example placeholder values.

### 4. Security and release gates
- Verify signup, email confirmation, sign-in, sign-out and expired-session behaviour on iOS Safari and desktop.
- Verify a free account receives HTTP 402 for AI endpoints; an active/trialing subscription succeeds.
- Verify checkout, successful payment, renewal, cancellation, failed payment and webhook replay.
- Verify webhook signature rejection, event idempotency and user/Stripe customer ownership.
- Add password reset and account deletion flows before public launch.
- Complete privacy policy, terms, cancellation/refund disclosures, support contact and Australian consumer-law review.
- Test migration and rollback on a non-production D1 database first.

## Current limitations
This is an initial integration, not a production launch. The static client config is intentionally blank and Wrangler contains placeholder project/price values. Stripe and Supabase credentials have not been supplied or deployed. The account UI currently supports email/password signup/sign-in and checkout; password reset, account deletion, billing portal and full subscription lifecycle QA remain release blockers. No payment can be taken until the external configuration is completed.
