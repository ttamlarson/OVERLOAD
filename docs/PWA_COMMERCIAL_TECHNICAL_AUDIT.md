# OVERLOAD PWA Commercial Technical Audit

**Audit date:** 3 December 2026  
**Target branch:** `feature/device-ecosystem`  
**Scope:** PWA-first paid launch; no production billing or customer data changes were made during this audit.

## Executive decision

Use **Stripe Checkout + Stripe Billing directly for the first PWA paid beta**, backed by a server-side Cloudflare Worker and a durable subscription/account database. Keep the existing provider-neutral `overload_pro` entitlement contract as the client-facing contract. Revisit RevenueCat when native iOS/Android purchases are ready; do not add RevenueCat to the PWA path merely to prepare for mobile.

This is an architecture recommendation, not a live payment integration. No Stripe account, API keys, webhook secret, production products, database, or customer authentication provider has been configured.

## Findings from the current PWA branch

### What exists

- The PWA is an offline-first, local-storage application. The canonical existing data key remains `apexProtocolData_v1`.
- The current branch has a local subscription preview and provider-neutral entitlement module.
- The entitlement module rejects unverified client claims, accepts verified server/store sources, and limits verified offline cache to 24 hours.
- The Cloudflare Worker currently serves static assets and routes the AI coaching endpoint only.
- The AI Worker has origin checks, request validation and rate limiting for its AI endpoint. It is not an account service or subscription service.
- The PWA validation workflow runs JavaScript checks and domain/worker tests.

### What does not exist yet

- No customer sign-in/account identity or account recovery flow was found in the PWA commercial foundation.
- No production customer database or per-user subscription record store is configured.
- No Stripe Checkout session endpoint, Stripe customer mapping, webhook endpoint, webhook signature verification, or billing portal integration exists.
- No payment lifecycle test suite exists.
- No production subscription products or provider credentials are configured.
- The current Pro purchase and restore controls remain intentionally disabled.
- The PWA's workout data remains device-local; an account system must not silently imply that workout history is backed up or synced.

## Recommended first-PWA architecture

1. **Account identity:** select and configure a consumer-appropriate authentication provider before creating paid customer records. Do not use Cloudflare Access as consumer sign-in.
2. **Server-side billing API:** add separate Worker routes for creating Checkout sessions, reading the signed-in user's subscription state, and creating Customer Portal sessions. Authenticate every request and derive the customer identity from the verified session, never from a client-supplied user ID.
3. **Stripe Checkout and Billing:** create the monthly and annual products server-side/configuration-side. Keep Stripe secret keys and webhook signing secrets in Worker secrets, never in the PWA bundle.
4. **Durable records:** use a durable database (Cloudflare D1 is a candidate) for the user-to-Stripe-customer mapping, current entitlement snapshot, processed webhook event IDs and audit timestamps.
5. **Webhook authority:** verify the raw request body with Stripe's signature scheme; reject invalid signatures; make event processing idempotent; handle subscription created/updated/deleted, invoice paid/payment failed, refunds and disputes as applicable. Reconcile against Stripe's current subscription state when events arrive out of order.
6. **Entitlement:** issue `server_verified` entitlement state only from the backend after reconciling the provider record. The PWA may cache a previously verified state for the existing bounded offline window, but a local flag must never unlock Pro.
7. **Customer controls:** provide plan/status, cancel/manage billing, restore/recheck access, support, privacy, terms, data export and account deletion. Cancellation should normally end Pro at the paid-through date; refunds/revocations must follow the provider's authoritative state and published policy.
8. **Data boundary:** do not migrate or upload the existing `apexProtocolData_v1` workout history as a side effect of account creation or payment. Cloud backup/sync is a separate, consented project with its own conflict, export and deletion tests.

## Stripe vs RevenueCat for this launch

- Stripe's Australian standard domestic card rate is currently listed as 1.7% + A$0.30. Stripe Billing pay-as-you-go adds 0.7% of Billing volume. This means a A$9.99 domestic monthly card subscription would incur approximately A$0.54 in combined payment and Billing fees before any other costs, using the listed rates.
- RevenueCat's published Pro plan is free up to US$2,500 monthly tracked revenue and then 1% of tracked revenue. RevenueCat Web supports RevenueCat Billing, Stripe Billing and Paddle Billing. Using the Stripe Billing engine still brings Stripe Billing fees; RevenueCat does not remove the underlying payment processor or Stripe Billing charges.
- For a PWA-only first release, direct Stripe Checkout/Billing is the smaller integration surface and gives a hosted checkout and customer portal without introducing a cross-platform purchase abstraction before native purchases exist.
- When native apps are launched, evaluate RevenueCat for Apple/Google purchase verification and cross-platform entitlement reconciliation. Keep the same `overload_pro` entitlement identifier and reconcile web and store events on the server.

Pricing sources checked 3 December 2026:
- Stripe Australia pricing: https://stripe.com/au/pricing
- Stripe Billing pricing: https://stripe.com/au/billing/pricing
- RevenueCat Web Billing overview: https://www.revenuecat.com/docs/web/web-billing/overview
- RevenueCat pricing: https://www.revenuecat.com/pricing

## Delivery gates

### Gate 0 — decisions and setup
- Select an authentication provider and document data residency, export, deletion and recovery behaviour.
- Confirm the business/legal seller identity, tax treatment, refund policy and subscription terms before charging customers.
- Create Stripe test-mode products and prices only after the product catalogue and price display are approved.

### Gate 1 — backend foundation
- Add authenticated Worker routes and durable database migrations.
- Add Stripe Checkout session creation with server-side price allow-listing.
- Persist the Stripe customer ID against the authenticated account.
- Add webhook signature verification, idempotency and event reconciliation.
- Add tests for invalid signatures, duplicate events, out-of-order events and cross-account access.

### Gate 2 — PWA purchase experience
- Connect the existing subscription preview to test-mode Checkout.
- Add status refresh and hosted Customer Portal links.
- Map backend-verified subscription states into the existing entitlement contract.
- Test success, abandoned checkout, pending/failed payment, renewal, cancellation, expiry, refund and account recovery.
- Ensure Free users can continue logging and exporting existing data.

### Gate 3 — controlled paid beta
- Complete security, privacy, legal and tax review.
- Run end-to-end test-mode journeys on iOS Safari, Android Chrome and desktop browsers.
- Invite 20–25 closed-beta testers; only enable live charges after every Gate 1–2 test passes and the seller details and policies are ready.

## Release status

**Not ready to accept payments.** The current branch is a preview/foundation only. No production billing, authentication, customer database, cloud sync or live charging was enabled by this audit.
