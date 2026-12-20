# EXRTN iOS and Android readiness

## Architecture decision
EXRTN remains one HTML/CSS/JavaScript product and PWA. Capacitor 9 is being added as a native container so iOS and Android can share the product UI and existing account/data services without replacing the web app.

- App display name: EXRTN
- Provisional bundle/package ID: com.exrtn.performance
- Native web asset directory: www, generated from the existing app by scripts/prepare-native.mjs
- Native release work remains separate from production until acceptance testing is complete.
- Node.js 24 is required by the current Capacitor toolchain.

## Initial implementation
- Capacitor core, iOS and Android dependencies pinned to 9.2.0.
- Capacitor app configuration.
- Native web asset preparation script.
- CI workflows to generate and compile an unsigned Android App Bundle and an iOS Simulator build.

## Not yet App Store or Google Play ready
A successful simulator build or unsigned AAB is only a packaging milestone, not store approval. Remaining requirements:

1. Generate and commit maintained ios/ and android/ projects after first sync; set app icons, splash screens, launch configuration, status bar, safe areas, keyboard behaviour, deep links and Android app links.
2. Add meaningful native platform integration and test offline/error states, navigation, photo selection/capture, notifications and accessibility. Avoid shipping a bare website wrapper.
3. Replace Stripe web checkout for digital EXRTN subscriptions inside native apps with compliant Apple In-App Purchase and Google Play Billing. RevenueCat is the proposed shared entitlement layer; it requires store products, public SDK keys, entitlement configuration and webhook integration. Existing web Stripe subscriptions must continue to work on web and entitlement state must be reconciled server-side.
4. Implement in-app account deletion and a public web deletion-request page. Deletion must remove associated user data and handle active store subscriptions clearly.
5. Publish a privacy policy and terms, complete Apple App Privacy and Google Play Data Safety disclosures, and document retention, analytics, health data, photos and third-party SDK use.
6. Audit Supabase schema, RLS, authentication flows, session storage and cross-device sync for native origins and account isolation. Never ship privileged Supabase or Stripe secrets in the client.
7. Set final unique application identifiers and store ownership. com.exrtn.performance is provisional until confirmed in both developer consoles.
8. Configure Apple Developer signing, App Store Connect record, agreements, banking/tax, screenshots, age rating, review notes and TestFlight.
9. Configure Google Play Console app record, Play App Signing, signed AAB, Data Safety, content rating, testing tracks and store listing.
10. Complete real-device tests on supported iPhone/iPad and Android devices, including purchases, restore purchases, subscription expiry/refund, account deletion, login recovery, data sync and crash-free launch.

## Release gates
- Gate A: native project generation and CI builds succeed.
- Gate B: native UX, accessibility, permissions, offline behaviour and data safety verified.
- Gate C: store billing, entitlement reconciliation and account deletion tested end-to-end.
- Gate D: signed TestFlight and Play internal-testing builds pass device acceptance.
- Gate E: store metadata and review submissions complete.

No production PWA deployment or live billing changes are made by this scaffold.
