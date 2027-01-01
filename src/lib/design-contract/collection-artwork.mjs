export const COLLECTION_ARTWORK_IDS=Object.freeze(['atom','orbis','graviton','lumen','forge','univault','pulse']);
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v))&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const dim=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
export const COLLECTION_SYSTEM_ARTWORK_IDS=Object.freeze(['loginHero','emptyHero','workspaceHero','workspaceProjects','workspaceContent','workspaceResume','workspaceAppearance','workspaceInquiries','contentHero','contentAbout','contentExpertise','contentSkills','contentProjects','profileIdentity','profileDomain','profilePremium']);
function validateAsset(asset,prefix){
 if(!exact(asset,['path','sha256','width','height','bytes'])||typeof asset.sha256!=='string'||!/^[a-f0-9]{64}$/.test(asset.sha256)||asset.path!==`/studio-artwork/${prefix}-${asset.sha256.slice(0,16)}.webp`||!dim(asset.width,128,960)||!dim(asset.height,128,960)||!dim(asset.bytes,32,180000))throw Error('Invalid approved artwork');return Object.freeze({...asset});
}
export function validateCollectionArtwork(value){
 if((!exact(value,['schemaVersion','revision','products'])&&!exact(value,['schemaVersion','revision','products','system']))||value.schemaVersion!==1||!Number.isSafeInteger(value.revision)||value.revision<1)throw Error('Invalid artwork catalog');
 const products=value.products;if(!products||Object.getPrototypeOf(products)!==Object.prototype||Object.keys(products).length>COLLECTION_ARTWORK_IDS.length)throw Error('Invalid approved cover map');
 const entries=Object.entries(products).map(([id,asset])=>{if(!COLLECTION_ARTWORK_IDS.includes(id))throw Error('Unknown product');return [id,validateAsset(asset,id)]});
 let system;if(Object.hasOwn(value,'system')){const source=value.system;if(!source||Object.getPrototypeOf(source)!==Object.prototype||Object.keys(source).length>COLLECTION_SYSTEM_ARTWORK_IDS.length)throw Error('Invalid universal artwork map');system=Object.freeze(Object.fromEntries(Object.entries(source).map(([id,asset])=>{if(!COLLECTION_SYSTEM_ARTWORK_IDS.includes(id))throw Error('Unknown universal asset');return [id,validateAsset(asset,'system-atom-'+id.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()))]})))}
 return Object.freeze({schemaVersion:1,revision:value.revision,products:Object.freeze(Object.fromEntries(entries)),...(system?{system}:{})});
}
export function collectionArtworkResponse(value,{enabled=false}={}){const reject=()=>Response.json({error:'Approved collection artwork unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});if(!enabled)return reject();try{const catalog=validateCollectionArtwork(value);if(JSON.stringify(catalog).length>8192)return reject();return Response.json(catalog,{headers:{'Cache-Control':'public, max-age=60','ETag':`"collection-artwork-v${catalog.revision}"`}})}catch{return reject()}}
