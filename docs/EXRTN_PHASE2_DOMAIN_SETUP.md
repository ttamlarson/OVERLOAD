# EXRTN Phase 2 — Domain and isolated staging preparation

**Staging hostname:** `exrtn-staging.ttamlarson.workers.dev`  
**Future production hostname:** `exrtn.ttamlarson.workers.dev` (not yet created)  
**Status:** Prepared in source control only. Domain registration and live DNS availability are NOT confirmed. No production domain, DNS, Worker route, Pages custom domain or existing OVERLOAD installation has been changed.

## Hosting decision — 3 December 2026

Use the account-provided Cloudflare `workers.dev` hostname for the EXRTN staging build. The connected Cloudflare account has the `ttamlarson` Workers subdomain and the existing OVERLOAD Worker already uses it. No custom domain or domain purchase is needed for this staging phase.

The staging hostname is a proposed target until a separate Worker named `exrtn-staging` is deployed and verified. It is not currently live. The existing `overload.ttamlarson.workers.dev` production Worker remains untouched.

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

1. Register `exrtn.com.au` in the correct legal owner's name and confirm the registrant in auDA WHOIS.
2. Add the domain to the intended Cloudflare account and follow the exact DNS/ownership instructions Cloudflare supplies. Do not guess A, AAAA, CNAME or nameserver values.
3. Deploy the EXRTN app to an isolated staging Worker/Pages project, not the current OVERLOAD production project.
4. Test HTTPS, manifest, icon display, service-worker scope, offline behavior, CSP, API CORS and backup import on iOS Safari and Android Chrome.
5. Build the full EXRTN app branding and ensure the new app reads/imports the verified migration package into its own origin only after user confirmation.
6. Keep `overload.ttamlarson.workers.dev` and all current OVERLOAD URLs, service worker scope and storage keys live. No redirect or forced migration.
7. Only after successful device and data-integrity testing, schedule a separately approved public launch.

## Explicit non-actions

- No DNS records or nameservers changed.
- No domain purchased or claimed.
- No custom domain added to Cloudflare.
- No Worker deployed from `wrangler.exrtn.jsonc`.
- No change to the existing production `wrangler.jsonc`, production manifest, existing OVERLOAD app title, service-worker scope or local data key.
- No redirect, data transfer, or user-facing migration launch.
