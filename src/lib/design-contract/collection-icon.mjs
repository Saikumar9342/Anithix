import {validateIconPng} from '../brand-contract/brand-consumer.mjs';
/** Strict compact, square project icon. This is format validation, not semantic approval. */
export function validateCollectionIconPng(value){
 const png=validateIconPng(value),binary=atob(png.slice('data:image/png;base64,'.length));
 const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0)),view=new DataView(bytes.buffer);
 if(view.getUint32(16)!==128||view.getUint32(20)!==128)throw Error('Project icon must be a canonical square 128 x 128 PNG');
 return png;
}
/** No uploaded arbitrary file may become active merely by passing format checks. */
export function stageCollectionIcon(value){
 return Object.freeze({iconPng:validateCollectionIconPng(value),reviewStatus:'pending-semantic-review',publishable:false});
}
