import type {Firestore} from 'firebase/firestore';
import {nativeSdkSnapshot,sameNativeProducts} from './native-design-cloud-contract';
import {validateNativeProducts,type NativeDesignProducts} from './design-contract/native-consumer.mjs';
type FirestoreSdk=typeof import('firebase/firestore');

/** Persistence operations for an authenticated Firestore client. The caller
 * must verify owner identity; the Firestore rules independently enforce owner
 * and MFA on every read/write, so this is not an authorization bypass. */
export function createNativeDesignStore({db,fs,uid}:{db:Firestore;fs:FirestoreSdk;uid:string}){
 if(typeof uid!=='string'||!uid||uid.includes('/'))throw Error('Invalid owner id');
 async function read(){
  const [live,draft,versions]=await Promise.all([fs.getDocFromServer(fs.doc(db,'nativeDesignPublished','current')),fs.getDocFromServer(fs.doc(db,'nativeDesignDrafts',uid)),fs.getDocsFromServer(fs.query(fs.collection(db,'nativeDesignVersions'),fs.orderBy('revision','desc'),fs.limit(12)))]);
  let saved:null|{baseRevision:number;products:NativeDesignProducts}=null;
  if(draft.exists()){const d=draft.data();if(d.schemaVersion!==1||!Number.isSafeInteger(d.baseRevision)||d.baseRevision<0)throw Error('Invalid saved native draft');saved={baseRevision:d.baseRevision,products:validateNativeProducts(d.products)}}
  return {published:live.exists()?nativeSdkSnapshot(live.data()):null,draft:saved,versions:versions.docs.map(d=>nativeSdkSnapshot(d.data()))};
 }
 async function save(base:number,products:NativeDesignProducts){
  if(!Number.isSafeInteger(base)||base<0)throw Error('Invalid draft revision');
  const p=validateNativeProducts(products);
  await fs.setDoc(fs.doc(db,'nativeDesignDrafts',uid),{schemaVersion:1,baseRevision:base,products:p,updatedAt:fs.serverTimestamp()});
 }
 async function publish(base:number,products:NativeDesignProducts){
  const p=validateNativeProducts(products),current=fs.doc(db,'nativeDesignPublished','current'),draft=fs.doc(db,'nativeDesignDrafts',uid),version=fs.doc(fs.collection(db,'nativeDesignVersions'));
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
 return Object.freeze({read,save,publish});
}
