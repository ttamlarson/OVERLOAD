# EXRTN Privacy Policy — review draft (not approved for publication)

**Status:** Draft for Australian privacy/legal review. Do not publish until the operator's legal identity, contact details, actual production data flows, retention periods and applicable privacy obligations have been confirmed.

**Public business identity:** Larson Industries (proposed business name; registration pending)  
**Operator:** The sole trader operating as Larson Industries  
**Product:** EXRTN  
**ABN:** Not currently registered  
**Effective date:** [insert date]  
**Privacy contact:** [insert monitored support/privacy email]  
**Business address:** [insert required contact address]

## 1. Scope

This notice describes the intended handling of information when a person visits or uses EXRTN, a strength-training and fitness PWA. EXRTN is a product operated under the Larson Industries business identity by a sole trader. Larson Industries is not currently represented as a company or incorporated entity. This notice is not a substitute for a completed privacy impact assessment or legal review.

## 2. Information EXRTN may handle

Depending on the features a person chooses to use, information may include:

- Account details such as email address, display name and authentication/session information.
- Training records, exercises, sets, loads, repetitions, programmes and personal records.
- Nutrition and food logs, calorie and macro targets.
- Measurements, recovery records, cardio entries and challenge progress.
- Backup files and encrypted synchronisation data.
- Subscription identifiers, plan status and payment-related metadata.
- Support or beta feedback that a user chooses to submit.

Workout, nutrition, measurement and recovery information can be sensitive personal information in context. Users should not enter information they do not want processed by the selected feature.

## 3. Where information is stored and processed

EXRTN is designed as a local-first PWA. Core training records are stored in the browser on the device. Clearing browser/site data, losing a device or using private browsing can make local records unavailable. Users should export and securely retain their own backups.

If a user enables encrypted cloud sync, encrypted backup data is sent to EXRTN's Cloudflare service for storage. The recovery key is intended to remain under the user's control and is not included in portable JSON backups. Loss of the recovery key may make encrypted cloud backups unrecoverable.

Account authentication is provided by Supabase. Subscription checkout and card processing are provided by Stripe. EXRTN's Cloudflare billing service stores subscription and entitlement metadata needed to operate the service. Stripe handles card details; EXRTN does not intend to store full card numbers or security codes.

Third-party libraries and hosting providers may process limited technical information when the app is loaded or a feature is used. The exact providers, locations, logs and retention periods must be confirmed before publication.

## 4. AI and automated features

AI coaching is currently intended to remain disabled unless the service is explicitly configured and enabled. Before enabling any AI feature, EXRTN must disclose what information is sent, to which provider, for what purpose, the applicable retention/training settings and how a user can opt out. AI suggestions are informational and must not silently change a user's records or programme.

## 5. Purposes

Information may be used to provide the app, maintain account access, verify subscriptions, synchronise encrypted backups when requested, respond to support requests, secure the service, diagnose faults and comply with legal obligations.

EXRTN should not use personal training or nutrition records for unrelated marketing without a separate lawful basis and appropriate notice/choice.

## 6. Disclosure and service providers

Information may be processed by the hosting, authentication, database, payment and support providers needed to operate features selected by the user. The final published policy must identify the actual providers and explain relevant overseas processing and safeguards.

EXRTN does not sell personal information as a business model. This statement must be checked against the final analytics, advertising, feedback and integration configuration before publication.

## 7. Security

EXRTN uses browser-local storage for core records and is designed to encrypt cloud backup payloads before upload. No internet service or encryption design can guarantee absolute security. Users should protect their devices, passwords and recovery keys and keep independent backups.

## 8. Retention and deletion

Local records remain on the user's device until the user deletes them or clears browser data. Cloud backup revisions, authentication records, billing records, logs and support records may have separate retention periods. Those periods and the deletion process must be documented and implemented before publication.

Users must be given a working way to request account closure and deletion of personal information, subject to records that must be retained by law or to resolve payments/disputes. Account deletion is a release blocker until its workflow is implemented and tested.

## 9. Access, correction and complaints

To request access to or correction of account information, or to raise a privacy complaint, contact [insert privacy contact]. The final policy must explain response times and any applicable escalation route.

## 10. Children

EXRTN is not designed for children to create independent accounts. A parent or guardian should contact EXRTN before allowing a child to use any feature. The operator must set and publish an appropriate minimum-age and consent policy before launch.

## 11. Changes

The operator may update this notice as the service changes. Material changes should be communicated in the app or through another appropriate channel.

---

## Publication gate

Do not publish until all bracketed fields are completed and reviewed. Confirm the live architecture, data flows, third-party dependencies, international disclosures, retention schedule, access/correction/deletion procedures, age policy, privacy contact and Australian Privacy Act applicability with an appropriately qualified adviser. Confirm the registered business name and ABN before replacing the proposed-name wording with final registration details.
