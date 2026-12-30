# Private request payload encryption (review candidate; disabled)

This adds a deliberately narrow encrypted **write request** primitive for the
prospective owner-authenticated Studio secret vault. It is not a generic retrofit
of public posts, analytics, identity/UI catalogs, Firebase SDK traffic or other
app APIs. No route, UI, auth provider, Firebase/Firestore rules, persistence
adapter, KMS integration, real credential or production flag is changed. Existing
at-rest vault code is reused unchanged. **Do not connect this module to a live
endpoint until the deployment requirements below pass independent review.**

## Wire contract and operation

- Proposed fixed HTTPS operation: `POST /api/private/vault/put-secret`.
  It is an AAD constant only; the route does **not** exist in this candidate.
- The client obtains the authenticated Studio server's current public descriptor
  (RSA-OAEP public SPKI, SHA-256 fingerprint key ID, schema 1, fixed suite
  `RSA-OAEP-256+A256GCM`). Public key length is RSA-3072 with exponent 65537;
  private key is never present in browser assets, responses, public tokens or logs.
  A fingerprint is consistency checking, **not** trust establishment: the HTTPS
  origin and authenticated descriptor source must already be trustworthy.
- Each request uses a CSPRNG-generated independent 256-bit AES key and random
  96-bit IV with AES-GCM/128-bit tag. RSA-OAEP/SHA-256 wraps the 32-byte AES key
  under the server public key. No custom encryption primitives are implemented.
  The format is a private, versioned envelope, **not** a JWE interchange claim.
- Canonical ASCII JSON body has exactly eight fields, in fixed order:
  `schemaVersion,suite,keyId,requestId,issuedAt,iv,wrappedKey,ciphertext`.
  Ciphertext contains the trailing 16-byte GCM tag. All binary values are
  unpadded canonical base64url. Reject extra/duplicate fields, alternate JSON
  encodings, wrong key sizes, unknown suite/version, malformed or oversized
  data. Plain value is 1–16 KiB bytes, canonical body at most 24 KiB.
- Both the OAEP label and GCM AAD authenticate the same deterministic JSON
  tuple: domain, version, suite, fixed POST route, key fingerprint, 128-bit
  request ID, integer Unix milliseconds issuance, independently verified owner
  UID, project, environment, secret name and nonnegative CAS revision.
  The clear target and revision must be supplied by a future fixed route;
  caller-provided identity is never a trusted server assertion. Secret names
  and contextual metadata are not hidden by this envelope.
- Server rejects messages at age >=120s or >5s ahead of its own clock,
  rechecks freshness before and after the replay claim, and atomically claims
  the authenticated request ID before attempting any mutation. The nonce
  record key is a namespaced key fingerprint and request ID, and the expiry is
  computed by the server. Reusing a request ID is not permitted even if the
  downstream write fails; re-read metadata and create a fresh envelope to
  retry. No nonce is consumed for malformed or unauthenticated ciphertext.
- Authentication stays outside the envelope (HTTPS Authorization bearer
  header), and the trusted server verifier is called before asymmetric
  decryption and rechecked by the existing vault service before mutation.
  The owner UID must be stable across those checks. Same original server
  vault validates target, encrypts at rest with its separate AES-256-GCM key
  ring, writes transactionally with compare-and-swap and returns metadata only.
  The transport receiver has no plaintext-returning method.
- Only the existing authenticated downstream revision conflict can have its
  distinct response after nonce consumption. Other parser, crypto, auth,
  freshness and store errors use one generic message/code without nested
  details. Buffers holding copied plaintext/raw AES keys are cleared in
  finally blocks (best effort; JS/GC may retain copies). Browser forms must
  still avoid retaining the original secret or logging it.

## Module boundaries

- `src/lib/private-payload/contract.mjs`: shared data validation, canonical
  wire representation, AAD and limits. No server imports.
- `src/lib/private-payload/client.mjs`: secure-context WebCrypto sealing only;
  returns canonical JSON. Receives bytes, never persists them. No private key,
  no server imports, no network transport.
- `src/lib/server/vault/encrypted-vault-put.mjs`: Node-only receiver with
  `createEncryptedVaultPut({keys,activeKeyId,verifyOwner,nonceStore,vault,store,clock})`,
  async `getPublicDescriptor({token,target})` and
  `putEncryptedSecret({token,target,expectedRevision,body})`, integrates the
  existing real vault service. Do not import from a client bundle.
- Tests are synthetic only.

## Required before any live integration (not implemented)

1. **HTTPS and authentication**. Same-origin HTTPS with HSTS, valid trusted
   TLS, strict POST content type, no CORS wildcard, origin/CSRF protection as
   applicable, Auth bearer token not in URL or ciphertext, server Firebase
   Admin verifier for signature/issuer/audience/expiry/revocation + Google
   provider, verified email, fresh reauth, active owner/project permissions.
   Never trust a client UID, any boolean owner field, or unverified token
   claims. The verifier injected here is a contract, not an implementation.
2. **Key provisioning/rotation**. Generate RSA-3072/OAEP-SHA-256 encryption
   key pairs in an authorized server key-management boundary. Import a
   private key as a nonextractable decrypt-only CryptoKey (and public as
   exportable encrypt-only), source it from a protected server secret/KMS
   bootstrap, never repo/config files, `NEXT_PUBLIC_*`, frontend, logs or
   Firestore public documents. This candidate accepts 1–4 pairs, derives
   SHA-256 fingerprint and checks each key pair with a nonsecret probe.
   Serve only active descriptor via authenticated no-store endpoint; old
   private decrypt keys may overlap briefly with the freshness window,
   then retire. Keep the separate at-rest AES key ring and rotation policy;
   do not reuse keys between purposes. Cloud KMS/HSM integration is not
   supplied here. Provisioning must be authorized independently and no
   deployment should claim FIPS/third-party audited compliance from this code.
3. **Replay store**. Inject a trusted, durable, shared atomic create-if-absent
   operation across every server instance, e.g. a dedicated server-only
   transactional Firestore document with deterministic nonce-record ID and
   bounded retention. Atomic insert success returns true; existing/unknown
   result or outage rejects. No in-memory production store, no read-then-write
   race, no early TTL eviction (retain through server-computed expiry; delayed
   TTL cleanup is safe), no weakening Firebase rules. The nonce store contains
   only public key fingerprint, random ID and expiration. The nonce claim and
   vault CAS need not share a transaction for at-most-once acceptance: a crash
   after claim consumes the request; clients must re-read metadata and obtain
   a new envelope for a retry. Real server replay-store tests are pending.
4. **HTTP request limits and logging**. Limit streamed request bytes to
   24 KiB before JSON parse/allocation at proxy + application; reject
   compressed/unexpected bodies or enforce both compressed and decoded limits.
   Rate-limit per verified owner/source before RSA operation, set bounded
   request/decrypt/store timeouts and concurrency, disable body capture,
   request/response logging and error stack details for endpoint. No public
   sending of secret values/envelopes/keys, no caching authenticated responses.
   Future route must expose metadata-only response and generic errors.
5. **Review and validation**. Independent cryptographic/security review;
   registered server-only imports with bundling test; real authentication,
   transactional replay race, key rotation, storage policies, clock behavior,
   CSRF/content-type/body-size limits, frontend no-storage/log checks, encrypted
   roundtrip and negative tests against a private test deployment with synthetic
   data. Keep disabled until these checks pass.

## Threat model and honest limitations

This is defense-in-depth for a bounded application payload after trusted TLS,
not a TLS substitute, not end-to-end encryption from the server, not a digital
signature, not proof of user intent by itself. A compromised browser/XSS,
malicious client code, compromised server/key manager, stolen valid owner token
or malicious authorized operator may still access/use plaintext. Authentic
public descriptors depend on the HTTPS/server trust boundary. A compromised
session may race a valid captured request; durable atomic claim allows only
one acceptance. It protects the operation against untrusted contextual changes,
tamper and duplicate acceptance within the defined freshness bounds, when the
auth and replay-store contracts are correctly implemented. Metadata, message
timing and payload length are not concealed; application memory clearing is
best-effort. No production encryption, account access, credential storage,
backend endpoint, key provisioning, deployment or live enablement is claimed.

## Candidate verification

Run from this source root:
```sh
node --test src/lib/server/vault/vault.test.mjs src/lib/server/vault/encrypted-vault-put.test.mjs
CHROMIUM_PATH=/path/to/usable/chromium node --test src/lib/server/vault/encrypted-vault-put.browser.test.mjs
```
Observed: 31/31 Node tests pass (15 existing at-rest, 16 new payload tests).
The optional isolated Chromium smoke also passed in a localhost secure context
using an existing test Chromium binary: real browser WebCrypto sealed synthetic
bytes; the actual server receiver accepted them, enforced owner context and
nonce claim, and the unchanged vault persisted authenticated ciphertext only.
No external network requests; no server/private-key module served. The synthetic
test host is not a production endpoint or an HTTPS/auth integration test.
