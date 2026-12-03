# EXRTN Phase 2 — Domain and isolated staging preparation

**Staging hostname:** `exrtn-staging.ttamlarson.workers.dev`  
**Future production hostname:** `exrtn.ttamlarson.workers.dev` (not yet created)  
**Status:** EXRTN staging Worker deployed on Cloudflare `workers.dev`. No custom domain registration or DNS changes were made. Existing OVERLOAD production remains untouched.

## Hosting decision — 3 December 2026

Use the account-provided Cloudflare `workers.dev` hostname for the EXRTN staging build. The connected Cloudflare account has the `ttamlarson` Workers subdomain and the existing OVERLOAD Worker already uses it. No custom domain or domain purchase is needed for this staging phase.

The separate Worker named `exrtn-staging` has now been created and deployed. Cloudflare reports deployment `7d372cb7-996e-4fa2-b31c-1109e153e456` with 100% traffic on version `05208b68-217b-4864-a843-c3d1edb36df2`; its `workers.dev` route is enabled. The existing `overload.ttamlarson.workers.dev` production Worker remains untouched. Cloudflare confirms the deployment and workers.dev route are enabled. Automated public HTTP/device smoke testing could not be completed from this session; confirm the app in Safari/Chrome before relying on it.

The EXRTN staging Worker config now allows only `https://exrtn-staging.ttamlarson.workers.dev` as the AI API origin. AI remains disabled in the staging config.

## Optional custom domain later

A branded custom domain such as `exrtn.com.au` can be considered later, after the legal registrant and trademark/domain eligibility are confirmed and a domain is added to Cloudflare. The prior availability investigation was inconclusive; do not assume it is available.

## Domain availability check — 3 December 2026

The official auDA / Identity Digital availability service is:
https://domaincheck.cctld.au/

The public page loads, but the interactive name-entry / availability result is rendered client-side and was not exposed to the available browser session. The official .au WHOIS form also requires an interactive verification challenge. The RDAP endpoint was not accessible through the available browser request.

**Result: INCONCLUSIVE — do not treat `exrtn.com.au` as available or registered.** Complete the exact live lookup in the official availability checker or an auDA-accredited registrar immediately before purchase.

Official guidance:
- auDA says the availability tool is the correct way to check whether a .au domain licence is available: https://www.auda.org.au/au-domain-names/learn-about-au-domain-names/how-to-use-the-au-whois-tool/
- Official availability checker: https://domaincheck.cctld.au/
- auDA accredited registrars: https://www.auda.org.au/registrar-resources/list-of-au-accredited-registrars/

## Eligibility warning for .com.au

A .com.au licence is not open on name availability alone. The registrant must meet Australian presence and commercial-entity eligibility requirements and the domain must have a permitted connection to the registrant (for example, company/business name, acronym, Australian trade mark, or qualifying goods/services). auDA says the usual evidence is an active ABN or ACN; an Australian trade mark may also be relevant.

The proposed parent company is not yet incorporated, and no EXRTN trade mark has been confirmed. Before purchase, ask the registrar to validate that the actual registrant and the intended EXRTN product/service meet current .com.au licensing rules. Do not register it in a developer's or unrelated person's name.

References:
- https://www.auda.org.au/au-domain-names/the-different-au-domain-names/com-au-domain-names/
- https://www.auda.org.au/au-domain-names/learn-about-au-domain-names/build-your-online-presence/how-to-register-a-au-domain-name/

## Phase 2 source preparation completed

This branch now includes:
- `manifest.exrtn.webmanifest`: separate proposed EXRTN PWA manifest; the existing production manifest remains unchanged.
- `exrtn-icon.svg`: initial vector icon concept for the new identity; final raster iOS/Android icon exports and design approval remain outstanding.
- `wrangler.exrtn.jsonc`: separate Worker/Assets project configuration named `exrtn-staging`, with AI disabled and an EXRTN origin allow-list. It does not attach a custom domain or alter the existing `wrangler.jsonc`.

## Deployment sequence for Cloudflare workers.dev staging

1. Complete the EXRTN-specific app shell: wire `manifest.exrtn.webmanifest`, `exrtn-icon.svg`, EXRTN title/metadata, and the staging AI endpoint into a separate staging build. Do not point the current production HTML at the new endpoint.
2. Deploy the staging build as a separate Worker named `exrtn-staging` with Static Assets, using `wrangler.exrtn.jsonc`; do not reuse or overwrite the `overload` Worker.
3. Verify `https://exrtn-staging.ttamlarson.workers.dev/` resolves and serves the EXRTN app over HTTPS.
4. Test manifest, icon display, service-worker scope, offline behavior, CSP, API CORS and backup import on iOS Safari and Android Chrome.
5. Keep `overload.ttamlarson.workers.dev` and all current OVERLOAD URLs, service worker scope and storage keys live. No redirect or forced migration.
6. Only after successful device and data-integrity testing, schedule a separately approved public launch. A custom domain can be attached later.

## Deployment record — 3 December 2026

- Worker: `exrtn-staging`
- URL: `https://exrtn-staging.ttamlarson.workers.dev/`
- Cloudflare deployment: `fea2ef76-41d4-4df9-b557-952658ec0c67`
- Version: `f1fb8642-8bce-4b47-be25-fe105037ecae` (100% deployment traffic)
- `workers.dev`: enabled; preview URLs: disabled
- AI: disabled; provider credentials and rate-limit binding were not configured
- App assets: bundled into this isolated staging Worker version; the checked-in Wrangler config also describes the repeatable Static Assets layout

## Explicit non-actions

- No DNS records or nameservers changed.
- No domain purchased or claimed.
- No custom domain added to Cloudflare.
- No production OVERLOAD Worker, domain, app, storage key, or installed PWA changed.
- No redirects or user-data migration performed.
- No change to the existing production `wrangler.jsonc`, production manifest, existing OVERLOAD app title, service-worker scope or local data key.
- No redirect, data transfer, or user-facing migration launch.
