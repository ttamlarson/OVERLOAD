# EXRTN launch readiness — 23 December 2026

This is an internal release record, not a customer-facing promise that every launch gate has passed.

## Verified in the current release branch

- Repository: `ttamlarson/OVERLOAD`
- Branch: `exrtn-preview`
- Release version: `5.20.10`
- The app shell, update manager, beta feedback client and service worker version identifiers were aligned to 5.20.10.
- Production app metadata no longer points the AI coach at the staging Worker; the staging Worker origin was removed from the app-shell Content Security Policy.
- GitHub Actions validation run for commit `e05b37a61884973e14e952c80d06cab85de73bd7` completed successfully. Checks included account-client syntax, application JavaScript/PWA metadata, and coach engine/API tests.
- Cloudflare Pages deployment for that commit is active in the `exrtn-preview` Pages project.
- The production billing Worker is deployed and bound to the production D1 database.
- Stripe monthly and annual checkout prices have previously been confirmed as A$9.99 and A$69.99 respectively. Checkout configuration is present.

## Not yet verified or not complete

1. **Public-domain smoke test:** A fresh live browser test of `https://exrtn.com` and `https://www.exrtn.com` was not completed in this audit. The deployment API confirms the Pages deployment, not successful end-to-end behaviour on every custom domain.
2. **Production webhook:** The live Stripe webhook endpoint is configured, but a real production subscription event and its resulting entitlement update have not been independently observed. Do not claim production webhook delivery is verified.
3. **Account deletion:** The current account client has no account-deletion workflow. Implementing this safely requires a server-side privileged deletion operation and coordinated handling of Supabase Auth, encrypted sync records, billing metadata and any Stripe subscription. Do not expose a service-role key or delete only one part of the account.
4. **Privacy and terms:** Existing documents in `docs/PRIVACY_POLICY_DRAFT.md` and `docs/TERMS_OF_SERVICE_DRAFT.md` are review drafts only. They contain unresolved contact/address/effective-date fields and require verification of actual data flows, retention, overseas processing, consumer-law wording and operator details. Do not publish as final policy until these are resolved.
5. **Password protection:** Supabase security check reports leaked-password protection is disabled. Supabase documentation states this feature is available on Pro and above. The available project connection here does not expose an Auth configuration write operation, so this audit did not change the setting. Review the project's Auth settings and plan before enabling it.
6. **Production lifecycle test:** No new real paid subscription was created as part of this audit. Prior sandbox testing is not a substitute for a production webhook observation; do not ask the owner to purchase a subscription merely to repeat already completed sandbox tests.

## Required owner-supplied information / actions

- A monitored customer support and privacy contact email.
- A business contact address if required for the operator's disclosures.
- Confirm the operator's final legal identity and update the proposed Larson Industries / pending ABN language after registration.
- Complete a fresh iPhone smoke test and confirm the backup import on the owner's device; browser-local data cannot be inspected or restored remotely.

## Release recommendation

The code release is deployed and automated checks pass. Treat the product as a controlled technical preview until the account-deletion path, customer support contact, final legal disclosures, custom-domain smoke test and production billing event verification are complete. Do not advertise that all commercial launch requirements are satisfied.
