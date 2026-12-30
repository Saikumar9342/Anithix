/**
 * Browser-only-compatible sealing primitive. No private key or server dependency.
 * Call from an HTTPS page with an authentic, current server public descriptor.
 */
import {
 PAYLOAD_VERSION, PAYLOAD_SUITE, PAYLOAD_MAX_BYTES, assertFresh,
 validatePayloadContext, validatePublicDescriptor, decodeBase64url, exactRecord,
 canonicalBase64url, validateRSAKey, payloadAAD, serializeEnvelope, rejectPayload,
} from "./contract.mjs";

export async function sealPrivateVaultPayload(request) {
 let rawKey, plain;
 try {
  if (!exactRecord(request,["descriptor","context","value"]) &&
      !exactRecord(request,["descriptor","context","value","issuedAt"])) rejectPayload();
  const {descriptor,context,value,issuedAt=Date.now()} = request;
  // Web Crypto in secure contexts; Node's equivalent is available for synthetic tests.
  if (typeof window !== "undefined" && globalThis.isSecureContext !== true) rejectPayload();
  const crypto = globalThis.crypto;
  if (!crypto?.subtle || typeof crypto.getRandomValues !== "function") rejectPayload();
  const scope = validatePayloadContext(context), keyInfo = validatePublicDescriptor(descriptor);
  if (!(value instanceof Uint8Array) || value.byteLength < 1 || value.byteLength > PAYLOAD_MAX_BYTES) rejectPayload();
  if (!Number.isSafeInteger(issuedAt) || issuedAt < 1) rejectPayload();
  assertFresh(issuedAt, Date.now());
  plain = new Uint8Array(value);
  const spki = decodeBase64url(keyInfo.spki,400,600);
  const fingerprint = canonicalBase64url(new Uint8Array(await crypto.subtle.digest("SHA-256",spki)));
  if (fingerprint !== keyInfo.keyId) rejectPayload();
  const publicKey = validateRSAKey(await crypto.subtle.importKey("spki",spki,{name:"RSA-OAEP",hash:"SHA-256"},false,["encrypt"]),"public","encrypt");

  rawKey = crypto.getRandomValues(new Uint8Array(32)); // Independent 256-bit CEK per message.
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const requestId = canonicalBase64url(crypto.getRandomValues(new Uint8Array(16)));
  const meta = {keyId:keyInfo.keyId,requestId,issuedAt};
  const aad = payloadAAD(scope,meta);
  const cek = await crypto.subtle.importKey("raw",rawKey,{name:"AES-GCM"},false,["encrypt"]);
  const wrapped = new Uint8Array(await crypto.subtle.encrypt({name:"RSA-OAEP",label:aad},publicKey,rawKey));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad,tagLength:128},cek,plain));
  return serializeEnvelope({schemaVersion:PAYLOAD_VERSION,suite:PAYLOAD_SUITE,keyId:keyInfo.keyId,requestId,issuedAt,
    iv:canonicalBase64url(iv),wrappedKey:canonicalBase64url(wrapped),ciphertext:canonicalBase64url(ciphertext)});
 } catch { rejectPayload(); }
 finally { rawKey?.fill(0); plain?.fill(0); }
}
