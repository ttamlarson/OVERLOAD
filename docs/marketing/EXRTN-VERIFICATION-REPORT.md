# EXRTN / OVERLOAD — Verification Report

**Audit date:** 2026-12-03  
**Repository:** `ttamlarson/OVERLOAD`  
**Production PWA URL:** https://ttamlarson.github.io/OVERLOAD/

## Executive result

The source-level release pipeline is now green and GitHub Pages successfully built and deployed commit `63ddee851be75f62d4a82db7a4ab82d6521448dd`. This is not yet a verified commercial EXRTN launch. The deployed app still identifies itself as OVERLOAD, subscription checkout is not present in the app source, public account registration/authentication is not present, and physical-device acceptance tests remain outstanding.

## Verified and fixed in this audit

1. Fixed two literal escaped newline sequences in `sync-client.js` that caused Node syntax errors.
2. Aligned `update.js` and `beta-feedback.js` release constants to `version.json` 5.15.30.
3. Aligned cache-busted app asset query versions in `index.html` to 5.15.30.
4. GitHub Actions validation passed, including application JavaScript/PWA metadata checks and the full configured Node test command.
5. GitHub Pages build/deployment workflow completed successfully for the same latest commit.
6. Cloudflare account inspection confirmed a deployed Worker named `overload`, the `AI_API_KEY` secret binding exists (secret value not read), the AI rate limiter is bound at 10 requests per 60 seconds, the allowed origin is the GitHub Pages origin, and the `SYNC_DB` binding points to the encrypted sync database.
7. A read-only D1 schema query confirmed the encrypted sync tables exist: `overload_sync`, `overload_sync_chunks`, `overload_sync_history`, and `overload_sync_history_chunks`.

## Remaining launch blockers

### P0 — Brand mismatch
The live source still declares `<title>OVERLOAD</title>`, manifest name and short name `OVERLOAD`, and the user-facing copy is overwhelmingly OVERLOAD. The EXRTN/EXERTION rebrand is not implemented in the actual product surfaces. Do not market this as EXRTN until the approved app name, home-screen label, icon, title, descriptions, in-app labels and legal/business identity are made consistent. Preserve legacy storage and backup compatibility during migration.

### P0 — No paid checkout
No Stripe/checkout/subscription/payment implementation was found in the app source or repository search. There is no verified paid entitlement, renewal, cancellation, refund, failed-payment or webhook flow. Do not accept subscription payments yet.

### P0 — No account system
No public registration/login/account authentication flow was found in the app source. The current app is local-first, with optional recovery-key encrypted sync. A recovery key is not the same as a customer account or subscription identity.

### P1 — Legal and support surfaces
The repository root has no standalone published privacy policy, terms of service, refund/cancellation policy or customer support page. These need to exist and be reviewed before taking payment, including Australian consumer and privacy obligations.

### P1 — Manual device and data-safety tests
CI is source-level verification only. Still required on physical iPhone Safari, Android Chrome and desktop:
- fresh install / home-screen install and relaunch
- offline launch and reconnection
- update prompt and safe activation
- create/edit/delete programmes and save/reopen workouts
- export backup, valid restore, malformed restore rejection, and pre-restore safety backup
- encrypted sync pairing, upload, restore, conflict handling and recovery-key loss behaviour using disposable test accounts/data

### P1 — AI service acceptance
Cloudflare Worker configuration has AI enabled and an AI provider secret binding. The code applies exact-origin checks and IP-based rate limiting, but an allowed Origin is not user authentication. Before commercial exposure, add provider spend limits/monitoring and verify live requests with synthetic non-sensitive data, including invalid-origin rejection, rate-limit behaviour, provider timeout and structured-output failure. Do not expose claims of AI availability until end-to-end tested.

### P2 — Marketing
The faceless launch playbook and social copy pack are committed, but actual video templates, finished social creatives, landing page conversion tracking, approved testimonials and a real customer funnel are not yet verified as live.

## Release decision

**Status: NOT READY TO ACCEPT PAYMENTS.**  
**Status: Source CI: PASS.**  
**Status: GitHub Pages deployment: PASS.**  
**Status: Cloudflare Worker/D1 configuration presence: VERIFIED; full end-to-end user workflows: NOT YET VERIFIED.**

The next safe sequence is: finish the approved EXRTN rebrand without changing data compatibility; implement and test identity/entitlements/payment; publish legal/support pages; complete device and data-safety testing; then invite the six existing testers to a paid conversion pilot.
