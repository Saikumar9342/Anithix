import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import * as fs from 'firebase/firestore';
import {NATIVE_DEFAULT_PRODUCTS} from '../src/lib/design-contract/native-consumer.mjs';
import {NATIVE_ELEMENT_DEFAULTS} from '../src/lib/design-contract/native-elements.mjs';
import {NATIVE_CONTROL_DEFAULTS} from '../src/lib/design-contract/native-controls.mjs';
import {createNativeDesignStore} from '../src/lib/native-design-store.ts';
import assert from 'node:assert/strict';
test('split native stages permit only matching, validated MFA-owner draft and atomic publication',async()=>{
 const env=await initializeTestEnvironment({projectId:'demo-anithix-layout',firestore:{host:'127.0.0.1',port:18785,rules:readFileSync(new URL('./firestore.rules',import.meta.url),'utf8')}});
 const {doc,setDoc,getDoc,serverTimestamp,writeBatch}=fs;
 try{
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(c=>setDoc(doc(c.firestore(),'brandOwners/owner'),{uid:'owner',enabled:true}));
  const claims={email_verified:true,firebase:{sign_in_provider:'google.com',sign_in_second_factor:'totp'}};
  const owner=env.authenticatedContext('owner',claims).firestore(),other=env.authenticatedContext('other',claims).firestore(),anon=env.unauthenticatedContext().firestore(),noMfa=env.authenticatedContext('owner',{...claims,firebase:{sign_in_provider:'google.com'}}).firestore();
  const controlLayout=structuredClone(NATIVE_CONTROL_DEFAULTS),elementLayout=structuredClone(NATIVE_ELEMENT_DEFAULTS);
  controlLayout.orders.projectMosaicSlots.reverse();controlLayout.orders.projectDetailBlocks.reverse();controlLayout.orders.editorHero.reverse();controlLayout.orders.navigation.reverse();elementLayout.workspace.order.reverse();
  const products={atom:{...NATIVE_DEFAULT_PRODUCTS.atom,elementLayout,controlLayout}};
  const store=createNativeDesignStore({db:owner,fs,uid:'owner'});
  const stage=(db,pr,{skip=null,stageBase=0}={})=>{const {geometry,elementLayout,controlLayout,...policy}=pr.atom;const b=writeBatch(db);
    b.set(doc(db,'nativeDesignGeometryStage/owner'),{baseRevision:0,geometry});
    b.set(doc(db,'nativeDesignPolicyStage/owner'),{baseRevision:0,policy});
    if(elementLayout&&skip!=='element')b.set(doc(db,'nativeDesignElementStage/owner'),{baseRevision:stageBase,layout:elementLayout});
    if(controlLayout){
     const ids=new Set(["navigation","login","projectToolbar","skillToolbar","languageToolbar","projectIdentity","projectDetails","profileSafety","profileLegal"]),orders=Object.fromEntries(Object.entries(controlLayout.orders).filter(([id])=>ids.has(id))),nestedOrders=Object.fromEntries(Object.entries(controlLayout.orders).filter(([id])=>!ids.has(id)&&!id.startsWith('editor'))),editorOrders=Object.fromEntries(Object.entries(controlLayout.orders).filter(([id])=>id.startsWith('editor')));
     if(skip!=='control')b.set(doc(db,'nativeDesignControlStage/owner'),{baseRevision:stageBase,layout:{orders,iconSizes:controlLayout.iconSizes}});
     if(skip!=='nested')b.set(doc(db,'nativeDesignNestedStage/owner'),{baseRevision:stageBase,orders:nestedOrders});if(skip!=='editor')b.set(doc(db,'nativeDesignEditorStage/owner'),{baseRevision:stageBase,orders:editorOrders});
    }
    b.set(doc(db,'nativeDesignDrafts/owner'),{schemaVersion:1,baseRevision:0,products:pr,updatedAt:serverTimestamp()});return b.commit();};
  // Old native snapshots don't need any of the new stage documents.
  await assertSucceeds(store.save(0,NATIVE_DEFAULT_PRODUCTS));
  for(const db of [anon,other,noMfa])await assertFails(stage(db,products));
  for(const skip of ['element','control','nested','editor'])await assertFails(stage(owner,products,{skip}));
  await assertFails(stage(owner,products,{stageBase:1}));
  for(const mutate of [v=>v.atom.controlLayout.orders.editorHero[0]='inject',v=>v.atom.controlLayout.orders.login.pop(),v=>v.atom.controlLayout.iconSizes.back=100,v=>v.atom.elementLayout.workspace.order[0]=v.atom.elementLayout.workspace.order[1],v=>v.atom.controlLayout.orders.editorHero=null,v=>v.atom.controlLayout.orders.unknown=['foo'],v=>v.atom.controlLayout.orders.projectMosaicSlots[0]='slot9',v=>v.atom.controlLayout.orders.homeObjects[0]=v.atom.controlLayout.orders.homeObjects[1]]){
   const bad=structuredClone(products);mutate(bad);await assertFails(stage(owner,bad));
  }
  await assertSucceeds(store.save(0,products));
  for(const path of ['nativeDesignElementStage/owner','nativeDesignControlStage/owner','nativeDesignNestedStage/owner','nativeDesignEditorStage/owner']){
   await assertFails(getDoc(doc(other,path)));await assertFails(getDoc(doc(noMfa,path)));await assertFails(getDoc(doc(anon,path)));
  }
  // Valid stage changes after save cannot be smuggled into a published version.
  const stageRef=doc(owner,'nativeDesignEditorStage/owner'),staged=(await getDoc(stageRef)).data();
  await assertSucceeds(setDoc(stageRef,{...staged,baseRevision:1}));
  await assert.rejects(()=>store.publish(0,products));
  await assertSucceeds(store.save(0,products));
  const altered=structuredClone(staged);altered.orders.editorHero.reverse();await assertSucceeds(setDoc(stageRef,altered));
  await assert.rejects(()=>store.publish(0,products));
  await assertSucceeds(store.save(0,products));
  const pub=await assertSucceeds(store.publish(0,products));assert.equal(pub.revision,1);
  const current=await assertSucceeds(getDoc(doc(anon,'nativeDesignPublished/current')));assert.deepEqual(current.data().products,products);
  assert.equal((await store.read()).published.revision,1);
  const legacy=await assertSucceeds(store.save(1,NATIVE_DEFAULT_PRODUCTS));void legacy;
  const second=await assertSucceeds(store.publish(1,NATIVE_DEFAULT_PRODUCTS));assert.equal(second.revision,2);
 }finally{await env.cleanup()}
});
