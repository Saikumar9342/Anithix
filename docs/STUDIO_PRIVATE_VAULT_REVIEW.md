# Studio private configuration vault — server-only review candidate

**Status:** Review-only, not deployed. This overlay is additive to Anithix Studio commit
`8e3921fe9879f0e88d438418fa9ba38f4ce86e73`. It has no active HTTP route, no production
credentials, no database access, no rules migration and no client changes. Tests use
synthetic values and an in-memory transactional-store interface only.

## What the candidate provides

- Node `crypto` AES-256-GCM with a fresh 12-byte cryptographic random nonce and
  explicit 16-byte authentication tag for each encryption. Every envelope has exactly
  `schemaVersion`, `keyVersion`, `nonce`, `ciphertext`, `tag`. Binary encoding is
  canonical base64url. Nonces/tags/key sizes and ciphertext/secret lengths are bounded
  and strictly validated; the maximum plaintext is 16 KiB.
- Domain-separated canonical associated data (AAD) binds schema, owner UID, product
  ID, environment, secret name and encryption-key version. Copying a ciphertext
  between owners, products, environments or names, modifying the key version, or
  tampering with a tag/ciphertext/nonce fails authentication. Only authenticated
  plaintext may be used inside server code; no plaintext is returned by the
  owner-facing service.
- Versioned server-only key ring, explicit current key, old-key decryption for
  rotation, fresh encryption on a rotation, and failure on an absent key. No key,
  secret, envelope, underlying exception message or stack is part of the service
  response; only safe metadata (project, environment, name, existence, revision,
  key version). Nonces are random, not derived from time, users or identifiers.
  Random collisions are probabilistically negligible at Studio's expected scale,
  not a mathematical uniqueness guarantee; enforce conservative per-key usage
  limits/rate limits and rotate well before high-volume use.
- Injected owner verifier and ciphertext-only storage adapter with revision
  compare-and-swap (CAS); stale/concurrent writes fail without overwriting a record.
  Authorization is checked before any storage access. Owner UID is derived from
  the verified server result, never from the client's input.
- Temporary internal buffers are cleared where possible. JavaScript garbage
  collection and immutable strings cannot guarantee memory erasure; process
  isolation and a minimal plaintext lifetime remain necessary.

## Why no live route exists yet

The observed Studio source uses the Firebase client SDK and client-side
`verifyBrandOwner`, plus public read-only REST endpoints for brand/UI publication.
It does not have an established, independently verified server Firebase token
verifier and server-only storage adapter. A browser flag or client-side owner
check is not sufficient for a private vault. The service explicitly requires those
adapters. Do not expose it before the following prerequisites pass.

## Required implementation and deployment gates

1. **Server identity verification.** Add a reviewed server-only Firebase Admin
   integration (or equally strong official server verifier) using the exact
   `anithix-studio` Firebase project. Verify ID token signature, issuer, audience,
   expiry and revocation on every private action; require `google.com`, verified
   email and recent reauthentication (for example a five-minute policy), using
   server time and checked `auth_time`. Re-read the authoritative
   `brandOwners/{uid}` document server-side, require `enabled == true` and its
   UID equal the token UID. Derive permitted app IDs from trusted owner policy.
   Never accept an owner role, UID, provider or freshness assertion from browser
   payloads. The injected verifier must never return raw token claims to the page.
2. **Server-only storage.** Store one record per validated, scoped identity under
   a dedicated namespace such as
   `vaultOwners/{uid}/products/{productId}/environments/{environment}/secrets/{secretName}`.
   Persist only the validated envelope, integer revision and server-generated
   non-secret timestamps. Keep it entirely separate from `brandPublished`,
   `uiPublished`, draft documents and all public APIs. Explicitly deny all
   direct client reads/writes/listing on this namespace; keep the rest of the
   owner/public rules unchanged. Firebase Admin bypasses client rules, so
   authenticate and authorize in server code for every call. Give the hosting
   service identity only the least privilege available for its exact project;
   do not suggest that Firestore client rules constrain Admin access.
   Implement CAS using a Firestore transaction, and return only the exact
   validated record shape to this module. Review/verify actual current rules and
   run authenticated and unauthenticated emulator/integration tests before any
   owner-approved deployment. Start with no migrated records.
3. **Protected key material.** Provision fresh independent 32-byte cryptographic
   random keys through the host's protected **server-runtime** secret
   facility or an approved external key manager. Never commit keys, include them in
   client builds or use `NEXT_PUBLIC_*` names. The candidate recognizes
   `ANITHIX_VAULT_KEYRING` (JSON mapping key versions such as v1 to canonical
   base64url 32-byte keys) and `ANITHIX_VAULT_ACTIVE_KEY_VERSION`; do not put real
   values in examples, source files, logs, chat, screenshots or the repository.
   Never reuse Firebase API keys, service-account credentials, user passwords or
   tokens as AES keys. Confirm host secret isolation, deployment-context access
   and revocation controls before enabling an endpoint. No service-account key
   belongs in a client bundle. No key provisioning happened here.
4. **HTTP and browser boundary.** An eventual Node-runtime private route must be
   explicitly server-only (including Next's server-only import fence), default
   disabled until verification. Accept only exact bounded request fields, fixed
   allowed product/environment and secret-name types, do not permit arbitrary
   URLs or provider probes, and never expose a plaintext-read API. A same-origin
   exact Studio Origin/Host policy, no cross-origin CORS, verified bearer on
   every request, strict content types/size limits, mutation CSRF protection,
   per-owner/request rate limiting and `Cache-Control: private, no-store`
   are required. All errors must be generic; conflict is the only safe distinct
   response. No secret in provider URLs, query strings, analytics, trace
   attributes, request logs or error reports. Do not send real secret values
   to browser storage, IndexedDB, service workers, logs, local/session storage,
   brand drafts, published UI manifests, public previews or other products.
   A password-like input field may hold a typed value briefly for transport to
   the authorized same-origin server over HTTPS; it must be cleared immediately
   after use, never prefilled, never persisted or returned by the server.
   Owner-facing operations are write, metadata and separately confirmed rotation.
5. **Server use only.** If a trusted, narrowly allowlisted integration later
   requires a saved key, authorize the service operation separately, scope its
   lookup, decrypt within the server process just before one permitted operation,
   never use an arbitrary caller-supplied URL, and clear the returned buffer in
   a finally block. Never forward the key to another app iframe or Studio
   preview message. This review module contains no integration access.
6. **Rotation and backups.** A new host key version can become active for new
   records while the old version remains available for decryption. Rotate
   existing records through the authenticated, transactional CAS path; verify
   read-after-rotate, run inventory checks and test recovery before retiring
   the old version. Missing/unknown keys fail closed. Do not silently delete
   old keys or overwrite a concurrent update. A normal brand/UI config export
   contains public data only. If the owner separately requests a private vault
   backup, design an explicitly encrypted dedicated backup format using a
   distinct protected backup key, its own version/AAD/envelope and access
   control. Never emit plaintext secrets (including in CSV, JSON, ZIP or
   diagnostics). No private export or backup route is provided by this overlay.
7. **Free-tier considerations.** The crypto itself uses built-in Node runtime,
   no paid AI or crypto service. Firestore transactions and hosting requests
   still consume existing quotas; measure actual usage and do not enable a paid
   tier, external key manager or new provider without approval. The 16 KiB
   limit and per-secret record design constrain storage. Production credentials,
   owner authorization, exact host secret setup and actual rule deployment
   remain separate verified steps.

## Run review tests

From a clean checkout after applying the additive files:

```sh
node --test src/lib/server/vault/vault.test.mjs
```

15 tests cover successful encryption and exact envelope structure, 512 fresh
nonces, AAD cross-context/version replay rejection, ciphertext/tag/nonce tamper,
wrong/missing keys, malformed/noncanonical encoding and bounds, protected key
ring failures, authenticated rotation, ciphertext-only writes and metadata
responses, denied/stale/non-owner/project-mismatched requests, owner separation,
CAS concurrency and stale rotation, sanitized errors, invalid injected envelope,
and revision exhaustion. Tests do not touch Firebase, Netlify, any user data,
real access tokens or real credentials.

Before enabling any live route, additionally verify actual server token
revocation and recent-auth conditions, current owner record denial, direct
client rule denial, valid production storage CAS/read-back, host secret
presence without exposing values, no cache or credential logging, cross-origin
rejection, missing-key failure, rotation/recovery and public export exclusion.
