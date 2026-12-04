# OVERLOAD account and billing service

The isolated Worker at `workers/billing/src/index.mjs` owns customer identity and paid entitlement. It does not read workout, nutrition or recovery records. Those remain in the local-first PWA and separately encrypted sync service.

## Deployments

- Staging Worker: `https://overload-billing-staging.ttamlarson.workers.dev`
- Production Worker: `https://overload-billing.ttamlarson.workers.dev`
- Separate D1 databases: `overload-billing-staging` and `overload-billing-production`.
- The app origin allow-list is currently `https://ttamlarson.github.io`.

## Permanent owner Pro access

The billing Worker supports a server-side `OWNER_ACCOUNT_EMAIL` variable. When it matches a signed-in account email (case-insensitive), the API returns `plan: owner`, `owner: true`, and `cloudServices: true`. The account receives the same Premium and cloud-service entitlements without a Stripe subscription. Checkout and billing-portal requests are explicitly rejected for the owner account. The AI/sync Worker accepts the owner entitlement only when it is returned by the authenticated billing API.

Configure `OWNER_ACCOUNT_EMAIL` only on the billing Worker as a protected Worker secret/variable, using the exact email address of the owner's OVERLOAD account. Do not put the owner email in the PWA, repository source, or public configuration. Set it independently on staging and production after confirming the owner's account email. If it is absent, no account receives owner access. The owner email is not inferred from the GitHub repository owner.

## Required secrets and price configuration

Set these as Worker secrets/vars in Cloudflare. Never commit their values:

- `STRIPE_SECRET_KEY` — restricted Stripe secret key for checkout, portal and subscription cancellation.
- `STRIPE_WEBHOOK_SECRET` — signing secret for the Worker webhook endpoint `/v1/billing/webhook`.
- `STRIPE_PRICE_ID_MONTHLY` — agreed monthly subscription price.
- `STRIPE_PRICE_ID_ANNUAL` — agreed annual subscription price.
- `STRIPE_PRICE_ID_LIFETIME` — one-time lifetime licence for the current offline feature set only.
- `RESEND_API_KEY` and `EMAIL_FROM` — transactional email delivery for email verification and password recovery.

The source contains no payment credentials. Checkout returns a safe configuration error until the relevant Stripe secrets and price IDs are set. Email verification and recovery routes are implemented and fail closed until the email provider is configured. Do not advertise payments as live until test and live transactions, renewals, cancellations, refunds, failed payments and webhook retries have been verified.

## Endpoints

- `POST /v1/account/register`, `POST /v1/account/login`, `POST /v1/account/logout`, `GET /v1/account/me`
- `GET /v1/entitlement`
- `POST /v1/billing/checkout` with `monthly`, `annual` or `lifetime`
- `POST /v1/billing/portal`
- `POST /v1/account/delete` with explicit `DELETE` confirmation
- `POST /v1/billing/webhook`

Sessions are opaque bearer tokens; only SHA-256 hashes are stored in D1. Passwords use salted PBKDF2-SHA256. Login attempts are rate limited by email and hashed IP. Stripe webhook signatures are verified and event IDs are idempotent. Email verification and password recovery are implemented, but remain inactive until `RESEND_API_KEY` and `EMAIL_FROM` are configured and delivery is tested.

## Commercial entitlement model

- Free: local training logging, basic tracking and manual JSON backup.
- Premium subscription: ongoing AI and cloud service entitlements after verified payment.
- Lifetime: current offline feature set only; it does not include unlimited ongoing AI or cloud operating costs.

The production PWA membership card is wired to the production Worker; staging and production Workers use separate D1 databases.

## Remaining launch blockers

- The combined AI/encrypted-sync Worker now checks the signed-in membership token against the billing API on every AI or cloud-sync request. Only an active `premium` plan with `cloudServices: true` is accepted; `lifetime` remains offline-only. The production Worker and client now pass the membership token through a dedicated header.
- Email delivery is not active until Resend credentials and a verified sender address are configured.
- Live Stripe credentials, monthly/annual/lifetime price IDs and webhook signing secret are not configured.
- Physical iPhone camera-permission and scanner acceptance tests still need to be run on-device.
