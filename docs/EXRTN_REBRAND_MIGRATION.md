# EXRTN Rebrand and PWA Migration Plan

**Implementation status:** Phase 1 migration preparation is implemented on `feature/exrtn-rebrand-migration`. This is not a production rebrand or domain cutover.

## Non-negotiable data protections

- Keep the existing legacy localStorage key `apexProtocolData_v1` unchanged.
- Never clear localStorage, IndexedDB, browser databases, or user records during a branding or service-worker update.
- Keep the existing OVERLOAD domain and service-worker scope available as the legacy installation.
- Do not redirect old home-screen installations to a different origin and assume their local data will follow. Browser storage is origin-scoped.
- Take a verified backup before any restore. Do not automatically overwrite a destination profile.
- Retain an exportable fallback for users who decline migration or have no account.

## Phase 1 — prepare existing installations (implemented in this branch)

- Added `exrtn-migration.js`, a no-storage-write helper that creates an EXRTN migration package from the existing app backup payload.
- Package metadata records source origin, source/target brand, export time, schema version and record counts.
- A SHA-256 checksum detects package corruption or edits before import.
- Added a **Prepare EXRTN migration package** action beside the existing JSON backup control.
- Existing import flow verifies the checksum for EXRTN packages, then uses the existing backup validator and existing safety-copy-before-restore flow.
- The original data key, data model, current brand, current manifest identity and existing app origin remain unchanged in this phase.
- Added the migration helper to the service-worker precache and incremented only the app-shell cache version.

## Phase 2 — provision the new origin (blocked on owner input)

Before implementation, the owner must provide and control the exact domain name. Do not guess or register a domain.

- Configure DNS and TLS for the selected domain.
- Configure hosting/deployment and production security headers.
- Set the new manifest `id`, `start_url`, `scope`, EXRTN app name and new icon assets for the new origin.
- Keep the old domain's manifest, start URL, scope and service worker compatible with already-installed users.
- Do not serve the new-origin manifest or worker from the old origin as a shortcut; they belong to separate origins.
- Confirm Cloudflare Worker CORS, CSP, AI endpoint allow-list and any callback/origin configuration for the new hostname before enabling those features.

## Phase 3 — new-origin import experience

- Build a dedicated EXRTN import screen that accepts only supported backup/migration formats.
- Verify SHA-256 package integrity and the existing schema validator before writing anything.
- Show source brand/origin, export timestamp and counts for workouts, foods, measurements, recoveries, routines and cardio.
- Create a destination safety backup if destination data already exists.
- Require explicit user confirmation before replacing destination data. Prefer a merge workflow only after record identity and conflict rules are designed and tested.
- Verify post-import counts and provide a downloadable receipt/report.
- Never delete source data or disable the old installation after import.

## Phase 4 — release and monitor

- Test on iOS Safari home-screen PWA, Android Chrome PWA, desktop browsers and native wrappers where applicable.
- Test full export/import using anonymised copies and realistic large datasets.
- Test malformed JSON, oversized files, invalid checksums, unsupported schema versions, quota failures, interrupted imports and destination profiles containing existing data.
- Verify workouts, PRs, bodyweight history, routines/programmes, nutrition, recovery, cardio, settings and current workout.
- Pilot with internal devices first. Keep old origin online throughout the rollout.
- Communicate that users may need to add the new EXRTN shortcut separately. A browser cannot transfer an installed PWA's home-screen shortcut or origin-scoped storage to a new domain automatically.

## Release gates

Do not switch production branding/domain or announce migration complete until:

1. The owner confirms the exact domain and has DNS control.
2. Name and trade mark clearance is adequate for launch.
3. The new-origin app is deployed and tested.
4. iOS and Android migration tests pass.
5. Data integrity and restore tests pass.
6. The legacy origin is confirmed operational and rollback is documented.

## Current limitations

- No new domain has been supplied or configured.
- No DNS, certificate, hosting custom-domain, Cloudflare Worker origin, or production manifest cutover has been changed.
- The production app remains OVERLOAD on its current origin.
- Phase 1 is migration preparation only; it does not yet create a new EXRTN installation or move any user's data.
