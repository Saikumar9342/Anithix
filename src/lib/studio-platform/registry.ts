/** Data-only project registry. Draft creation does not connect or publish an app. */
export const CAPABILITY_FAMILIES = {
  navigation: ["sidebar","top","main","mega","rail","dock","split","compact"],
  density: ["compact","comfortable","spacious"],
  radius: ["sharp","rounded","pill"],
  motion: ["full","reduced"],
  cardStyle: ["outlined","filled","elevated","flat","accent","inset","glass","framed"],
  buttonStyle: ["solid","outline","soft","ghost","tonal","pill","raised","split-border"],
  tabStyle: ["underline","pill","segmented","bordered","solid","line-top","vertical","raised"],
  inputStyle: ["outlined","filled","underline","soft","inset","strong","pill","minimal"],
  chipStyle: ["solid","outline","soft","dot","mono","pill","square","strong"],
  typography: ["system","inter","jersey-display"],
  colorScheme: ["light","dark","system"],
  modalStyle: ["centered","sheet","fullscreen","drawer"],
  tableStyle: ["grid","striped","minimal","cards"],
  loadingStyle: ["skeleton","spinner","progress","shimmer"],
  toastStyle: ["banner","compact","stacked"],
  iconStyle: ["outline","filled","duotone"],
  spacing: ["tight","regular","wide"],
  layout: ["contained","fluid","split"],
  elevation: ["none","subtle","strong"],
  focusStyle: ["ring","outline","contrast"],
} as const;
export type Family = keyof typeof CAPABILITY_FAMILIES;
export type Platform = "web" | "mobile" | "desktop";
export type CapabilitySelection = Partial<{[K in Family]: (typeof CAPABILITY_FAMILIES)[K][number]}>;
export type CapabilityDescriptor = Partial<{[K in Family]: readonly (typeof CAPABILITY_FAMILIES)[K][number][]}>;
export interface ProjectDraft {
  schemaVersion: 2;
  id: string;
  name: string;
  platform: Platform;
  previewOrigin: string | null;
  status: "draft";
  suggested: CapabilitySelection;
}
export interface ProjectDescriptor {
  schemaVersion: 2;
  projectId: string;
  capabilities: CapabilityDescriptor;
}
export const isPlain = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
export const exact = (v: Record<string, unknown>, keys: string[]): boolean =>
  Object.keys(v).length === keys.length && keys.every(k => Object.prototype.hasOwnProperty.call(v,k));
export const validId = (v: unknown): v is string =>
  typeof v === "string" && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(v) && v.length <= 48 && !["constructor","prototype"].includes(v);
export const validNonce = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{32}$/.test(v);
export const validRequest = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0;
export function canonicalOrigin(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 253 || !/^https:\/\/[a-z0-9.-]+$/.test(v)) return null;
  try {
    const u = new URL(v);
    const labels = u.hostname.split(".");
    const tld = labels[labels.length-1];
    if (u.origin !== v || labels.length < 2 || !/^[a-z]{2,63}$/.test(tld) ||
      labels.some(l => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(l)) ||
      ["localhost","local","internal","test","invalid","example","onion","lan","home","arpa"].includes(tld) ||
      u.hostname === "localhost" || u.hostname.endsWith(".localhost")) return null;
    return u.origin;
  } catch {return null;}
}
export function validateCapabilities(value: unknown): CapabilityDescriptor | null {
  if (!isPlain(value) || Object.keys(value).length > Object.keys(CAPABILITY_FAMILIES).length) return null;
  const result: Record<string, unknown> = {};
  for (const [key, vals] of Object.entries(value)) {
    if (!Object.prototype.hasOwnProperty.call(CAPABILITY_FAMILIES,key) || !Array.isArray(vals)) return null;
    const allowed: readonly string[] = CAPABILITY_FAMILIES[key as Family];
    if (!vals.length || vals.length > allowed.length || new Set(vals).size !== vals.length || vals.some(v => typeof v !== "string" || !allowed.includes(v))) return null;
    result[key] = [...vals];
  }
  return result as CapabilityDescriptor;
}
export function validateSelection(value: unknown, capabilities: CapabilityDescriptor = CAPABILITY_FAMILIES): CapabilitySelection | null {
  if (!isPlain(value) || Object.keys(value).length > Object.keys(CAPABILITY_FAMILIES).length) return null;
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value)) {
    if (!Object.prototype.hasOwnProperty.call(CAPABILITY_FAMILIES,key) || !Object.prototype.hasOwnProperty.call(capabilities,key)) return null;
    const allowed = CAPABILITY_FAMILIES[key as Family] as readonly string[];
    const negotiated = capabilities[key as Family] as readonly string[] | undefined;
    if (typeof val !== "string" || !allowed.includes(val) || !negotiated?.includes(val)) return null;
    result[key] = val;
  }
  return result as CapabilitySelection;
}
export function validateDescriptor(value: unknown): ProjectDescriptor | null {
  if (!isPlain(value) || !exact(value,["schemaVersion","projectId","capabilities"]) || value.schemaVersion!==2 || !validId(value.projectId)) return null;
  const capabilities = validateCapabilities(value.capabilities);
  return capabilities ? {schemaVersion:2,projectId:value.projectId,capabilities} : null;
}
export function validateProjectDraft(value: unknown): ProjectDraft | null {
  if (!isPlain(value) || !exact(value,["schemaVersion","id","name","platform","previewOrigin","status","suggested"]) ||
    value.schemaVersion!==2 || value.status!=="draft" || !validId(value.id) ||
    typeof value.name!=="string" || value.name.length<1 || value.name.length>80 || value.name.trim()!==value.name ||
    /[\u0000-\u001f\u007f<>]/.test(value.name) ||
    !(value.platform==="web" || value.platform==="mobile" || value.platform==="desktop")) return null;
  const origin = canonicalOrigin(value.previewOrigin);
  if (value.platform==="web" ? !origin : value.previewOrigin!==null) return null;
  const suggested=validateSelection(value.suggested);
  return suggested ? {schemaVersion:2,id:value.id,name:value.name,platform:value.platform,previewOrigin:origin,status:"draft",suggested} : null;
}
export function createProjectDraft(input: {id:string;name:string;platform:Platform;previewOrigin?:string|null;suggested?:CapabilitySelection}): ProjectDraft {
  const project = validateProjectDraft({schemaVersion:2,id:input.id,name:input.name,platform:input.platform,previewOrigin:input.previewOrigin??null,status:"draft",suggested:input.suggested??{}});
  if (!project) throw new TypeError("Invalid project draft");
  return project;
}
export function previewUrl(project: ProjectDraft, nonce:string): string {
  const p=validateProjectDraft(project);
  if (!p || p.platform!=="web" || !p.previewOrigin || !validNonce(nonce)) throw new TypeError("Invalid preview");
  return p.previewOrigin+"/studio-preview?nonce="+nonce;
}
