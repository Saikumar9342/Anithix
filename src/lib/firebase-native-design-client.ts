'use client';
import type {User} from 'firebase/auth';
import {loadBrandSdk,verifyBrandOwner} from './firebase-brand-client';
import {NATIVE_DESIGN_CLOUD_ENABLED,nativeSdkSnapshot,sameNativeProducts} from './native-design-cloud-contract';
import {validateNativeProducts,type NativeDesignProducts} from './design-contract/native-consumer.mjs';
async function verifyNativeOwner(user:User){
 if(!NATIVE_DESIGN_CLOUD_ENABLED)throw Error('Native publication is not activated');
 const uid=await verifyBrandOwner(user);
 const token=await user.getIdTokenResult(true);
 if(token.signInSecondFactor!=='phone'&&token.signInSecondFactor!=='totp')throw Error('Verified multifactor session required');
 return uid;
}
export async function readNativeOwner(user:User){
 const uid=await verifyNativeOwner(user),{db,fs}=await loadBrandSdk();
 const [live,draft,versions]=await Promise.all([fs.getDocFromServer(fs.doc(db,'nativeDesignPublished','current')),fs.getDocFromServer(fs.doc(db,'nativeDesignDrafts',uid)),fs.getDocsFromServer(fs.query(fs.collection(db,'nativeDesignVersions'),fs.orderBy('revision','desc'),fs.limit(12)))]);
 let saved:null|{baseRevision:number;products:NativeDesignProducts}=null;
 if(draft.exists()){const d=draft.data();if(d.schemaVersion!==1||!Number.isSafeInteger(d.baseRevision)||d.baseRevision<0)throw Error('Invalid saved native draft');saved={baseRevision:d.baseRevision,products:validateNativeProducts(d.products)}}
 return {published:live.exists()?nativeSdkSnapshot(live.data()):null,draft:saved,versions:versions.docs.map(d=>nativeSdkSnapshot(d.data()))};
}
export async function saveNativeDraft(user:User,base:number,products:NativeDesignProducts){
 if(!Number.isSafeInteger(base)||base<0)throw Error('Invalid draft revision');
 const p=validateNativeProducts(products),uid=await verifyNativeOwner(user),{db,fs}=await loadBrandSdk();
 await fs.setDoc(fs.doc(db,'nativeDesignDrafts',uid),{schemaVersion:1,baseRevision:base,products:p,updatedAt:fs.serverTimestamp()});
}
export async function publishNativeDesign(user:User,base:number,products:NativeDesignProducts){
 const p=validateNativeProducts(products),uid=await verifyNativeOwner(user),{db,fs}=await loadBrandSdk(),current=fs.doc(db,'nativeDesignPublished','current'),draft=fs.doc(db,'nativeDesignDrafts',uid),version=fs.doc(fs.collection(db,'nativeDesignVersions'));
 await fs.runTransaction(db,async tx=>{
  const [c,d]=await Promise.all([tx.get(current),tx.get(draft)]);
  if((c.exists()?nativeSdkSnapshot(c.data()).revision:0)!==base||!d.exists()||d.data().baseRevision!==base||!sameNativeProducts(d.data().products,p))throw Error('Save reviewed draft; check current revision');
  const snapshot={schemaVersion:1,revision:base+1,publishedAt:fs.serverTimestamp(),products:p,versionId:version.id};
  tx.set(version,snapshot);tx.set(current,snapshot);
 });
 const result=await fs.getDocFromServer(current);if(!result.exists())throw Error('Native publication not verified');
 const snapshot=nativeSdkSnapshot(result.data());
 if(snapshot.revision!==base+1||!sameNativeProducts(snapshot.products,p))throw Error('Native publication not verified');
 return snapshot;
}
