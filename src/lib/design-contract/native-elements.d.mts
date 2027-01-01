export type NativeElementGroupId='workspace'|'story'|'work'|'profile'|'metrics';
export type NativeElementGroup=Readonly<{order:readonly string[];weights:readonly number[];heights:readonly number[]}>;
export type NativeElementLayout=Readonly<Record<NativeElementGroupId,NativeElementGroup>>;
export const ELEMENT_WEIGHTS:readonly number[];
export const ELEMENT_HEIGHTS:readonly number[];
export const NATIVE_ELEMENT_DEFAULTS:NativeElementLayout;
export function validateNativeElementLayout(value:unknown):NativeElementLayout;
export function nativeElementGroup(product:{elementLayout?:NativeElementLayout},id:NativeElementGroupId):NativeElementGroup;
