# Dedicated private runtime backend (candidate; disabled by default)

This implementation has been fixture-tested, not provisioned or live-verified. It
must not be pointed at the Studio or portfolio projects.

## Separate database and identity
- Exact project: `anithix-runtime-config`, default Firestore database. Keep it dedicated
  to private composition definitions, review metadata, immutable revisions, and the
  bounded replay ledger only. No portfolio or existing app records.
- Deploy the dedicated deny-all client rules in `firebase/firestore.runtime-config.rules`
  **only to this project**. Existing Studio/portfolio rules must not change.
- Exact service account: `studio-runtime-writer@anithix-runtime-config.iam.gserviceaccount.com`.
  Grant a dedicated custom least-privilege Firestore data role in this project only: `datastore.databases.get`, `datastore.entities.get`, `datastore.entities.create`, `datastore.entities.update`, and `datastore.entities.delete`; no list/export/index/database-management permissions;
  no permissions in Studio, portfolio, other projects, IAM administration, or
  authentication administration. An OAuth datastore scope is not itself IAM isolation.
- Provision the service account credential through the hosting platform's secure
  server-only environment settings; do not commit it, put it in NEXT_PUBLIC variables,
  log it, transmit it to a browser, or share it via chat. Rotate/revoke it if exposed.
- Enable the Firestore API in the dedicated project, with no paid tier activation
  implied. Check actual free-tier limits; the replay ledger performs one transaction
  per authenticated service read, bounded to 256 unexpired nonces with no TTL policy.

## Server-only settings (leave disabled until provisioned and tested)
- `ANITHIX_LOWCODE_RUNTIME_PROJECT=anithix-runtime-config`
- `ANITHIX_LOWCODE_RUNTIME_SERVICE_ACCOUNT_JSON`: private service-account JSON from
  that exact project/address; the pinned OAuth token URI is required.
- `ANITHIX_LOWCODE_RUNTIME_PROVISIONED=1`: explicit provisioning gate, **only after**
  the database, deny-all rules, isolated role and credential have been independently verified.
- `ANITHIX_LOWCODE_OWNER_PROBE=1`: separately permits only authenticated owner state reads before publication. It overrides both cloud writes and service-read activation even if those flags are set. Enable `NEXT_PUBLIC_ANITHIX_LOWCODE_OWNER_PROBE=1` for the read-only check in Orbis Canvas Screens & APIs; no product data or drafts are changed.
- `ANITHIX_LOWCODE_CLOUD=1`: separately activates POST /api/lowcode/v1/review.
- `ANITHIX_LOWCODE_CAPABILITY_V2=1`: separately enables persisted v2 definitions;
  v1 otherwise remains the only accepted persisted capability.
- `ANITHIX_LOWCODE_SERVICE_READ=1`: separately activates POST /api/lowcode/v1/service/read.
- `ANITHIX_LOWCODE_ORBIS_BINDING_JSON`: exact JSON object
  `{"product":"orbis","owner":"<studio UID>","tenant":"<approved tenant>","subject":"<approved subject>"}`.
- `ANITHIX_LOWCODE_ORBIS_SERVICE_KEY`: unique cryptographically random 32-byte canonical
  base64url secret, also provisioned in the Orbis backend's separate server-only environment.
  An attacker with the service key can read only the one explicitly bound private configuration;
  rotate/revoke immediately if compromised. Never send it to clients.
- Existing Studio public Firebase API key is used only for the pinned Identity Platform user-token
  account lookup (not an administrative credential).

## Owner verification and acceptance checks
The server verifies RS256 against the pinned Google securetoken public certificates,
exact issuer/audience, expiry and fresh auth_time (maximum five minutes), Google sign-in,
verified email and actual current TOTP enrollment identifier. It rechecks revocation via
Identity Platform accounts.lookup and requires a present validSince value. It fetches only
the exact brandOwners UID document with the user's own token under existing rules.
Missing revocation data, stale authentication, disabled account, unavailable verification,
non-TOTP sign-in or mismatched owner fail closed. Do not loosen these checks to make a
deployment work. An actual owner reauthentication/MFA test must validate the response
fields (especially validSince and current TOTP enrollment) before activating review.
An unavailable user-token lookup is a blocker, not permission to infer non-revocation.

## Service read
The bound service sends compact JSON with product, owner, tenant, subject in that order.
Headers X-Anithix-Service-Timestamp (UTC seconds), X-Anithix-Service-Nonce (32 lowercase
hex characters), and X-Anithix-Service-Signature (64 lowercase hex) authenticate
HMAC-SHA256(raw 32-byte key, timestamp + "." + nonce + "." + SHA256(body bytes)).
The skew window is 30 seconds. The durable replay ledger is written transactionally
before reading the current immutable revision, and old entries are pruned on each
authenticated request. Replay, unknown binding and integrity errors are denied.
The result is a private no-store JSON payload or null for no publication; it is never
a public configuration export. Service reads do not authorize product data queries or writes.

No real credential, live endpoint call, or production transaction is included in the
fixture suite. Confirm actual cloud wiring and account response compatibility separately.

Primary references:
- https://firebase.google.com/docs/auth/admin/verify-id-tokens
- https://firebase.google.com/docs/auth/admin/manage-sessions
- https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/accounts/lookup
- https://docs.cloud.google.com/firestore/docs/reference/rest/v1/projects.databases.documents
- https://developers.google.com/identity/protocols/oauth2/service-account
- https://docs.cloud.google.com/firestore/native/docs/security/iam
