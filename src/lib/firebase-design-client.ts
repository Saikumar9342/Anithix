'use client';
import type {User} from 'firebase/auth';
import {loadBrandSdk,verifyBrandOwner} from './firebase-brand-client';
import {DESIGN_PRODUCT_IDS,WEBSITE_DESIGN_ID} from './design-contract/website-profile.mjs';
import {DESIGN_CLOUD_ENABLED,completeDesignProducts,designSdkSnapshot,sameDesignProducts,type CompleteDesignProducts} from './design-cloud-contract';
function enabled(){if(!DESIGN_CLOUD_ENABLED)throw Error('Design cloud publication is not activated');}
export async function readDesignOwner(user:User){
 enabled();const uid=await verifyBrandOwner(user),{db,fs}=await loadBrandSdk();
 const [live,draft]=await Promise.all([fs.getDocFromServer(fs.doc(db,'designPublished','current')),fs.getDocFromServer(fs.doc(db,'designDrafts',uid))]);
 const published=live.exists()?designSdkSnapshot(live.data()):null;
 if(!draft.exists())return {published,draft:null};
 const d=draft.data();if(d.schemaVersion!==1||!Number.isSafeInteger(d.baseRevision)||d.baseRevision<0)throw Error('Invalid design draft');
 // Legacy seven-product drafts cannot be published as website-enabled drafts; review anew.
 if(!Object.hasOwn(d.products??{},WEBSITE_DESIGN_ID))return {published,draft:null};
 return {published,draft:{baseRevision:d.baseRevision,products:completeDesignProducts(d.products)}};
}
export async function saveDesignDraft(user:User,base:number,products:CompleteDesignProducts){
 enabled();if(!Number.isSafeInteger(base)||base<0)throw Error('Invalid revision');const p=completeDesignProducts(products),uid=await verifyBrandOwner(user),{db,fs}=await loadBrandSdk();
 await Promise.all(DESIGN_PRODUCT_IDS.map(id=>fs.setDoc(fs.doc(db,'designDraftStage',uid,'products',id),{baseRevision:base,product:p[id]})));
 await fs.setDoc(fs.doc(db,'designDrafts',uid),{schemaVersion:1,baseRevision:base,products:p,updatedAt:fs.serverTimestamp()});
}
export async function publishDesign(user:User,base:number,products:CompleteDesignProducts){
 enabled();const p=completeDesignProducts(products),uid=await verifyBrandOwner(user),{db,fs}=await loadBrandSdk(),current=fs.doc(db,'designPublished','current'),draft=fs.doc(db,'designDrafts',uid),version=fs.doc(fs.collection(db,'designVersions'));
 await fs.runTransaction(db,async tx=>{
  const [c,d]=await Promise.all([tx.get(current),tx.get(draft)]);
  if((c.exists()?designSdkSnapshot(c.data()).revision:0)!==base||!d.exists()||d.data().baseRevision!==base||!sameDesignProducts(d.data().products,p))throw Error('Save reviewed draft; check current revision');
  const snapshot={schemaVersion:1,revision:base+1,publishedAt:fs.serverTimestamp(),products:p,versionId:version.id};
  tx.set(version,snapshot);tx.set(current,snapshot);
 });
 const result=await fs.getDocFromServer(current);if(!result.exists())throw Error('Publication not verified');
 const snapshot=designSdkSnapshot(result.data());if(snapshot.revision!==base+1||!sameDesignProducts(snapshot.products,p))throw Error('Publication not verified');
 return snapshot;
}
