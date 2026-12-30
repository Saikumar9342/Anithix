/**
 * SERVER ONLY. Review candidate; no API route mounts this module.
 * Uses authenticated server owner context, strict request envelopes, and the
 * existing at-rest vault service. No method returns decrypted payload bytes.
 */
import {webcrypto, timingSafeEqual} from "node:crypto";
import {createVaultService, VaultConflict} from "./vault-service.mjs";
import {validateVaultContext, VAULT_PROJECTS, MAX_SECRET_BYTES} from "./vault-crypto.mjs";
import {
 PAYLOAD_VERSION, PAYLOAD_SUITE, PAYLOAD_MAX_BYTES, PAYLOAD_PROJECTS, RSA_WRAPPED_BYTES,
 canonicalBase64url, decodeBase64url, exactRecord, validateRSAKey, validatePublicDescriptor,
 validateTarget, validatePayloadContext, parseCanonicalEnvelope, payloadAAD, assertFresh,
 rejectPayload,
} from "../../private-payload/contract.mjs";

if (typeof window !== "undefined") throw new Error("Server-only module");

const crypto = webcrypto;
const authTokenValid = value => typeof value === "string" && value.length >= 1 && value.length <= 8192 && !/\s/.test(value);
const checkScopeParity = () => {
 if (MAX_SECRET_BYTES !== PAYLOAD_MAX_BYTES || VAULT_PROJECTS.length !== PAYLOAD_PROJECTS.length ||
     !PAYLOAD_PROJECTS.every(p => VAULT_PROJECTS.includes(p))) rejectPayload();
};

/** Derive a public descriptor from a trusted server-provisioned public CryptoKey. */
export async function derivePublicDescriptor(publicKey) {
 try {
  validateRSAKey(publicKey,"public","encrypt");
  const spki = new Uint8Array(await crypto.subtle.exportKey("spki",publicKey));
  const keyId = canonicalBase64url(new Uint8Array(await crypto.subtle.digest("SHA-256",spki)));
  return validatePublicDescriptor({schemaVersion:PAYLOAD_VERSION,suite:PAYLOAD_SUITE,keyId,spki:canonicalBase64url(spki)});
 } catch { rejectPayload(); }
}

/**
 * keys: 1–4 provisioned RSA-OAEP 3072-bit SHA-256 key pairs.
 * Private CryptoKeys MUST be nonextractable and have decrypt-only usage.
 * Active public key is served only through owner authentication. Old private
 * keys may remain briefly for rotation, but no previous descriptor is served.
 *
 * verifyOwner(token): same trusted server verifier as existing vault service:
 * correct issuer/audience, signature, expiry/revocation, Google provider,
 * verified email, fresh re-authentication, active owner and project grants.
 *
 * nonceStore.claim({key,expiresAt}): durable atomic create-if-absent, shared
 * by ALL instances, returns true only after successful insertion. No reads
 * followed by non-atomic writes, no local/in-memory production fallback.
 * Records contain only a namespaced public key fingerprint and random request
 * ID, and a server-computed expiry. Keep until expiry, fail closed on error.
 *
 * vault/store are the existing trusted server-only at-rest vault/CAS adapters.
 * clock supplied by server bootstrap/test only, never by request.
 */
export async function createEncryptedVaultPut({keys,activeKeyId,verifyOwner,nonceStore,vault,store,clock=Date.now}={}) {
 try {
  checkScopeParity();
  if (!Array.isArray(keys) || keys.length < 1 || keys.length > 4 ||
     typeof verifyOwner !== "function" || typeof nonceStore?.claim !== "function" ||
     typeof clock !== "function") rejectPayload();
  decodeBase64url(activeKeyId,32,32);
  // Reuse existing service constructor's trusted adapter shape checks.
  createVaultService({vault,verifyOwner,store});

  const ring = new Map();
  for (const pair of keys) {
   if (!exactRecord(pair,["publicKey","privateKey"])) rejectPayload();
   const publicKey = validateRSAKey(pair.publicKey,"public","encrypt");
   const privateKey = validateRSAKey(pair.privateKey,"private","decrypt");
   const descriptor = await derivePublicDescriptor(publicKey);
   if (ring.has(descriptor.keyId)) rejectPayload();
   // Confirm the nonextractable private key corresponds to the public descriptor
   // without exporting the private key. Random non-secret provisioning probe.
   const probe = crypto.getRandomValues(new Uint8Array(32));
   const label = new TextEncoder().encode("anithix.studio.private-vault-request.key-probe.v1");
   let recovered;
   try {
    const wrapped = await crypto.subtle.encrypt({name:"RSA-OAEP",label},publicKey,probe);
    recovered = new Uint8Array(await crypto.subtle.decrypt({name:"RSA-OAEP",label},privateKey,wrapped));
    if (recovered.byteLength !== 32 || !timingSafeEqual(recovered,probe)) rejectPayload();
   } finally { probe.fill(0); recovered?.fill(0); }
   ring.set(descriptor.keyId,Object.freeze({privateKey,descriptor}));
  }
  const active = ring.get(activeKeyId);
  if (!active) rejectPayload();

  async function authorize(token,target) {
   if (!authTokenValid(token)) rejectPayload();
   const validatedTarget = validateTarget(target);
   const actor = await verifyOwner(token);
   if (!actor || actor.owner !== true || actor.provider !== "google.com" || actor.emailVerified !== true ||
       actor.fresh !== true || !Array.isArray(actor.projects) ||
       !actor.projects.every(project => VAULT_PROJECTS.includes(project)) ||
       !actor.projects.includes(validatedTarget.projectId)) rejectPayload();
   const scope = validateVaultContext({ownerUid:actor.uid,...validatedTarget});
   return {scope,target:validatedTarget};
  }

  /** Authenticated public descriptor only. No private material/user data. */
  async function getPublicDescriptor(request) {
   try {
    if (!exactRecord(request,["token","target"])) rejectPayload();
    await authorize(request.token,request.target);
    return active.descriptor;
   } catch { rejectPayload(); }
  }

  /**
   * Route must take token from the HTTPS Authorization header and target/revision
   * from strictly validated outer context. It MUST NOT use envelope-provided UID,
   * URL or arbitrary operation; AAD binds this one fixed POST operation.
   * A successful atomic replay claim is consumed even on a later write failure.
   */
  async function putEncryptedSecret(request) {
   let rawKey, plain;
   let postClaim = false;
   try {
    if (!exactRecord(request,["token","target","expectedRevision","body"])) rejectPayload();
    // Authenticate before any asymmetric decryption, and derive owner UID from verifier.
    const {token, target:requestedTarget, expectedRevision, body} = request;
    const {scope,target} = await authorize(token,requestedTarget);
    const context = validatePayloadContext({...scope,expectedRevision});
    const envelope = parseCanonicalEnvelope(body);
    assertFresh(envelope.issuedAt,clock());
    const key = ring.get(envelope.keyId);
    if (!key) rejectPayload();
    const aad = payloadAAD(context,envelope);

    rawKey = new Uint8Array(await crypto.subtle.decrypt(
      {name:"RSA-OAEP",label:aad},key.privateKey,decodeBase64url(envelope.wrappedKey,RSA_WRAPPED_BYTES,RSA_WRAPPED_BYTES)));
    if (rawKey.byteLength !== 32) rejectPayload();
    const cek = await crypto.subtle.importKey("raw",rawKey,{name:"AES-GCM"},false,["decrypt"]);
    plain = new Uint8Array(await crypto.subtle.decrypt(
      {name:"AES-GCM",iv:decodeBase64url(envelope.iv,12,12),additionalData:aad,tagLength:128},
      cek,decodeBase64url(envelope.ciphertext,17,PAYLOAD_MAX_BYTES+16)));
    if (plain.byteLength < 1 || plain.byteLength > PAYLOAD_MAX_BYTES) rejectPayload();

    // Only cryptographically authenticated, fresh requests can consume a nonce.
    // Claim before invoking any downstream mutation; check time again after wait.
    const expiresAt = assertFresh(envelope.issuedAt,clock());
    const nonceKey = ["anithix.private-vault-put",PAYLOAD_VERSION,envelope.keyId,envelope.requestId].join(":");
    const claimed = await nonceStore.claim(Object.freeze({key:nonceKey,expiresAt}));
    if (claimed !== true) rejectPayload();
    postClaim = true;
    assertFresh(envelope.issuedAt,clock());

    // Re-authenticate on downstream write, checking exact same verified owner.
    // The existing service uses its own scope/authorization and transactional CAS.
    const service = createVaultService({vault,store,verifyOwner:async checkedToken => {
      if (checkedToken !== token) return null;
      const actor = await verifyOwner(checkedToken);
      return actor?.uid === context.ownerUid ? actor : null;
    }});
    return await service.putSecret({token,target,expectedRevision:context.expectedRevision,value:plain});
   } catch (error) {
    // A valid authenticated, claimed request may communicate CAS conflict. All
    // parsing, crypto, auth and nonce errors are indistinguishable to the caller.
    if (postClaim && error instanceof VaultConflict) throw new VaultConflict();
    rejectPayload();
   } finally { rawKey?.fill(0); plain?.fill(0); }
  }

  return Object.freeze({getPublicDescriptor,putEncryptedSecret});
 } catch { rejectPayload(); }
}
