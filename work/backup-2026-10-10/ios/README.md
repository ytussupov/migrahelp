# MigraHelp iOS + Supabase backend

Native SwiftUI app for iOS 16+. The app talks directly to Supabase Auth, PostgREST, Storage, and Edge Functions. Open `MigraHelp.xcodeproj` in Xcode and select the `MigraHelp` scheme.

## App features

- Live MapKit place search for Almaty, with category filters, clustering, directions and explicit provider attribution. It uses the authenticated 2GIS catalogue when configured and falls back to live Apple Maps search when Supabase/2GIS is not configured. There are no seeded/demo pins.
- A private family relocation tracker with separate residence, healthcare and child education steps for each household member.
- In-app language selection for Russian, English, Kazakh, Simplified Chinese and Turkish, persisted locally and to the signed-in profile.
- Widget-style home dashboard with system light/dark appearance, document and checklist status, chat entry, and National Bank of Kazakhstan reference rates.
- Email/password and Google PKCE sign-in, plus Telegram Login Widget flow. Sessions and OAuth verifier are stored in Keychain.
- Private document storage, user-owned metadata, explicit AI/OCR consent, expiring 24-hour sharing links, and delete.
- Per-user procedure checklists, persisted chat history, server-streamed MigraAI responses, subscription status, and native StoreKit 2 subscriptions.
- Native Sign in with Apple using nonce validation through Supabase Auth; email, Google and Telegram remain optional providers.
- In-app account deletion that revokes the stored Sign in with Apple authorization, removes private document objects, then deletes the Supabase Auth user (database records cascade).
- 183-day presence calculator with local travel history, monthly chart, and a legal caveat based on Tax Code Article 217.
- Russian/Kazakh AI request-letter drafts, SOS calls, and official Ministry of Justice / MFA links.

## Configure the iOS app

1. Create a Supabase project, make sure **Authentication → Providers → Email** and **Allow new users to sign up** are enabled, and apply the migrations in `../supabase/migrations/` in order (`supabase db push` after linking the project). This includes `202610010007_family_relocation.sql`, which creates private per-account family groups and member checklists. The local `supabase/config.toml` explicitly enables project and email signups.
2. Copy `Secrets.xcconfig.example` to `Secrets.xcconfig`, then set the project URL and public/anon key. This file is ignored by Git. The public key is expected in a client app; never put a service-role/secret key here.
3. In Supabase Auth, configure the production site URL, add `migrahelp://auth-callback` to the redirect URL allow-list, and configure SMTP/email confirmation for production. Configure Google OAuth credentials separately if Google sign-in is needed.
4. Enable Sign in with Apple for App ID `com.migrahelp.ios` in the Apple Developer account and enable the capability for the Xcode target. In Supabase Auth, enable Apple and list the native App ID as a valid client ID. Set the Apple provider up in Supabase before releasing.
5. Configure `MIGRAHELP_PRIVACY_URL` and `MIGRAHELP_TERMS_URL` in the ignored `Secrets.xcconfig`. The documents in `../docs/legal/` are drafts with required operator/contact/legal fields; replace all placeholders, review them for each release territory, host them on HTTPS, and enter the same privacy URL in App Store Connect.
6. Create an auto-renewable subscription group in App Store Connect with product IDs `com.migrahelp.ios.pro.monthly` and `com.migrahelp.ios.vip.monthly`. Add localized names, billing periods, prices, review screenshots, and subscription disclosures. Native purchase/restore uses StoreKit 2; it does not open Stripe Checkout from the iOS app.
7. For 2GIS as the primary provider, deploy the `almaty-places` Edge Function and set the server-only `TWOGIS_API_KEY` secret. Without that backend configuration, the app still searches live Apple Maps results. Open the Xcode project and run on an iOS 16+ simulator or device.

The project can also be built from the command line with `xcodebuild -project MigraHelp.xcodeproj -scheme MigraHelp -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build`.

## Configure server functions

Set server-only values from `../supabase/.env.example` as Supabase Edge Function secrets. Apply all migrations, including `202610010010_keyword_knowledge_search.sql`, `202610010008_appstore_subscriptions.sql`, and `202610010009_apple_auth_tokens.sql`. Deploy the functions used by the app, including `migra-ai`, `knowledge-ingest`, `delete-account`, `apple-link-credential`, `verify-apple-purchase`, and `apple-server-notifications`. MigraAI defaults to Groq using `MIGRAAI_PROVIDER=groq`, a server-only `GROQ_API_KEY`, and `GROQ_CHAT_MODEL=openai/gpt-oss-20b`. The free provider uses keyword retrieval over the reviewed knowledge corpus; it does not require paid embeddings. Import human-reviewed official sources into `knowledge_chunks` or the assistant will state it cannot verify local legal details. OCR and contract analysis still require `OPENAI_API_KEY` and their deployed functions. Apply migration `202610010006_contract_analysis.sql` before deploying `analyze-contract`. The checker accepts PDF, JPEG and PNG up to 20 MB, charges the existing monthly AI quota, and stores only the structured report; MigraHelp does not persist extracted contract text.

For Apple server verification, configure `APPLE_BUNDLE_ID`, `APPLE_ISSUER_ID`, `APPLE_KEY_ID`, and `APPLE_PRIVATE_KEY` from App Store Connect's In-App Purchase key. Set a high-entropy `APPLE_NOTIFICATION_TOKEN` and configure App Store Server Notifications V2 to call `apple-server-notifications?token=<same-secret>`. The app uses server API verification of each signed StoreKit transaction and links subscriptions using the authenticated account's `appAccountToken`. Configure Test and Production App Store environments and product IDs before enabling sales. Stripe Checkout remains available for the web product only; do not surface it to unlock iOS digital features.

For Sign in with Apple and deletion-time token revocation, also configure `APPLE_SIGNIN_CLIENT_ID`, `APPLE_SIGNIN_TEAM_ID`, `APPLE_SIGNIN_KEY_ID`, `APPLE_SIGNIN_PRIVATE_KEY`, and a randomly generated 32-byte base64 `APPLE_TOKEN_ENCRYPTION_KEY`. This is a separate Sign in with Apple key and client ID; do not reuse or expose App Store purchase keys. The authorization refresh token is encrypted at rest in `apple_auth_tokens` and revoked before account deletion. If revocation cannot be completed, deletion returns an error so the user can retry rather than leaving provider authorization active.

The Apple notification handler obtains transaction data from the authenticated App Store Server API before updating entitlement records. Review production notification behavior, renewals, refunds, revocations, billing retry and grace periods in App Store sandbox and TestFlight before launch. Apple signing keys are server-only.

Telegram sign-in additionally needs a bot username, BotFather-allowed web domain, bot token, and a random `TELEGRAM_SESSION_SECRET` of at least 32 characters. Add the Supabase function callback domain to the bot's allowed domains. Google and Telegram sign-in require provider-side setup.

Deploy the `generate-letter` Edge Function as well. It creates an editable administrative inquiry draft, saves it to `generated_documents`, and uses the same monthly AI quota. It never signs or submits official government forms.

## Legal and data setup

The migration seeds a general Kazakhstan checklist, not individualized legal advice. The RAG corpus is empty until reviewed official-source text is ingested through the protected `knowledge-ingest` function. The map searches actual catalogue entries, not fabricated pins. 2GIS results are paginated and deduplicated by 2GIS ID; if unavailable, Apple Maps search provides a clearly labeled fallback. Provider coverage depends on each catalogue's indexing and search results; do not describe listings as legally verified or guaranteed exhaustive.

The presence counter is a self-reported calendar helper, not a residency decision or tax calculation. In 2026 the Kazakhstan Tax Code identifies 183 days and the centre of vital interests as separate residency criteria (Article 217). The app deliberately does not calculate tax payable or infer the user's status. Travel periods are stored locally on the device. Emergency contacts link to government sources. No lawyer directory is presented as verified until the dataset is curated.

`document_notification_jobs` records expiry reminders, but push delivery/APNs scheduling is not configured. Do not submit until the public policy/terms URLs are hosted, legal templates' placeholders are replaced and reviewed, a support contact is set, real App Store products and credentials are configured, and account deletion is verified against production storage. See `../docs/legal/` for publication drafts that must be completed by the operator.
