# EXRTN launch readiness — 23 December 2026

This is an internal release record, not a customer-facing promise that every launch gate has passed.

## Verified in the current release branch

- Repository: `ttamlarson/OVERLOAD`
- Branch: `exrtn-preview`
- Release version: `5.20.11`
- The app shell, update manager, beta feedback client and service worker version identifiers were aligned to 5.20.11.
- Production app metadata no longer points the AI coach at the staging Worker; the staging Worker origin was removed from the app-shell Content Security Policy.
- GitHub Actions validation run for commit `149bacdc0eed1f623b3e6743c29c3a228e00b369` completed successfully. Checks included account-client syntax, application JavaScript/PWA metadata, and coach engine/API tests.
- Cloudflare Pages production deployment for commit `4a2d4f23619535a8df8dbb491fb421c1dc78f614` completed successfully and is the canonical deployment aliased to both `https://exrtn.com` and `https://www.exrtn.com`.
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


## Follow-up technical audit — 23 December 2026

- Confirmed the deployed production billing Worker has the production Stripe secret bindings, production D1 binding, Supabase URL, and the agreed A$9.99 monthly / A$69.99 annual price IDs. Secret values were not read.
- Confirmed both custom domains remain active and the Pages project production branch is `exrtn-preview`.
- Confirmed the production billing Worker implements authenticated subscription status, checkout, billing portal, cancellation scheduling, signed webhook verification and D1 event idempotency. This does not replace a real production webhook observation.
- Confirmed no Supabase Edge Functions are currently deployed for this project and the EXRTN account client has no account deletion workflow. The current encrypted-sync storage uses a separate legacy Worker/D1 identity that is not linked to the Supabase user ID. A safe all-data deletion flow cannot be completed until sync ownership and retention are redesigned; no partial deletion was deployed.
- Found the EXRTN app's encrypted-sync client resolves to the same-origin `/v1/sync` route when the AI endpoint metadata is blank. The legacy sync Worker is configured for the old OVERLOAD domain and legacy billing API. It is therefore not an EXRTN production-ready endpoint.
- Mitigation committed in `d81ea64047eb5513959dabac2753ed86ff9688ad`: cloud sync activation/connect/restore controls are paused, existing recovery keys are preserved, local snapshot recovery remains available, and no remote cloud copies are deleted.
- Release bumped to **5.20.11** to ensure installed PWAs can receive the safety change. Version metadata, update manager, feedback client, service worker cache name and cache-busted HTML assets were updated together.
- Supabase security scan reports no critical issues. It still reports leaked-password protection disabled. The Supabase organization is on the Free tier; the feature is documented as Pro-and-above, so enabling it would require a plan change. No upgrade was made.
- GitHub validation for the sync safety change completed successfully before the version bump. GitHub Actions validation for commit `149bacdc0eed1f623b3e6743c29c3a228e00b369` passed. Cloudflare subsequently deployed the branch's later readiness-document commit `4a2d4f23619535a8df8dbb491fb421c1dc78f614` as the canonical production deployment on both custom domains.

## Additional remaining launch gates

1. Complete the migration of encrypted sync to an EXRTN-specific Worker that checks the current Supabase/Stripe entitlement model, and add account-linked ownership so deletion can remove associated ciphertext safely.
2. Implement a privileged, authenticated account deletion operation that cancels or resolves paid subscriptions, removes Supabase Auth identity, removes billing metadata and deletes linked encrypted data in a coordinated and auditable sequence.
3. Decide whether to upgrade Supabase to Pro for leaked-password protection; no upgrade is assumed or authorised.
4. Publish reviewed privacy, terms, refunds and support details only after the operator contact information and actual retention/overseas-processing disclosures are supplied and verified.
5. Complete the fresh physical-device smoke test and import the owner's backup on the owner's device. This cannot be performed remotely.


## Follow-up completion attempt — 23 December 2026

- Verified Cloudflare Pages production deployment `bc0d4003-f811-4512-920f-7b52246f2058` completed all stages successfully and is aliased to `https://exrtn.com` and `https://www.exrtn.com`. It contains the branch state including the 5.20.11 sync safety change.
- Confirmed production billing D1 contains the EXRTN billing/customer/event/subscription tables plus legacy account/session tables. The separate legacy encrypted-sync D1 contains only recovery-key-based sync and revision-history tables; it has no Supabase user ownership mapping.
- Confirmed the production billing Worker verifies Supabase JWTs and reads/writes Stripe billing metadata, but its deployed route set does not include an account deletion endpoint or an EXRTN encrypted-sync route. The old sync Worker accepts a recovery-key-derived credential and is not linked to a Supabase account or the production billing entitlement check.
- Therefore the cloud-sync migration and account deletion cannot safely be completed by simply pointing the PWA at the old Worker or deleting a Supabase identity. Doing so risks orphaning or deleting the wrong user's encrypted backups and leaving Stripe/billing records behind. Sync remains deliberately paused; no cloud backup or billing data was changed.
- Supabase project is healthy, on the Free plan, and the current security scan reports one warning: leaked-password protection disabled. No Auth settings write operation is available through the connected project tools; enabling the feature also requires the Pro plan. No paid plan change was made.
- Privacy and Terms remain unpublished review drafts. The monitored support/privacy email, business contact address, effective date and final operator registration details remain unresolved; no contact details or legal identity were invented.
- Physical-device verification and owner backup import remain uncompleted because they require interaction with the owner's iPhone/browser storage. No claim is made that the backup has been restored on-device.

## Current release decision

EXRTN 5.20.11 is deployed on both public domains and automated code checks pass. It is **not yet cleared for unrestricted commercial launch**. The remaining blockers are: (a) EXRTN-owned sync migration and coordinated deletion implementation, (b) decision/plan change for leaked-password protection, (c) completed legal operator/contact details and legal review, and (d) owner-run iPhone/backup verification plus a genuine production webhook observation. Keep encrypted cloud sync disabled until its replacement is deployed and tested.
