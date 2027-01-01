import {validateProduct,type BrandSnapshot} from './brand-consumer.mjs';
import approved from './approved-atom-identity.json';
import {PUBLIC_IDS,validatePublicProducts,type PublicProducts} from '../brand-cloud-contract';
export const APPROVED_ATOM_IDENTITY=validateProduct(approved);
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
function current(published:BrandSnapshot|null,base:number){
 if(!published||published.revision!==base)throw Error('Reload current identity revision before Atom-only review.');
 return validatePublicProducts(published.products);
}
export function sameOtherIdentity(a:PublicProducts,b:PublicProducts){return PUBLIC_IDS.filter(id=>id!=='atom').every(id=>same(a[id],b[id]));}
export function prepareApprovedAtomIdentity(published:BrandSnapshot|null,base:number,local:PublicProducts,stored?:{baseRevision:number;products:PublicProducts}|null){
 const live=current(published,base);
 if(!sameOtherIdentity(live,validatePublicProducts(local))||(stored&&!sameOtherIdentity(live,validatePublicProducts(stored.products))))throw Error('Other product edits exist. Keep them separate; no Atom preset was applied.');
 return validatePublicProducts({...live,atom:APPROVED_ATOM_IDENTITY});
}
export function assertApprovedAtomOnly(published:BrandSnapshot|null,base:number,products:PublicProducts){
 const live=current(published,base),checked=validatePublicProducts(products);
 if(!sameOtherIdentity(live,checked)||!same(checked.atom,APPROVED_ATOM_IDENTITY))throw Error('Atom-only approval no longer matches the reviewed identity.');
 return checked;
}
export function isApprovedAtomOnly(published:BrandSnapshot|null,base:number,products:PublicProducts){
 try{assertApprovedAtomOnly(published,base,products);return true}catch{return false}
}
