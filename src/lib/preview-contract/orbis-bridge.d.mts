import type {UiProduct} from '../ui-contract/ui-consumer.mjs';
export const ORBIS_ORIGIN:'https://orbis.anithix.com';
export const STUDIO_ORIGIN:'https://studio.anithix.com';
export const BRIDGE_VERSION:1;
export type PreviewMode='draft'|'published';
export type PreviewMessage={type:'ANITHIX_UI_PREVIEW_CONFIG';schemaVersion:1;nonce:string;productId:'orbis';requestId:number;mode:PreviewMode;config:UiProduct|null};
export function previewUrl(nonce:string):string;
export function buildPreviewConfig(nonce:string,requestId:number,mode:PreviewMode,settings:unknown):PreviewMessage;
export function readPreviewEvent(event:Pick<MessageEvent,'origin'|'source'|'data'>,frameWindow:Window|null,nonce:string,pendingRequest:number|null):'ready'|'applied'|'disconnected'|null;

export const EXTENDED_POSITIONS_CAPABILITY:'ANITHIX_UI_PREVIEW_EXTENDED_POSITIONS';
export function readExtendedPositionsCapability(event:Pick<MessageEvent,'origin'|'source'|'data'>,frameWindow:Window|null,nonce:string):boolean;
export const ELEMENT_OVERRIDES_CAPABILITY:'ANITHIX_UI_PREVIEW_ELEMENT_OVERRIDES';
export function readElementOverridesCapability(event:Pick<MessageEvent,'origin'|'source'|'data'>,frameWindow:Window|null,nonce:string):boolean;
