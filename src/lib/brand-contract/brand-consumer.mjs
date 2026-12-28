// Shared Anithix brand config consumer, isolated proof of concept.
// This module contains no Firebase credentials, authentication, dynamic CSS, or JS evaluation.
export const SCHEMA_VERSION = 1;
export const HEADING_FONTS = Object.freeze(['jersey-15', 'system']);
export const ICON_KEYS = Object.freeze(['atom', 'orbit', 'gravity', 'layers', 'vault', 'gamepad', 'book', 'file', 'spark', 'glance']);
export const MOTION_VALUES = Object.freeze(['standard', 'reduced']);
export const MAX_SNAPSHOT_CHARS = 200_000;
export const MAX_ICON_CHARS = 24_576;
export const REFRESH_MS = 15 * 60 * 1000;
export const MAX_CACHE_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const SNAPSHOT_KEYS = ['schemaVersion', 'revision', 'publishedAt', 'products'];
const PRODUCT_KEYS = ['displayName', 'description', 'iconKey', 'primaryColor', 'accentColor', 'headingFont', 'motion'];
const COLOR = /^#[0-9a-f]{6}$/i;
const ID = /^[a-z][a-z0-9-]{0,47}$/;
const UNSAFE_TEXT = /[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/;
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(v));
function exactKeys(value, keys) {
  return isObj(value) && Object.keys(value).length === keys.length &&
    keys.every(k => Object.hasOwn(value, k));
}
function textValue(value, max) {
  if (typeof value !== 'string') throw new Error('invalid text');
  const normalized = value.normalize('NFC').trim();
  if (!normalized || Array.from(normalized).length > max || UNSAFE_TEXT.test(normalized))
    throw new Error('invalid text');
  return normalized;
}
function color(value) {
  if (typeof value !== 'string' || !COLOR.test(value)) throw new Error('invalid color');
  return value.toUpperCase();
}
function enumValue(value, allowed) {
  if (!allowed.includes(value)) throw new Error('invalid enum');
  return value;
}
// Strict presentation-only PNG. No remote image URLs, SVG, animation, or metadata payloads.
function crc32(bytes, start, end) {
  let crc = 0xFFFFFFFF;
  for (let i = start; i < end; i++) {
    crc ^= bytes[i];
    for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xEDB88320 : 0);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
export function validateIconPng(value) {
  const prefix = 'data:image/png;base64,';
  if (typeof value !== 'string' || value.length > MAX_ICON_CHARS || !value.startsWith(prefix)) throw new Error('invalid icon');
  const encoded = value.slice(prefix.length);
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) throw new Error('invalid icon encoding');
  const binary = atob(encoded);
  if (btoa(binary) !== encoded) throw new Error('invalid icon encoding');
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  if (bytes.length < 57 || ![137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b)) throw new Error('invalid PNG signature');
  let pos = 8, ihdr = false, idat = false, iend = false, metadata = new Set(), idatBytes = 0;
  const allowed = new Map([['sRGB',1], ['gAMA',4], ['cHRM',32], ['pHYs',9]]);
  while (pos < bytes.length) {
    if (pos+12 > bytes.length) throw new Error('invalid PNG chunk');
    const len = view.getUint32(pos), type = String.fromCharCode(...bytes.slice(pos+4,pos+8)), end = pos+8+len;
    if (end+4 > bytes.length || crc32(bytes,pos+4,end) !== view.getUint32(end)) throw new Error('invalid PNG chunk');
    if (!ihdr) {
      if (type !== 'IHDR' || len !== 13 || pos !== 8) throw new Error('invalid PNG header');
      const width=view.getUint32(pos+8), height=view.getUint32(pos+12);
      if (!width || !height || width>128 || height>128 || bytes[pos+16]!==8 || ![2,6].includes(bytes[pos+17]) || bytes[pos+18]!==0 || bytes[pos+19]!==0 || bytes[pos+20]!==0) throw new Error('invalid PNG dimensions/format');
      ihdr=true;
    } else if (type === 'IDAT') {
      idat=true; idatBytes += len;
    } else if (type === 'IEND') {
      if (len !== 0 || !idat || !idatBytes || end+4 !== bytes.length) throw new Error('invalid PNG end');
      iend=true;
    } else if (!idat && allowed.get(type)===len && !metadata.has(type)) {
      metadata.add(type);
    } else throw new Error('unsupported PNG chunk');
    pos=end+4;
  }
  if (!iend) throw new Error('incomplete PNG');
  return value;
}
export function validateProduct(value) {
  if (!exactKeys(value, PRODUCT_KEYS) && !exactKeys(value, [...PRODUCT_KEYS, 'iconPng'])) throw new Error('invalid product fields');
  return Object.freeze({
    displayName: textValue(value.displayName, 32),
    description: textValue(value.description, 240),
    iconKey: enumValue(value.iconKey, ICON_KEYS),
    primaryColor: color(value.primaryColor),
    accentColor: color(value.accentColor),
    headingFont: enumValue(value.headingFont, HEADING_FONTS),
    motion: enumValue(value.motion, MOTION_VALUES),
    ...(Object.hasOwn(value, 'iconPng') ? {iconPng: validateIconPng(value.iconPng)} : {})
  });
}
export function validateSnapshot(value, { now = Date.now() } = {}) {
  if (!exactKeys(value, SNAPSHOT_KEYS) || value.schemaVersion !== SCHEMA_VERSION ||
      !Number.isSafeInteger(value.revision) || value.revision < 1 ||
      typeof value.publishedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value.publishedAt) ||
      !isObj(value.products)) throw new Error('invalid snapshot');
  const date = Date.parse(value.publishedAt);
  if (!Number.isFinite(date) || date > now + 5 * 60 * 1000) throw new Error('invalid publish time');
  const entries = Object.entries(value.products);
  if (!entries.length || entries.length > 64) throw new Error('invalid product catalog');
  const products = Object.create(null);
  for (const [id, product] of entries) {
    if (!ID.test(id)) throw new Error('invalid product id');
    products[id] = validateProduct(product);
  }
  return Object.freeze({ schemaVersion: SCHEMA_VERSION, revision: value.revision,
    publishedAt: value.publishedAt, products: Object.freeze(products) });
}
export function luminance(hex) {
  const rgb = color(hex).slice(1).match(/../g).map(x => parseInt(x, 16) / 255);
  return rgb.map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
}
export function contrastRatio(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x,y) + 0.05) / (Math.min(x,y) + 0.05);
}
export function accessibleOnColor(colorHex) {
  const black = contrastRatio(colorHex, '#000000');
  const white = contrastRatio(colorHex, '#FFFFFF');
  return black >= white ? '#000000' : '#FFFFFF';
}
export function brandTokens(product) {
  const p = validateProduct(product);
  return Object.freeze({
    '--brand-primary': p.primaryColor,
    '--brand-on-primary': accessibleOnColor(p.primaryColor),
    '--brand-accent': p.accentColor,
    '--brand-on-accent': accessibleOnColor(p.accentColor),
    '--brand-heading-font': p.headingFont === 'jersey-15' ? '"Jersey 15", system-ui, sans-serif' : 'system-ui, sans-serif'
  });
}
// Apply to the app shell/brand subtree, never globally to content editors or exported documents.
export function applyBrand(root, product, { reducedMotion = false } = {}) {
  const p = validateProduct(product);
  for (const [token, value] of Object.entries(brandTokens(p))) root.style.setProperty(token, value);
  root.dataset.brandMotion = reducedMotion || p.motion === 'reduced' ? 'reduced' : 'standard';
  root.dataset.brandIcon = p.iconKey;
  return p; // Set names through textContent/React text separately, not innerHTML.
}
function safeStorageRead(storage, key) {
  try { return storage?.getItem(key) ?? null; } catch { return null; }
}
function safeStorageWrite(storage, key, v) {
  try { storage?.setItem(key, v); } catch { /* private browsing quota or disabled storage */ }
}
function cacheEntry(raw, productId, now) {
  if (!raw || raw.length > MAX_SNAPSHOT_CHARS + 1024) return null;
  try {
    const e = JSON.parse(raw);
    if (!exactKeys(e, ['savedAt', 'snapshot']) || !Number.isSafeInteger(e.savedAt) ||
        e.savedAt > now + 60_000 || now - e.savedAt > MAX_CACHE_AGE_MS) return null;
    const snapshot = validateSnapshot(e.snapshot, { now });
    if (!Object.hasOwn(snapshot.products, productId)) return null;
    return { savedAt: e.savedAt, snapshot };
  } catch { return null; }
}
// Use only the app's compile-time trusted same-origin endpoint; a server proxy can serve
// public published settings from Firebase or another datastore.
// Production URL is not taken from admin fields. No cookies/session tokens needed.
export function createBrandConsumer({ productId, fallback, storage = undefined,
  fetcher = globalThis.fetch, now = () => Date.now(),
  endpoint = '/api/brand/v1' }) {
  if (!ID.test(productId) || typeof endpoint !== 'string' ||
      !/^\/[a-zA-Z0-9\/_-]{1,100}$/.test(endpoint) || endpoint.startsWith('//')) throw new Error('invalid consumer configuration');
  const defaults = validateProduct(fallback);
  const key = `anithix-brand/v1/${productId}/${endpoint}`;
  const fromCache = () => cacheEntry(safeStorageRead(storage,key),productId,now());
  let inflight;
  function initial() {
    const cached = fromCache();
    if (cached) return { product: cached.snapshot.products[productId], revision: cached.snapshot.revision,
      source: 'cache', stale: now() - cached.savedAt > REFRESH_MS };
    return { product: defaults, revision: 0, source: 'fallback', stale: true };
  }
  async function refresh({ force = false } = {}) {
    const current = initial();
    if (!force && current.source === 'cache' && !current.stale) return current;
    if (inflight) return inflight;
    inflight = (async () => {
      const abort = new AbortController();
      const timeout = setTimeout(() => abort.abort(), 4000);
      try {
        const response = await fetcher(endpoint, { method:'GET', credentials:'omit', redirect:'error',
          signal:abort.signal, headers:{ Accept:'application/json' }, cache:'no-cache' });
        if (!response.ok || !response.headers.get('content-type')?.toLowerCase().includes('application/json'))
          throw new Error('brand fetch failed');
        const raw = await response.text();
        if (raw.length > MAX_SNAPSHOT_CHARS) throw new Error('brand snapshot too large');
        const snapshot = validateSnapshot(JSON.parse(raw), { now:now() });
        // Revisions only move forward; rollback must publish a new incremented revision.
        if (snapshot.revision < current.revision ||
            !Object.hasOwn(snapshot.products, productId)) throw new Error('invalid/stale revision');
        safeStorageWrite(storage, key, JSON.stringify({ savedAt: now(),snapshot }));
        return { product:snapshot.products[productId], revision:snapshot.revision, source:'network', stale:false };
      } catch {
        return initial();
      } finally { clearTimeout(timeout); }
    })();
    try { return await inflight; } finally { inflight = undefined; }
  }
  return { initial, refresh };
}
