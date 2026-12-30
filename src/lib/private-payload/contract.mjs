/**
 * Browser/server shared, data-only private request envelope contract.
 * Scope: one prospective owner-authenticated vault put-secret operation.
 * Does not implement an HTTP endpoint or replace HTTPS.
 */
export const PAYLOAD_VERSION = 1;
export const PAYLOAD_SUITE = "RSA-OAEP-256+A256GCM";
export const PAYLOAD_MAX_BYTES = 16 * 1024;
export const PAYLOAD_MAX_JSON_BYTES = 24 * 1024;
export const PAYLOAD_TTL_MS = 120_000;
export const PAYLOAD_FUTURE_SKEW_MS = 5_000;
export const RSA_MODULUS_BITS = 3072;
export const RSA_WRAPPED_BYTES = RSA_MODULUS_BITS / 8;
export const PAYLOAD_ROUTE = "/api/private/vault/put-secret";
export const PAYLOAD_PROJECTS = Object.freeze(["atom","orbis","graviton","lumen","forge","univault","pulse"]);
export const PAYLOAD_ENVIRONMENTS = Object.freeze(["development","staging","production"]);

const B64 = /^[A-Za-z0-9_-]+$/;
const UID = /^[A-Za-z0-9_-]{1,128}$/;
const NAME = /^[A-Z][A-Z0-9_]{0,63}$/;
const TARGET_FIELDS = ["projectId", "environment", "secretName"];
const CONTEXT_FIELDS = ["ownerUid", ...TARGET_FIELDS, "expectedRevision"];
const DESCRIPTOR_FIELDS = ["schemaVersion", "suite", "keyId", "spki"];
const ENVELOPE_FIELDS = ["schemaVersion", "suite", "keyId", "requestId", "issuedAt", "iv", "wrappedKey", "ciphertext"];

export class PrivatePayloadError extends Error {
 constructor() {
  super("Private request unavailable");
  this.name = "PrivatePayloadError";
  this.code = "PRIVATE_PAYLOAD_REJECTED";
 }
}
export const rejectPayload = () => { throw new PrivatePayloadError(); };

// Permit only a plain record with these exact enumerable own data fields.
export function exactRecord(value, keys) {
 if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
 const prototype = Object.getPrototypeOf(value);
 if (prototype !== Object.prototype && prototype !== null) return false;
 const own = Reflect.ownKeys(value);
 if (own.length !== keys.length || !keys.every(key => Object.hasOwn(value, key))) return false;
 return keys.every(key => {
  const field = Object.getOwnPropertyDescriptor(value, key);
  return field?.enumerable === true && Object.hasOwn(field, "value");
 });
}

export function canonicalBase64url(bytes) {
 if (!(bytes instanceof Uint8Array)) rejectPayload();
 // Avoid spreading an unbounded input over the call stack.
 let binary = "";
 for (let i = 0; i < bytes.length; i += 2048) {
  binary += String.fromCharCode(...bytes.subarray(i, i + 2048));
 }
 return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function decodeBase64url(value, min, max) {
 try {
  if (typeof value !== "string" || value.length > Math.ceil(max * 4 / 3) ||
      value.length % 4 === 1 || !B64.test(value)) rejectPayload();
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  const binary = atob(padded);
  if (binary.length < min || binary.length > max) rejectPayload();
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  if (canonicalBase64url(bytes) !== value) rejectPayload();
  return bytes;
 } catch { rejectPayload(); }
}

export function validateTarget(value) {
 try {
  if (!exactRecord(value, TARGET_FIELDS) || !PAYLOAD_PROJECTS.includes(value.projectId) ||
      !PAYLOAD_ENVIRONMENTS.includes(value.environment) ||
      typeof value.secretName !== "string" || !NAME.test(value.secretName)) rejectPayload();
  return Object.freeze({projectId: value.projectId, environment: value.environment, secretName: value.secretName});
 } catch { rejectPayload(); }
}
export function validatePayloadContext(value) {
 try {
  if (!exactRecord(value, CONTEXT_FIELDS) || typeof value.ownerUid !== "string" || !UID.test(value.ownerUid) ||
      !Number.isSafeInteger(value.expectedRevision) || value.expectedRevision < 0 ||
      value.expectedRevision >= Number.MAX_SAFE_INTEGER) rejectPayload();
  const target = validateTarget({projectId:value.projectId,environment:value.environment,secretName:value.secretName});
  return Object.freeze({ownerUid:value.ownerUid,...target,expectedRevision:value.expectedRevision});
 } catch { rejectPayload(); }
}

export function validatePublicDescriptor(value) {
 try {
  if (!exactRecord(value, DESCRIPTOR_FIELDS) || value.schemaVersion !== PAYLOAD_VERSION || value.suite !== PAYLOAD_SUITE) rejectPayload();
  decodeBase64url(value.keyId, 32, 32);
  // Expected DER SPKI length for RSA-3072, not an arbitrary unbounded key blob.
  decodeBase64url(value.spki, 400, 600);
  return Object.freeze({schemaVersion:PAYLOAD_VERSION,suite:PAYLOAD_SUITE,keyId:value.keyId,spki:value.spki});
 } catch { rejectPayload(); }
}

export function validateEnvelopeMeta(value) {
 try {
  if (!exactRecord(value, ENVELOPE_FIELDS) || value.schemaVersion !== PAYLOAD_VERSION || value.suite !== PAYLOAD_SUITE ||
      !Number.isSafeInteger(value.issuedAt) || value.issuedAt < 1 ||
      value.issuedAt > Number.MAX_SAFE_INTEGER - PAYLOAD_TTL_MS) rejectPayload();
  decodeBase64url(value.keyId,32,32);
  decodeBase64url(value.requestId,16,16);
  decodeBase64url(value.iv,12,12);
  decodeBase64url(value.wrappedKey,RSA_WRAPPED_BYTES,RSA_WRAPPED_BYTES);
  // WebCrypto includes the 16-byte authentication tag at the end.
  decodeBase64url(value.ciphertext,17,PAYLOAD_MAX_BYTES+16);
  return Object.freeze({schemaVersion:PAYLOAD_VERSION,suite:PAYLOAD_SUITE,keyId:value.keyId,
     requestId:value.requestId,issuedAt:value.issuedAt,iv:value.iv,wrappedKey:value.wrappedKey,ciphertext:value.ciphertext});
 } catch { rejectPayload(); }
}

export function serializeEnvelope(value) {
 const encoded = JSON.stringify(validateEnvelopeMeta(value));
 if (encoded.length > PAYLOAD_MAX_JSON_BYTES) rejectPayload();
 return encoded; // All allowed values are ASCII.
}
export function parseCanonicalEnvelope(raw) {
 try {
  if (typeof raw !== "string" || raw.length < 1 || raw.length > PAYLOAD_MAX_JSON_BYTES ||
      !/^[\x20-\x7e]+$/.test(raw)) rejectPayload();
  const envelope = validateEnvelopeMeta(JSON.parse(raw));
  // One canonical wire representation; rejects duplicate keys, whitespace/reordering,
  // alternate JSON escapes and noncanonical number encodings instead of silently normalizing.
  if (JSON.stringify(envelope) !== raw) rejectPayload();
  return envelope;
 } catch { rejectPayload(); }
}

export function assertFresh(issuedAt, now) {
 if (!Number.isSafeInteger(now) || now < 1 || !Number.isSafeInteger(issuedAt) || issuedAt < 1 ||
    issuedAt > Number.MAX_SAFE_INTEGER - PAYLOAD_TTL_MS ||
    issuedAt - now > PAYLOAD_FUTURE_SKEW_MS || now >= issuedAt + PAYLOAD_TTL_MS) rejectPayload();
 return issuedAt + PAYLOAD_TTL_MS;
}

export function payloadAAD(context, envelope) {
 const scope = validatePayloadContext(context);
 // Fixed POST + route operation domain, immutable identity/target/CAS revision and envelope
 // freshness/nonce/key metadata are authenticated by both OAEP label and AES-GCM AAD.
 return new TextEncoder().encode(JSON.stringify([
   "anithix.studio.private-vault-request", PAYLOAD_VERSION, PAYLOAD_SUITE,
   "POST", PAYLOAD_ROUTE, envelope.keyId, envelope.requestId, envelope.issuedAt,
   scope.ownerUid, scope.projectId, scope.environment, scope.secretName, scope.expectedRevision,
 ]));
}

export function validateRSAKey(key, type, use) {
 try {
  const alg = key?.algorithm, exponent = alg?.publicExponent;
  if (key?.type !== type || alg?.name !== "RSA-OAEP" || alg?.hash?.name !== "SHA-256" ||
      alg?.modulusLength !== RSA_MODULUS_BITS || !(exponent instanceof Uint8Array) ||
      exponent.length !== 3 || exponent[0] !== 1 || exponent[1] !== 0 || exponent[2] !== 1 ||
      !Array.isArray(key.usages) || key.usages.length !== 1 || key.usages[0] !== use ||
      (type === "private" && key.extractable !== false)) rejectPayload();
  return key;
 } catch { rejectPayload(); }
}
