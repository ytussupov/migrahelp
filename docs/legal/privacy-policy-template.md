# MigraHelp privacy policy — publication draft

> **Do not publish unchanged.** Replace every `[[...]]` field, verify the listed processors and retention periods against the production setup, review this draft with counsel familiar with Kazakhstan data-protection requirements, and publish a stable HTTPS page. App Store Connect requires a public policy URL.

**Effective date:** [[DATE]]  
**Operator:** [[LEGAL_ENTITY_NAME]], [[REGISTERED_ADDRESS]]  
**Contact:** [[PRIVACY_EMAIL]]

## Information we process

When you use MigraHelp, we process account identifiers and email address; profile details you choose to provide (such as origin/destination country, city, migration status and language); chat messages and generated drafts; family checklist entries; files and document metadata you choose to upload; subscription entitlement identifiers; and technical request/security logs. Map searches use Apple Maps or 2GIS as identified in the app. The app requests device location only when a feature needs nearby results and after iOS permission is granted.

Do not enter passport numbers, payment-card numbers, or other highly sensitive identifiers into free-text fields unless the relevant feature explicitly requires the document upload. Payment card details for iOS subscriptions are handled by Apple. MigraHelp does not receive the full payment card number.

## Why we use this information

We use information to create and secure your account, sync your profile and checklists, store documents at your direction, answer AI requests, enforce plan limits, process subscription entitlements, provide support, and protect the service against abuse. We do not use uploaded migration documents for advertising.

The legalization calendar stores deadlines and the selected document/status category locally on your device. These calendar entries are not uploaded to MigraHelp servers. If you choose to add a deadline to Apple Calendar, the system event editor shows the event and asks you to confirm saving it; MigraHelp does not read existing calendar events. Optional local deadline notifications are scheduled by iOS and can be disabled in Settings. Deleting the app removes this locally stored calendar data.

## Processors and sharing

Production services may include Supabase for authentication, database and private file storage; xAI (Grok) for MigraAI text responses (Groq or OpenAI only if the operator switches providers); OpenAI for OCR or document analysis when those features are configured and requested; Apple for App Store subscriptions and native map search; and 2GIS for map search when configured. Before launch, confirm the exact providers, regions, contracts, and retention behavior for each production integration and update this list. We share information only as needed to provide a feature, meet legal obligations, or protect rights and security.

For Sign in with Apple, an Apple refresh token is encrypted on the server so MigraHelp can revoke the Apple authorization when you delete your account. The unencrypted token is not stored in the app or database.

AI providers receive only the information needed for the feature you invoke. The app should obtain your consent before sending a document for AI analysis. AI output is informational and can be inaccurate; it is not legal advice.

## Storage, security and retention

We use access controls and private storage to protect account data and uploaded files. No internet service can guarantee absolute security. We retain account data and files while your account is active or as needed to provide the service. When you delete your account, we initiate deletion of account-linked database records and private files, subject to limited records we must retain for security, accounting, dispute resolution, or legal compliance. Specify the actual deletion schedule here: [[BACKUP_DELETION_PERIOD]].

## Your choices and rights

You can edit profile information, remove documents, withdraw optional document-analysis consent, and initiate account deletion from the app. You may also contact [[PRIVACY_EMAIL]] to ask about access, correction, deletion, or other rights under applicable law. Deleting your MigraHelp account does not cancel an Apple subscription; manage that subscription in Apple Account settings.

## Children

MigraHelp is not designed for children to create independent accounts. Family checklist features should be used by an adult account holder, with only the minimum information needed.

## Changes and contact

We may update this policy as the service changes. We will publish the current version at [[PRIVACY_POLICY_URL]] and update the effective date. Contact [[LEGAL_ENTITY_NAME]] at [[PRIVACY_EMAIL]] with privacy questions.
