# OVERLOAD Subscription Business Model

**Status:** Proposed commercial model — pricing and final feature gates require founder approval and customer validation.  
**Date:** 3 December 2026

## 1. Business direction

OVERLOAD is moving to a subscription-first software business. Do not introduce lifetime purchases or one-off unlocks for the ongoing product. Subscription revenue should fund continued coaching, product improvements, secure sync, and support.

The product promise is a serious strength and physique training system that helps people plan, log, understand and improve their performance — with useful coaching grounded in their own training history.

The subscription must provide continuing value. Do not paywall a user's ability to access, export or delete their own historical data.

## 2. Proposed plans

Founder-approved initial pricing test (3 December 2026): A$9.99 monthly and A$69.99 annually. These are test prices, not yet live store products or a validated willingness-to-pay result.

| Plan | Proposed price | Role |
|---|---:|---|
| Free | A$0 | Useful entry product and acquisition channel |
| OVERLOAD Pro Monthly | A$9.99/month | Low-commitment paid option |
| OVERLOAD Pro Annual | A$69.99/year | Preferred value plan; equivalent to about A$5.83/month |

Annual pricing represents approximately 42% less than paying monthly for 12 months. Test willingness to pay before treating either price as final. Do not use fake discounts, countdowns or misleading trial language.

### Free — keep people training

- Core workout logging and exercise history.
- Basic programme creation and editing.
- Body-weight records and basic progress view.
- Local-first use and offline access.
- Data export and account/data deletion controls when accounts are introduced.
- A small, clearly described sample of coaching/insight features may be offered to demonstrate value.

### Pro — ongoing performance system

- Unlimited programme tools and advanced progression insights.
- Full Big Three and strength-performance analytics, including Sinclair score where supported by valid body-weight and lift records.
- Detailed training volume, muscle-group workload and recovery trends.
- Nutrition targets, history and advanced nutrition analysis.
- Personalised coaching features, with transparent usage limits where AI has a per-request cost.
- Cross-device cloud backup and sync once the secure backend is production-ready.
- Native widgets, wearable companion features and advanced integrations as they become generally available.
- Priority support and regular premium programme/content updates.

Feature gates must be implemented centrally and consistently. Never remove access to a user's existing records when a subscription expires. Expiry should restrict Pro-only creation or analysis features, not lock the user out of their data.

## 3. Subscription infrastructure

### Recommended direction: RevenueCat for mobile entitlements

Use RevenueCat as the initial subscription-management layer for iOS and Android, subject to account setup, pricing and fee review. The native app currently uses Capacitor 7.4.3. RevenueCat's current Capacitor SDK v15 requires Capacitor 8, so do not install the latest major version blindly. Start by evaluating and pinning the Capacitor 7-compatible 10.3.x line (10.3.8 is the current candidate in the compatibility table), then verify the native iOS and Android builds before enabling billing. Plan a separate Capacitor 8 / RevenueCat SDK upgrade later. Use one entitlement identifier, overload_pro, and a single subscription group where possible.

- iOS purchases must use Apple In-App Purchase for digital functionality sold in the app, subject to the current storefront rules and applicable entitlements.
- Google Play distributed Android builds must use Google Play Billing for digital subscriptions unless a documented policy exception applies.
- Web/PWA checkout is a separate implementation decision. Do not assume the native Capacitor purchases plugin works in a normal browser. Evaluate RevenueCat Web Billing or a separate web payment provider and ensure all channels resolve to the same customer entitlement.
- Keep provider secret keys and webhook secrets server-side only.
- Verify webhook signatures, make event processing idempotent, and handle renewals, grace periods, billing retries, cancellations, refunds, revocations and expiry.
- Do not trust a client-side boolean or local storage value as proof of paid access.

### Entitlement contract

The app should consume a small provider-neutral entitlement state:

- tier: free or pro
- isActive: boolean
- productId: store product identifier, if present
- expiresAt: timestamp or null
- willRenew: boolean or unknown
- source: verified provider / local offline cache / unknown
- lastVerifiedAt: timestamp

The server/provider is authoritative. A cached entitlement may support a short offline grace period, but must expire safely and must never grant permanent access. Account identity and purchase identity must be linked carefully so subscriptions restore across a user's devices without merging unrelated people's data.

## 4. Purchase and account experience

Before public launch, implement and test:

1. A transparent plan comparison screen with monthly and annual prices, billing period, renewal terms and cancellation instructions.
2. A free trial only if the trial duration, conversion date and post-trial price are unmistakably disclosed.
3. Purchase, restore purchases and manage subscription actions.
4. A subscription status screen showing current plan, renewal/expiry state and store-management path.
5. Graceful handling of store unavailable, pending purchase, cancelled purchase, billing retry, refund and entitlement refresh.
6. Account sign-in and cross-device identity before enabling cloud sync.
7. Privacy notice, terms, refund/cancellation policy, support contact and data deletion flow.
8. A no-subscription experience that preserves workout logging, offline use and access to existing history.

Do not show a paywall during an active workout or interrupt logging. Explain the value at relevant moments and allow dismissal.

## 5. Cost controls and unit economics

AI and cloud services create variable costs. Before launch:

- Measure AI cost per request and per active Pro subscriber.
- Set sensible usage allowances, rate limits and abuse protection.
- Prefer deterministic/offline coaching for routine tasks; reserve paid AI calls for higher-value coaching.
- Track storage, database, sync, observability, support and payment-provider costs.
- Model net revenue after store commissions, taxes, refunds and payment fees.
- Set a minimum contribution margin before scaling paid acquisition.

Never promise unlimited AI usage until real usage data proves the economics work.

## 6. Validation and launch gates

### Gate A — customer evidence
- Interview 15–25 target lifters.
- Test the A$9.99 monthly and A$69.99 annual hypotheses with clear feature descriptions.
- Ask what users would pay for, what they expect to remain free, and what would make them cancel.
- Recruit an initial closed beta before enabling real charges.

### Gate B — product readiness
- No known critical workout/data-loss defects.
- Onboarding, workout logging, programme editing, history and backup/restore work reliably.
- Premium features deliver repeat value, not just a one-time novelty.
- Privacy, security, support and deletion flows are ready.

### Gate C — billing readiness
- Sandbox purchases, restore, renewals, cancellations, refunds, billing retry and expiry all pass.
- Server-side entitlement verification and webhook replay/idempotency tests pass.
- Cross-device access and account recovery are tested.
- App Store and Google Play metadata accurately describe the subscription.

### Gate D — paid beta
- Start with 20–25 invited testers, then expand toward 100.
- Measure activation, first workout completion, weekly active users, workouts per active user, week-4 retention, trial-to-paid conversion, paid conversion, churn, refunds and support burden.
- Do not scale marketing until retention and contribution margin are credible.

## 7. Initial commercial targets

Planning targets only — not forecasts:

| Milestone | Paying subscribers | Gross monthly equivalent at A$69.99/year |
|---|---:|---:|
| First paid validation | 25 | About A$146 |
| Early traction | 100 | About A$583 |
| Growth milestone | 500 | About A$2,916 |

Gross figures exclude taxes, store commissions, refunds, AI/cloud costs and operating expenses. Annual cash receipts are not the same as recognised monthly recurring revenue.

## 8. Immediate implementation sequence

1. Approve the free/Pro boundary and pricing hypothesis.
2. Create store products and subscription group after developer accounts and legal business details are ready.
3. Add a provider-neutral entitlement service and feature-gate tests, initially in non-enforcing/preview mode.
4. Integrate RevenueCat in the native Capacitor app after confirming the app's Capacitor and platform versions meet current SDK requirements.
5. Add secure server-side webhook processing and customer identity mapping.
6. Add purchase, restore, manage-subscription and status screens.
7. Add web checkout only after the shared entitlement and account model is tested.
8. Run sandbox and closed-beta billing tests before any public paywall is enabled.

## 9. Explicit non-goals

- No live charging or production paywall in this implementation phase.
- No permanent Pro access based only on a local flag.
- No lifetime purchase for ongoing cloud or AI services.
- No forced subscription to access, export or delete existing workout data.
- No cloud sync launch until authentication, privacy, deletion and conflict handling are production-ready.


## Founder-approved business and channel decisions (3 December 2026)

- Funding model: self-funded; reinvest early profits into product development and measured growth.
- First commercial channel: web/PWA. Native iOS and Android are a later expansion, not a simultaneous launch requirement.
- Ownership intent: founder retains 100% initial ownership; future shareholders may be considered later. No equity grants or informal promises without professional advice and written agreements.
- Proposed legal entity: Australian proprietary company, working name candidate OVERLOAD Technologies Pty Ltd, subject to ASIC name availability, IP Australia clearance and professional advice. This is a proposal, not a registered entity or cleared name.
- Registration timing: prepare the paperwork and checks now, but defer paid incorporation until the founder has sufficient funds and has confirmed the company name, registered office, director and share details, and IP ownership arrangements. The current under-A$500 budget is below the previously identified ASIC registration fee.
- Accounting: founder-managed bookkeeping and expense tracking, with a registered tax agent/accountant engaged for initial structuring advice, tax/GST assessment, annual accounts and company compliance.
- Pre-incorporation IP: document current ownership of repositories, source code, app assets, domains and brand materials. Obtain appropriate assignment or licence documents if these assets are to be transferred to the company after incorporation.

### PWA billing distinction

The initial commercial product is the browser-based PWA. A browser checkout must be implemented and tested separately from native App Store / Google Play purchases. Do not assume a Capacitor native purchases SDK works in a normal browser. Select a web-compatible payment provider, maintain a server-authoritative shared entitlement, and review applicable storefront rules before enabling purchases in native apps.

### Revised immediate milestones

1. Complete PWA stability, data integrity and release validation.
2. Finish PWA onboarding, privacy, terms, support and account/data controls.
3. Select a web payment provider and design secure server-side subscription verification.
4. Implement PWA checkout, subscription status, cancellation and account recovery.
5. Test payment lifecycle and entitlement enforcement end-to-end.
6. Run a 20–25 person closed beta, then a controlled paid beta.
7. Validate first 25 and then 100 paying customers, retention and contribution margin.
8. Expand to native iOS and Android once the PWA has demonstrated repeat usage and paid demand.
