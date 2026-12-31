import {readFileSync} from 'node:fs';
import {before,after,test} from 'node:test';
import assert from 'node:assert/strict';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,deleteDoc,serverTimestamp,writeBatch,collection,getDocs} from 'firebase/firestore';
import {PRODUCT_IDS,UI_ENUMS,UI_BASE_ENUMS,UI_EXTRA_ENUMS,UI_NEXT_ENUMS,UI_EXTENDED_POSITION_ENUMS} from '../src/lib/ui-contract/ui-consumer.mjs';
const ids=PRODUCT_IDS,empty=()=>Object.fromEntries(ids.map(id=>[id,{}])),all={...empty(),orbis:Object.fromEntries(Object.entries(UI_ENUMS).map(([k,v])=>[k,v.at(-1)]))};
const legacy={...empty(),orbis:Object.fromEntries(Object.entries(UI_BASE_ENUMS).map(([k,v])=>[k,v.at(0)]))};
const draft=(baseRevision=0,products=all)=>({baseRevision,products,schemaVersion:1,updatedAt:serverTimestamp()});
const snap=(revision=1,versionId='v1',products=all)=>({revision,versionId,products,schemaVersion:1,publishedAt:serverTimestamp()});
let env,owner,other,anon,unverified;
before(async()=>{env=await initializeTestEnvironment({projectId:'demo-anithix-brand',firestore:{rules:readFileSync(new URL('./firestore.rules',import.meta.url),'utf8')}});await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>setDoc(doc(c.firestore(),'brandOwners/owner'),{uid:'owner',enabled:true}));const claims={email_verified:true,firebase:{sign_in_provider:'google.com'}};owner=env.authenticatedContext('owner',claims).firestore();other=env.authenticatedContext('other',claims).firestore();anon=env.unauthenticatedContext().firestore();unverified=env.authenticatedContext('owner',{...claims,email_verified:false}).firestore()});
after(async()=>env?.cleanup());
const stage=(db,id,baseRevision,product,uid='owner')=>setDoc(doc(db,'uiDraftStage',uid,'products',id),{baseRevision,product});
async function save(base,p=all){await Promise.all(ids.map(id=>stage(owner,id,base,p[id])));return setDoc(doc(owner,'uiDrafts/owner'),draft(base,p))}
const publish=(db,s)=>{const b=writeBatch(db);b.set(doc(db,'uiPublished/current'),s);b.set(doc(db,'uiVersions',s.versionId),s);return b.commit()};
test('owner-only seven-stage draft with all supported controls; private/public separation',async()=>{await assertFails(setDoc(doc(owner,'uiDrafts/owner'),draft()));await assertFails(stage(other,'orbis',0,all.orbis));await assertFails(stage(unverified,'orbis',0,all.orbis));await assertSucceeds(save(0));await assertFails(getDoc(doc(other,'uiDrafts/owner')));await assertFails(getDoc(doc(anon,'uiDrafts/owner')));await assertFails(getDoc(doc(anon,'uiDraftStage/owner/products/orbis')));await assertFails(getDoc(doc(other,'uiDraftStage/owner/products/orbis')));assert.equal((await getDoc(doc(anon,'uiPublished/current'))).exists(),false)});
test('reject invalid and unsupported configuration, interleaved stage mismatch',async()=>{for(const p of [{navigation:'custom'},{css:'script'},{radius:null},{density:3},{sidebarToggleOffset:'50'},{sidebarToggleOffset:'-2'},{sidebarToggleOffset:24},{sidebarToggleOffset:'calc(12px)'}])await assertFails(stage(owner,'orbis',0,p));await assertFails(stage(owner,'lifeos',0,{}));await assertFails(stage(owner,'atom',0,{navigation:'mega'}));for(const [k,vs] of Object.entries(UI_EXTRA_ENUMS))for(const v of vs)await assertSucceeds(stage(owner,'orbis',0,{[k]:v}));await assertFails(stage(owner,'atom',0,{navigation:'rail'}));for(const [k,vs] of Object.entries(UI_NEXT_ENUMS))for(const v of vs){await assertSucceeds(stage(owner,'orbis',0,{[k]:v}));await assertFails(stage(owner,'atom',0,{[k]:v}))}await assertSucceeds(stage(owner,'orbis',0,{}));await assertFails(setDoc(doc(owner,'uiDrafts/owner'),draft()));await assertSucceeds(save(0));});
test('atomic explicit publish, immutable history and stale writers',async()=>{await assertFails(setDoc(doc(owner,'uiPublished/current'),snap()));await assertFails(publish(other,snap()));await assertSucceeds(save(0,legacy));await assertSucceeds(publish(owner,snap(1,'v1',legacy)));assert.deepEqual((await getDoc(doc(anon,'uiPublished/current'))).data().products,legacy);assert.equal((await getDoc(doc(anon,'uiPublished/current'))).data().revision,1);await assertFails(getDocs(collection(anon,'uiPublished')));await assertFails(getDoc(doc(anon,'uiVersions/v1')));await assertFails(getDoc(doc(other,'uiVersions/v1')));await assertSucceeds(getDoc(doc(owner,'uiVersions/v1')));await assertFails(updateDoc(doc(owner,'uiVersions/v1'),{revision:99}));await assertFails(deleteDoc(doc(owner,'uiVersions/v1')));await assertFails(publish(owner,snap(2,'stale')));await assertSucceeds(save(1,all));await assertFails(publish(owner,snap(2,'wrong',empty())));await assertSucceeds(publish(owner,snap(2,'v2',all)));await assertFails(publish(owner,snap(2,'conflict',all)));await assertFails(deleteDoc(doc(owner,'uiPublished/current')))});
test('rollback creates new revision without mutating history or brand collection',async()=>{await assertSucceeds(save(2,legacy));await assertSucceeds(publish(owner,snap(3,'v3',legacy)));assert.deepEqual((await getDoc(doc(anon,'uiPublished/current'))).data().products,legacy);assert.deepEqual((await getDoc(doc(owner,'uiVersions/v1'))).data().products,legacy);assert.equal((await getDoc(doc(owner,'uiVersions/v1'))).data().revision,1);assert.equal((await getDoc(doc(owner,'uiVersions/v2'))).data().revision,2);assert.equal((await getDoc(doc(anon,'brandPublished/current'))).exists(),false)});

test("real dashboard arrangement accepts exact finite permutations, owner-only and Orbis-only",async()=>{for(const k of ["dashboardSectionOrder","dashboardActivityOrder"])for(const v of UI_ENUMS[k])await assertSucceeds(stage(owner,"orbis",3,{[k]:v}));for(const p of [{dashboardSectionOrder:"000"},{dashboardSectionOrder:210},{dashboardSectionOrder:"0123"},{dashboardActivityOrder:"4444"},{dashboardActivityOrder:"032"},{dashboardActivityOrder:"<script>"},{dashboardActivityOrder:null}])await assertFails(stage(owner,"orbis",3,p));await assertFails(stage(other,"orbis",3,{dashboardSectionOrder:"210"}));await assertFails(stage(anon,"orbis",3,{dashboardActivityOrder:"3210"}));await assertFails(stage(owner,"atom",3,{dashboardSectionOrder:"210"}));await assertFails(getDoc(doc(anon,"uiDraftStage/owner/products/orbis")));});

test('extended Orbis-only desktop spacing accepts exact even strings, publishes reviewed draft atomically and preserves previous schema 1 revisions',async()=>{
 const positions=Object.fromEntries(Object.entries(UI_EXTENDED_POSITION_ENUMS).map(([field,values])=>[field,values.at(-1)]));
 for(const [field,values] of Object.entries(UI_EXTENDED_POSITION_ENUMS)){
  for(const value of values)await assertSucceeds(stage(owner,'orbis',3,{[field]:value}));
  for(const bad of [0,2,-2,null,false,'-2','1','03','2px',' 2',String(Number(values.at(-1))+2),'script'])await assertFails(stage(owner,'orbis',3,{[field]:bad}));
  await assertFails(stage(owner,'atom',3,{[field]:'0'}));
 }
 await assertFails(stage(other,'orbis',3,{quickFindOffset:'2'}));
 await assertFails(stage(unverified,'orbis',3,{quickFindOffset:'2'}));
 const p={...empty(),orbis:{...legacy.orbis,...positions}};
 await assertSucceeds(save(3,p));
 await assertFails(setDoc(doc(owner,'uiPublished/current'),snap(4,'v4',p)));
 await assertFails(publish(owner,snap(4,'bad-positions',{...p,orbis:{...p.orbis,quickFindOffset:'0'}})));
 await assertSucceeds(publish(owner,snap(4,'v4',p)));
 assert.deepEqual((await getDoc(doc(anon,'uiPublished/current'))).data().products,p);
 assert.deepEqual((await getDoc(doc(owner,'uiVersions/v3'))).data().products,legacy);
 await assertSucceeds(save(4,legacy));
 await assertSucceeds(publish(owner,snap(5,'v5',legacy)));
 assert.deepEqual((await getDoc(doc(anon,'uiPublished/current'))).data().products,legacy);
 assert.deepEqual((await getDoc(doc(owner,'uiVersions/v4'))).data().products,p);
});
import {ELEMENT_OVERRIDE_LAYER_KEYS,ELEMENT_OVERRIDE_PROPERTIES,ELEMENT_OVERRIDE_ENUMS,MAX_ELEMENT_OVERRIDE_ENTRIES,MAX_ELEMENT_OVERRIDE_CHARS} from '../src/lib/ui-contract/element-overrides.mjs';
import {LAYER_PAGES} from '../src/lib/preview-contract/page-layers.mjs';
import {assertGeneratedElementRules} from './generate-element-rules.mjs';

test('generated exact element rules match the mounted layer registry and finite wire contract',()=>{
 const actual=Object.entries(LAYER_PAGES).flatMap(([page,p])=>p.layers.map(layer=>page+':'+layer.id)).sort();
 assert.deepEqual([...ELEMENT_OVERRIDE_LAYER_KEYS].sort(),actual);
 assert.equal(new Set(actual).size,1021);
 assert.equal(ELEMENT_OVERRIDE_PROPERTIES.length,13);
 assert.equal(MAX_ELEMENT_OVERRIDE_ENTRIES,4000);
 assertGeneratedElementRules(readFileSync(new URL('./firestore.rules',import.meta.url),'utf8'));
});

test('owner-only generalized element properties allow exact sparse ranges and 4000 entries, publish and rollback atomically',async()=>{
 const keys=[...ELEMENT_OVERRIDE_LAYER_KEYS];
 const key=keys.includes('dashboard:desk-actions')?'dashboard:desk-actions':keys[0];
 const valid=Object.fromEntries(ELEMENT_OVERRIDE_PROPERTIES.map(prop=>[prop,Object.fromEntries(ELEMENT_OVERRIDE_ENUMS[prop].map((value,i)=>[keys[i],value]))]));
 await assertSucceeds(stage(owner,'orbis',5,{elementOverrides:{}}));
 await assertSucceeds(stage(owner,'orbis',5,{elementOverrides:valid}));
 for(const prop of ELEMENT_OVERRIDE_PROPERTIES){
  await assertFails(stage(owner,'atom',5,{elementOverrides:{[prop]:{[key]:ELEMENT_OVERRIDE_ENUMS[prop][0]}}}));
  for(const bad of [null,4,false,[],{},'raw-css','2px','calc(2px)','url(evil)','<script>'])await assertFails(stage(owner,'orbis',5,{elementOverrides:{[prop]:{[key]:bad}}}));
 }
 const negatives=[
  null,[],4,'raw-css',
  {color:{[key]:'primary'}},{selector:{[key]:'surface'}},{offsetX:[]},{offsetY:null},
  {offsetX:{'unknown:desk-actions':'2'}},{offsetX:{'posts:desk-actions':'2'}},{offsetX:{'dashboard:non-existent':'2'}},
  {offsetX:{[key]:'1'}},{offsetY:{[key]:'26'}},{paddingX:{[key]:'-2'}},{paddingY:{[key]:'03'}},
  {gap:{[key]:'25'}},{radius:{[key]:'26'}},{fontSize:{[key]:'10'}},{fontSize:{[key]:'66'}},
  {fontWeight:{[key]:'300'}},{minHeight:{[key]:'46'}},{maxWidth:{[key]:'1000'}},{iconSize:{[key]:'34'}},
  {borderWidth:{[key]:'4'}},{surface:{[key]:'red'}},
 ];
 for(const elementOverrides of negatives)await assertFails(stage(owner,'orbis',5,{elementOverrides}));
 await assertFails(stage(other,'orbis',5,{elementOverrides:valid}));
 await assertFails(stage(unverified,'orbis',5,{elementOverrides:valid}));
 await assertFails(stage(anon,'orbis',5,{elementOverrides:valid}));
 await assertFails(getDoc(doc(anon,'uiDraftStage/owner/products/orbis')));
 const full=(n)=>Object.fromEntries(keys.slice(0,n).map(id=>[id,'2']));
 const partial=MAX_ELEMENT_OVERRIDE_ENTRIES-keys.length*3;
 assert(partial>0&&partial<keys.length);
 const stress={offsetX:full(keys.length),offsetY:full(keys.length),paddingX:full(keys.length),paddingY:full(partial)};
 assert.equal(Object.values(stress).reduce((n,map)=>n+Object.keys(map).length,0),MAX_ELEMENT_OVERRIDE_ENTRIES);
 assert(JSON.stringify({elementOverrides:stress}).length<MAX_ELEMENT_OVERRIDE_CHARS);
 await assertFails(stage(owner,'orbis',5,{elementOverrides:{...stress,paddingY:full(partial+1)}}));
 const candidate={...empty(),orbis:{...legacy.orbis,elementOverrides:stress}};
 await assertSucceeds(save(5,candidate));
 await assertFails(setDoc(doc(owner,'uiPublished/current'),snap(6,'v6',candidate)));
 await assertFails(publish(other,snap(6,'v6',candidate)));
 const tampered={...candidate,orbis:{...candidate.orbis,elementOverrides:{...stress,offsetX:{...stress.offsetX,[key]:'4'}}}};
 await assertFails(publish(owner,snap(6,'tampered-elements',tampered)));
 await assertSucceeds(publish(owner,snap(6,'v6',candidate)));
 assert.deepEqual((await getDoc(doc(anon,'uiPublished/current'))).data().products,candidate);
 await assertFails(getDoc(doc(anon,'uiVersions/v6')));
 await assertFails(updateDoc(doc(owner,'uiVersions/v6'),{revision:99}));
 await assertSucceeds(save(6,legacy));
 await assertSucceeds(publish(owner,snap(7,'v7',legacy)));
 assert.deepEqual((await getDoc(doc(anon,'uiPublished/current'))).data().products,legacy);
 assert.deepEqual((await getDoc(doc(owner,'uiVersions/v6'))).data().products,candidate);
 assert.deepEqual((await getDoc(doc(owner,'uiVersions/v5'))).data().products,legacy);
});
