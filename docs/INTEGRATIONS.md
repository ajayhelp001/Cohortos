# CohortOS integration decisions

Updated 16 December 2026. [V3 master](CohortOS-V3-Master.md) sections 10 and 14 supersede older provider choices. OpenAI is a Phase 3 opt-in, disabled by default. The company enables access per institute. Only its Institute Super Admin may manage the key. Local attendance answers require no AI. This is the implementation plan. SMS OTP has a dedicated panel. The other generic providers are credential storage only. Saving credentials alone does not establish connectivity.

## Settings and access

Group settings by service. Show only relevant fields for the selected provider, channel, mode and device model. Keep all configuration inside the Super Admin management workspace. Enforce permissions on the server.

| Category | Authorized operator | Approved scope |
| --- | --- | --- |
| Payment Gateway | Academy Super Admin | Choose Cashfree or Razorpay for direct institute settlement. One selection per institute |
| SMS Service | Academy Super Admin | 2Factor only, separate institute account |
| WhatsApp Service | Academy Super Admin | MSG91 only, blocked on Basic |
| Company Email Service | Platform Owner | Brevo SMTP only, Phase 2.4; controls company notices |
| Academy Email Service | Academy Super Admin | Separate Brevo SMTP account when institute mail workflows are implemented |
| Biometric Attendance | Academy Super Admin | Multiple verified devices per academy, live connections in Phase 2 |
| Infrastructure | Platform Owner only | Local development storage, Cloudflare R2 production target, encrypted backups and system configuration |

Allow at most one active provider per academy per channel. SMS and WhatsApp can use different providers. Enforce this transactionally on the backend. A failed switch must preserve the working configuration. Keep infrastructure credentials out of academy forms. Scope files and access checks to the academy.

Remove Stripe, direct WhatsApp Cloud API, generic SMS and SMTP entries, OpenAI, Gemini, Anthropic and AWS S3 from the planned menu. Replace generic Biometric ADMS with device management. Move R2 to owner infrastructure. Preserve existing saved configurations and audit history during any transition. Revisit AI and marketplace support only in Phase 3 after Gate 2 and a new decision.

## Phase 1

- **Cashfree** — Store the institute App ID and Secret Key separately from company credentials. Verify the timestamp and raw body with the PG secret. [Test keys](https://www.cashfree.com/devstudio/preview/pg/web/checkout) and [signature verification](https://www.cashfree.com/docs/payments/online/webhooks/signature-verification).
- **Razorpay** — Offer Test and Live separately. Ask for Key ID, Key Secret and a separate webhook secret. Generate a copyable academy-specific webhook URL. Keep secrets server-side. Verify the signature against the raw request body, match the academy, order, amount and currency, and process confirmed payments idempotently. Test invalid signatures, wrong tenants and duplicate deliveries. Never mark fees paid from browser confirmation alone.
- **SMS** — Configure provider authentication, sender ID, DLT entity and approved template mapping where required. Verify the exact 2Factor account and API requirements before exposing fields.
- **WhatsApp** — Configure provider authentication, registered business number, approved templates, languages and supported delivery callbacks. For MSG91 map the integrated number and template parameters. Track delivery failures and consent. Avoid duplicate messages on retry.
- **Communication workflows** — Cover activation and recovery OTP, admission confirmation, absence alerts, fee reminders, payment confirmation, published results and announcements as applicable. Use clearly labeled local mock inboxes and supported sandboxes during development. Never enable mock authentication or payment confirmation in production.
- **Imports** — CSV/Excel import and export belong in the relevant modules. Import existing OMR results in Exams and attendance exports in Attendance. Include preview, validation, row errors and manual attendance fallback. No separate OMR/CSV credentials or paid API required for file import. External scanning software may cost extra. Direct OMR scanning stays outside the current scope.

## Phase 2

- **Brevo SMTP** — Default to smtp-relay.brevo.com on port 587 with STARTTLS. Ask for SMTP login, SMTP key, verified sender address and sender name. Provide a test recipient field. Check current account limits before onboarding. Do not promise free production delivery.

  Current Phase 2.4 company-mail foundation stores encrypted notices. Development notices are explicitly local previews and can never be selected by the production SMTP worker or retried into live delivery. A configured sender is not proof of live connectivity; provider testing remains required before enabling customer email.

  Company Mail credentials and sender are now entered by the Platform Owner in Company Settings and encrypted server-side. Saving pauses delivery; production enablement requires a live SMTP test accepted for the latest saved configuration. The owner must check the test inbox. Development only queues local previews. Live bounce and delivery reconciliation remain unverified.

  Phase 2.4 delivery-event foundation: Company Settings can generate a one-time webhook token. Configure a Brevo transactional email webhook on the public HTTPS `/backend/mail/webhook/brevo` URL with the `X-CohortOS-Mail-Token` custom authentication header. Select request/sent, delivered, soft bounce, hard bounce, invalid, blocked, spam, deferred and error events. Company SMTP messages carry `X-Mailin-custom: cohortos_id=<outbox ID>`; the callback requires the matching token, recipient, live Company template and increasing event time. Local previews and Academy tests are excluded. The token is shown once and only its hash is stored. Rotating it invalidates the old token. This has only been tested with synthetic callbacks; a real Brevo callback and header echo must be verified on a deployed HTTPS domain before delivery status is trusted. See [Brevo secure webhook calls](https://developers.brevo.com/docs/secured-webhooks) and [transactional webhook fields](https://developers.brevo.com/docs/transactional-webhooks).
- **Biometrics** — Choose company, model and supported connection method before requesting settings. Evaluate eSSL, ZKTeco, Matrix COSEC, Mantra, Realtime, BioMax and Hikvision as candidates. Start with the pilot device. Verify model, firmware, vendor software, licensing and access to documentation. Support only tested methods such as vendor cloud API, ADMS/push, local connector or SDK. Provide file import for other devices. Check device mapping, last sync, duplicate punches, retries and offline recovery. Never collect raw fingerprint or face templates.

## Before enabling any provider

1. Review current official documentation, authentication, required and optional fields, pricing, onboarding, sandbox access and test limitations. Document the tested version or device model, date and evidence. Do not guess field names.
2. Provide Hindi and English setup guidance, official dashboard links, masked fields, test connection, credential update, enable/disable, last successful check, actionable errors and audit history. Show test/live modes only when supported.
3. Separate saved, unverified, test verified, live connected, disabled and failed states. Only a successful provider-specific check can establish connection for that mode. Keep unsupported options unavailable. Exclude secrets from API responses, URLs, logs and screenshots.
4. Test permissions, cross-academy isolation, invalid credentials, timeouts and end-to-end workflows with fixtures and available sandbox accounts. Record external tests still pending. Mock success cannot satisfy release gates.

## Official references for implementation

Review [Razorpay keys](https://razorpay.com/docs/payments/dashboard/account-settings/api-keys/) and [webhook validation](https://razorpay.com/docs/webhooks/validate-test/), [MSG91 SMS](https://docs.msg91.com/en/sms/send-sms), [MSG91 WhatsApp](https://docs.msg91.com/en/whatsapp/template-bulk), [2Factor WhatsApp](https://www.2factor.in/v4/services/whatsapp-business-api.html), [Brevo SMTP](https://help.brevo.com/hc/en-us/articles/7924908994450-Send-transactional-emails-using-Brevo-SMTP), [R2 pricing](https://developers.cloudflare.com/r2/pricing/) and [ZKTeco WDMS](https://zkteco.com/en/ZKBio_WDMS/ZKBio_WDMS). Obtain exact vendor API documentation before implementing each adapter.

## Step 5.1 SMS OTP (existing implementation before V3 migration)

Settings ? Integrations ? SMS uses one encrypted SMS OTP configuration per academy. Legacy SMS Gateway credentials are ignored. A new save replaces the previous configuration. Off removes the active credentials. Without configuration OTP defaults to local mock only for loopback development/test and is otherwise unavailable. Platform accounts have no academy SMS provider. Keep development isolated from real accounts.

- [MSG91 SendOTP](https://docs.msg91.com/en/otp/sendotp) requires Authkey and an approved OTP template ID containing ##OTP##. Send the six-digit application code and 91-prefixed number.
- [2Factor SMS OTP](https://www.2factor.in/API/DOCS/SMS_OTP.html) uses V1 standard SMS with API key, Indian mobile and custom code. Confirm route availability with the provider account before rollout.
- Live mode activates chargeable requests immediately. Send test SMS requires explicit confirmation and uses the saved key. Check receipt manually. Accepted indicates API acknowledgement only. The test code cannot activate an account. Unconfirmed requests should be checked in the provider dashboard before retrying. No automatic retries.
- Do not log outbound URLs or headers in infrastructure traces. Before production, test actual delivery, account-specific template approval, limits and production operations. Status callbacks and WhatsApp remain separate.


16 December 2026 - V3 section 17 supersedes earlier TOTP requirements for future implementation. Replace authenticator enrollment with password plus SMS for privileged users after verifying owner and academy recovery. Restrict 123456 to explicit loopback demo challenges before 2Factor activation. Invalidate mock challenges on activation. Never fall back to mock OTP. Preserve the current responsive light UI, test charts and deliver documented shared APIs at final handoff. No runtime changes.


## 16 December 2026 - OTP implementation

New SMS settings accept only 2Factor. MSG91 SMS configuration is legacy data and cannot send OTP through the current flow. Preserve old records until reviewed. The local demo switch LOCAL_DEMO_OTP=true requires a development or test API with a loopback origin and explicit demo or apex slug, or the seeded platform owner. Keep this switch off in hosted and shared environments. For a clean local demo, use 123456 only with a current challenge.

Before switching a demo academy to live, verify its administrator mobile in Account security and retain recovery codes. Live activation invalidates pending challenges, even on provider failure. Prior live activation blocks later demo re-enablement for the academy. Off disables sending. Saving credentials does not verify delivery. The company owner uses PLATFORM_2FACTOR_KEY independently. Disable the local flag before company rollout. Check verified phones and existing recovery access before migrating admins. An account missing both cannot complete live login. No real delivery was tested.

New academy administrators receive a single-use setup code via the owner during creation. Transfer it separately from the password. Save the replacement recovery codes, configure the academy's 2Factor service and verify the mobile. The setup code remains valid until consumed. Add an expiry and reissue procedure before production rollout.

## Payment boundaries approved 17 December 2026

The Platform Owner uses Cashfree only for company billing in Phase 3. Each Institute Super Admin chooses Cashfree or Razorpay for tuition. This supersedes previous Razorpay-only guidance. Phase 1.9 covers one-time tuition payments to institute accounts. Only the Institute Super Admin confirms direct offline receipts. Reserve invoice-based AutoPay for company subscriptions in Phase 3. Never split a subscription at checkout. Company-approved monthly partner payouts have their own ledger and transaction references. Provider payout support remains unverified. See [payment checks](DEVELOPMENT-PLAN.md).

## 1.9B local sandbox checkout

An authorized student or linked guardian can test the remaining balance in one click. Default off. Apply 202612170004_sandbox_orders first. Use only an isolated local environment with TUITION_SANDBOX=true, a loopback APP_ORIGIN, and institute test credentials. Production is blocked. Do not expose a demo server or mock OTP to the internet. An approved isolated HTTPS webhook endpoint is still needed for provider testing.

Cashfree uses POST https://sandbox.cashfree.com/pg/orders (2025-01-01), a synthetic test contact and v3 modal checkout. Razorpay uses test key IDs, POST https://api.razorpay.com/v1/orders and standard checkout. Forward only successful Cashfree payment events or Razorpay payment.captured events to POST /tuition/sandbox/webhook on the API. Preserve the exact body and provider signature headers. Only verified captures update SandboxOrder. They never issue a payment receipt or reduce real fees. A changed balance requires review. Changing keys invalidates pending signatures. The provider SDK, external callbacks, timeout recovery and settlement reconciliation still require testing before release.

## 2026-12-17 - Cashfree checkout deferred by owner

Cashfree credentials and actual merchant checkout testing are deferred by owner decision until the project is ready. Continue local fixtures and independent development without requiring a merchant account. Keep actual provider checkout, webhook delivery, reconciliation and refund verification as mandatory payment activation checks before real collection. Public Cashfree DevStudio can be used to explore sandbox checkout without a merchant account, according to https://www.cashfree.com/blog/devstudio/ . Playground results do not verify CohortOS merchant credentials or callbacks.

## 28 December 2026 - Academy owner KYC storage

Phase 2.5 collects only the registering owner's PAN and Aadhaar card scans. The API validates PDF/PNG/JPG signatures and a 5 MB limit, encrypts document contents with the local `INTEGRATION_KEY`, and stores them in `KycDocument` outside normal workspace reads. Only the Company Owner and the matching academy administrator can download via authenticated no-cache routes. Company approval or rejection queues an email; local preview does not establish provider delivery. Backup and restore must protect this ciphertext and the integration key independently. Existing academies keep active KYC status during migration; new academies wait for Company review before normal operations.
