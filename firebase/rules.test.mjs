import {readFileSync} from 'node:fs';
import {before,after,test} from 'node:test';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,deleteDoc,serverTimestamp,writeBatch,collection,getDocs} from 'firebase/firestore';
const projectId='demo-anithix-brand';
const sample={displayName:'Sample',description:'Public product metadata.',iconKey:'atom',primaryColor:'#112233',accentColor:'#AABBCC',headingFont:'jersey-15',motion:'standard'};
const ids=['atom','orbis','graviton','lumen','forge','univault','pulse'];
const products=Object.fromEntries(ids.map(id=>[id,sample]));
const iconPng='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=';
const draft=(baseRevision=0,p=products)=>({schemaVersion:1,baseRevision,products:p,updatedAt:serverTimestamp()});
const snap=(revision=1,versionId='v1',p=products)=>({schemaVersion:1,revision,publishedAt:serverTimestamp(),products:p,versionId});
const stage=(db,id,baseRevision,product,uid='owner')=>setDoc(doc(db,'brandDraftStage',uid,'products',id),{baseRevision,product});
async function saveDraft(db,baseRevision=0,p=products,uid='owner'){await Promise.all(ids.map(id=>stage(db,id,baseRevision,p[id],uid)));return setDoc(doc(db,'brandDrafts',uid),draft(baseRevision,p))}
let env,owner,other,publicDb,unverified;
before(async()=>{
 env=await initializeTestEnvironment({projectId,firestore:{rules:readFileSync(new URL('./firestore.rules',import.meta.url),'utf8')}});
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(async c=>setDoc(doc(c.firestore(),'brandOwners/owner'),{uid:'owner',enabled:true}));
 const claims={email_verified:true,firebase:{sign_in_provider:'google.com'}};
 owner=env.authenticatedContext('owner',claims).firestore();other=env.authenticatedContext('other',claims).firestore();unverified=env.authenticatedContext('owner',{email_verified:false,firebase:{sign_in_provider:'google.com'}}).firestore();publicDb=env.unauthenticatedContext().firestore();
});
after(async()=>{await env?.cleanup()});
test('owner-only draft; no self-provisioning, no public draft or member list',async()=>{
 await assertFails(setDoc(doc(owner,'brandDrafts/owner'),draft()));
 await assertSucceeds(stage(owner,'atom',0,sample));
 await assertFails(setDoc(doc(owner,'brandDrafts/owner'),draft())); // Missing six stages.
 await assertSucceeds(saveDraft(owner));
 const allIconProducts=Object.fromEntries(ids.map(id=>[id,{...sample,iconPng}]));
 await assertSucceeds(saveDraft(owner,0,allIconProducts));
 await assertSucceeds(saveDraft(owner));
 await assertFails(getDoc(doc(publicDb,'brandDrafts/owner')));
 await assertFails(getDoc(doc(other,'brandDrafts/owner')));
 await assertFails(setDoc(doc(other,'brandDrafts/other'),draft()));
 await assertFails(setDoc(doc(other,'brandOwners/other'),{uid:'other',enabled:true}));
 await assertFails(getDocs(collection(owner,'brandOwners')));
 await assertFails(getDoc(doc(unverified,'brandDrafts/owner')));
});
test('strict public allowlist excludes private records, unauthorized keys and icons',async()=>{
 await assertFails(setDoc(doc(owner,'brandDrafts/owner'),draft(0,{...products,lifeos:sample})));
 await assertFails(stage(owner,'atom',0,{...sample,privateData:'blocked'}));
 const missing={...sample};delete missing.description;
 await assertFails(stage(owner,'atom',0,{...missing,privateData:'blocked'}));
 await assertFails(stage(owner,'atom',0,{...sample,iconPng:''}));
 await assertFails(stage(owner,'atom',0,{...sample,iconKey:'https://invalid.test'}));
 for(const iconPng of ['data:image/svg+xml;base64,PHN2Zz4=','https://example.test/a.png','data:image/png;base64,PHN2Zz4=','data:image/png;base64,iVBORw0KGgo'+ 'A'.repeat(25000)]) await assertFails(stage(owner,'atom',0,{...sample,iconPng}));
 await assertFails(stage(owner,'lifeos',0,sample));
 await assertFails(stage(other,'atom',0,sample,'other'));
 await assertFails(getDoc(doc(publicDb,'brandDraftStage/owner/products/atom')));
 await assertFails(getDoc(doc(other,'brandDraftStage/owner/products/atom')));
 await assertFails(stage(other,'atom',0,sample));
 await assertFails(stage(unverified,'atom',0,sample));
 await assertSucceeds(stage(owner,'atom',0,{...sample,displayName:'Interleaved change'}));
 await assertFails(setDoc(doc(owner,'brandDrafts/owner'),draft())); // Existing final saved draft remains unchanged.
 await assertSucceeds(getDoc(doc(owner,'brandDrafts/owner')));
 await assertSucceeds(stage(owner,'atom',0,sample));
 await assertFails(setDoc(doc(owner,'brandDrafts/owner'),draft(0,{...products,atom:{...sample,displayName:'Not staged'}})));
 await assertFails(getDoc(doc(publicDb,'private/user')));
});
test('atomic publication uses saved draft and authorization, public sees current only',async()=>{
 await assertFails(setDoc(doc(owner,'brandPublished/current'),snap()));
 const denied=writeBatch(other);denied.set(doc(other,'brandPublished/current'),snap()).set(doc(other,'brandVersions/v1'),snap());await assertFails(denied.commit());
 const allowed=writeBatch(owner);allowed.set(doc(owner,'brandPublished/current'),snap()).set(doc(owner,'brandVersions/v1'),snap());await assertSucceeds(allowed.commit());
 await assertSucceeds(getDoc(doc(publicDb,'brandPublished/current')));
 await assertFails(getDoc(doc(publicDb,'brandVersions/v1')));
 await assertFails(getDocs(collection(publicDb,'brandPublished')));
 await assertSucceeds(getDocs(collection(owner,'brandVersions')));
});
test('monotonic publication and immutable history, stale/mismatched draft rejected',async()=>{
 await assertFails(updateDoc(doc(owner,'brandVersions/v1'),{revision:99}));
 await assertFails(deleteDoc(doc(owner,'brandVersions/v1')));
 await assertFails(deleteDoc(doc(owner,'brandPublished/current')));
 const stale=writeBatch(owner);stale.set(doc(owner,'brandPublished/current'),snap(2,'v2')).set(doc(owner,'brandVersions/v2'),snap(2,'v2'));await assertFails(stale.commit());
 await assertSucceeds(saveDraft(owner,1));
 const mismatch={...products,atom:{...sample,displayName:'Not reviewed'}};
 const bad=writeBatch(owner);bad.set(doc(owner,'brandPublished/current'),snap(2,'v2',mismatch)).set(doc(owner,'brandVersions/v2'),snap(2,'v2',mismatch));await assertFails(bad.commit());
 const good=writeBatch(owner);good.set(doc(owner,'brandPublished/current'),snap(2,'v2')).set(doc(owner,'brandVersions/v2'),snap(2,'v2'));await assertSucceeds(good.commit());
});
