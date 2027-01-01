# First-party Orbis read-only preview SSO (staged, disabled)

This is a product-specific preview capability, not single-sign-on to an ordinary
Orbis account. Normal Google/passkey authentication and every normal write,
publishing, API and MFA gate must remain unchanged. Existing preview with normal
Orbis product session remains available when this feature is disabled.

## Authority and isolation

Orbis is the sole durable authority for exact Studio owner ↔ Orbis product
identity mapping, pending interaction, confirmation, grant replay, one-use
redeem tickets and revocation. Studio has **no persistent mapping store, no new
Firestore project/database, no IAM grant, no service account, no existing lowcode
permission expansion**. Duplicate Studio-side state was intentionally removed:
Firestore IAM on a database does not provide collection-only isolation, while
additional databases may affect the free tier. The Orbis-owned store must be
reviewed and provisioned for atomic state changes and bounded retention before
enabling this feature.

Studio validates the existing Firebase Studio owner token with current Google
sign-in, verified email, TOTP enrollment, revocation timestamp and exact
brandOwners record. In this opt-in path it also verifies the immutable Google
provider subject from the signed Firebase token against current Identity Platform
account lookup rawId. The Orbis Google identity **must be the same immutable
Google subject**; no email matching. Orbis verifies its own Firebase UID,
tenant, Google provider subject and fresh passkey at one-time approval. Studio
re-verifies fresh MFA on every status, link, preview and revoke request, with maximum auth_time age 300 seconds. Refreshing an ID token does not refresh auth_time; after five minutes another verified Studio Google/TOTP sign-in is required for a new grant or link action. This policy is not extended. Existing already-issued preview access is bounded by the short Orbis TTL. No
Firebase token crosses product origin. Ordinary Orbis login is not created or
changed by a preview grant.

## Provisioning gates

The separate browser UI flag NEXT_PUBLIC_ANITHIX_ORBIS_PREVIEW_SSO_ENABLED must also be explicitly activated. All default off; no real secrets, live network calls, actual account linking or
database changes are included in this candidate. A separate review and approval
of actual Orbis durable repository, exact read-only endpoints, deployment
and account linking is required.

Studio server-only settings:
- ANITHIX_ORBIS_PREVIEW_SSO_ENABLED=1
- ANITHIX_ORBIS_PREVIEW_SSO_PROVISIONED=1 (only after Orbis authority and keys verified)
- ANITHIX_ORBIS_PREVIEW_STUDIO_ED25519_PRIVATE_KEY: dedicated Studio signing key
- ANITHIX_ORBIS_PREVIEW_ORBIS_ED25519_PUBLIC_KEY: pinned Orbis verification key

Orbis must use the reciprocal separately generated key pair and pinned Studio
public key. Keys cannot be the same pair; never reuse lowcode HMAC/service
credentials. Keep private keys out of client bundles, URLs, logs, chat and source
control. Use secure hosting configuration and independent key rotation/revocation.

## Client-facing Studio endpoint

POST /api/preview-sso/v1/orbis; JSON, same-origin fresh Studio Firebase bearer
token, no browser storage or token forwarding. Status, linking and revocation
are explicit user actions. Do not automatically open popups, initiate linking
without user consent, or silently create a new preview session.

- `{"operation":"status"}` → `{"link":null}` or link object:
  state requested/approved/active/revoked, linkId; identity subject/tenant/provider
  when verified, proofHash only when approved. No Google subject is returned.
- `{"operation":"start","confirm":true}` → linkId, one-use interactionCode, expiresAt.
  User manually opens the fixed Orbis linking page https://orbis.anithix.com/preview-link, enters the one-use interactionCode (not a URL parameter), verifies Google + passkey and explicitly authorizes read-only preview linking. Interaction expires within five minutes;
  the code is an interaction pointer, not a product login or preview credential.
- `{"operation":"confirm","linkId":"…","proofHash":"…","confirm":true}` →
  active link only after a fresh signed product-state proof and exact confirmation.
  proofHash is a deterministic digest of immutable link tuple + original challenge,
  independent of transient status nonce, signed proof and timestamp.
- `{"operation":"preview","linkId":"…","challenge":"<64 lowercase hex SHA256>"}` →
  one-use opaque code and expiresAt, max 30 seconds. The PKCE verifier originates
  and remains in the Orbis iframe; Studio sees only the challenge/code. Transfer
  via an explicit iframe source/origin and existing per-preview nonce-bound
  message exchange, never a URL, log, stored cookie or a normal session token.
- `{"operation":"revoke","linkId":"…","confirm":true}` → revoked link and
  productConfirmed:true after fresh signed Orbis state verification.
  If Orbis is unavailable, returns 503 with code REVOCATION_UNCONFIRMED and productConfirmed:false. Never claim
  revocation succeeded. New preview grants fail closed; already-issued preview
  capabilities remain only for the separately enforced short product TTL.

Safe errors are generic, no identifiers or credentials. Codes: SSO_NOT_PROVISIONED
(503), OWNER_VERIFICATION_FAILED (401/403), FRESH_MFA_REQUIRED (401; only after
signed current owner+Google identity verified), LINK_REQUIRED, LINK_STATE_CHANGED,
LINK_ALREADY_EXISTS (409), INVALID_REQUEST (400/405), PRODUCT_UNAVAILABLE (503),
REVOCATION_UNCONFIRMED (503). UI should ask for Studio MFA again only for
FRESH_MFA_REQUIRED, not normal product login or general availability failures.

## Browser handoff (only after separately enabled)

Use exact existing preview frame source, origin https://orbis.anithix.com,
per-preview nonce and monotonically scoped requestId. Child generates PKCE
verifier, keeps it in child memory, and sends
`{type:"ANITHIX_PREVIEW_SSO_CHALLENGE",schemaVersion:1,productId:"orbis",nonce,requestId,challenge}`.
Studio calls the same-origin broker only for the matching challenge, replies to
that exact frame
`{type:"ANITHIX_PREVIEW_SSO_CODE",schemaVersion:1,productId:"orbis",nonce,requestId,challenge,code,expiresAt}`.
Child verifies source/origin/nonce/request/challenge, redeems on its same-origin
POST /api/preview-sso/v1/redeem with `{code,verifier}`, checks the dedicated
preview GET /status, and optionally sends
`{type:"ANITHIX_PREVIEW_SSO_RESULT",schemaVersion:1,productId:"orbis",nonce,requestId,state:"active"|"failed"}`.
An SSO result is not the existing actual-render APPLIED acknowledgment.
No code in URL, no storage/logging, no arbitrary messages or wildcard target.

## Server assertions

Fixed HTTPS endpoints on https://orbis.anithix.com only:
POST /api/preview-sso/v1/link/request, /link/status, /link/confirm, /exchange,
and /link/revoke. Redirects disabled; no user-supplied URL, no cross-app bearer,
no shared cookie, no arbitrary product, tenant or identity choice.

Envelope exact JSON object `{payload,signature}`. payload is canonical unpadded
base64url UTF-8 compact JSON; signature is Ed25519 over those exact decoded bytes,
also canonical unpadded base64url. Common fields in canonical order:
schemaVersion, iss, aud, product, purpose, studioOwner, subject, tenant, provider,
googleSubject, linkId, jti, iat, exp, challenge. Schema version 1; fixed origins;
product orbis only; max assertion TTL 30 seconds, issuer/audience direction
enforced, fresh assertion per server request, 32 lowercase hex JTI and linkId,
64 lowercase hex challenge. Google subject always verified and exact.
Link-request and link-status set subject/tenant/provider to null. Status uses
zero linkId sentinel. Link-confirm, exchange and revoke use exact immutable
linked identity (requested-state revocation uses null identity).

Status response exact `{assertion:{payload,signature}}`. Reverse signed purpose
link-state appends ordered fields state and linkChallenge. Echo request challenge
and exact Studio owner+Google subject; state none uses zero linkId, null
linkChallenge and null product identity; requested uses actual linkId+original
link challenge and null product identity; approved/active require exact immutable
product identity; revoked may have either exact linked identity or null if pending.
Signature and echoed challenge are checked by Studio before any grant.

Orbis must recheck durable link state transactionally at exchange and redeem,
consume JTI and one-use ticket atomically, enforce PKCE challenge, exact host and
short-lived host-only preview scope. It must independently constrain all
preview-readable data to linked account and explicit safe query routes, reject
every write or normal auth path, and invalidate sessions on confirmed revoke.
A forged, expired, wrong-origin, wrong-subject or unknown-state assertion fails
closed. Studio cannot see credentials or app data. No data mutation through SSO.

Primary identity references:
- https://firebase.google.com/docs/rules/rules-and-auth
- https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/ProviderUserInfo
- https://firebase.google.com/docs/auth/admin/verify-id-tokens

## Studio Canvas client
The flag NEXT_PUBLIC_ANITHIX_ORBIS_PREVIEW_SSO_ENABLED must remain off until
both server sides and the durable Orbis store are verified. The verified owner
sees one compact Link Orbis control in Refine and Arrange. Link codes are
temporary in-memory values, never passed in URLs. The Orbis top-level account
verification page is fixed and opens without an opener. Confirmation and revoke
are explicit actions. Only an exact Orbis frame, nonce, random 32-character
request ID and SHA256 challenge can receive a 30-second proof-bound code;
the Studio Firebase token stays on its original same-origin endpoint.
Run node scripts/verify-orbis-preview-sso-browser.mjs for an intercepted
browser exercise of the real React control with synthetic-only account data.
