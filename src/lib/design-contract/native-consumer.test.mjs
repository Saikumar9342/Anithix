import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {NATIVE_DEFAULT_PRODUCTS,NATIVE_GEOMETRY_RANGES,validateNativeProduct,validateNativeSnapshot,validateNativeProducts,nativeNavMetrics,createNativeDesignDraft} from './native-consumer.mjs';
const p=NATIVE_DEFAULT_PRODUCTS.atom,snapshot={schemaVersion:1,revision:1,publishedAt:'2026-12-31T10:00:00.000Z',products:NATIVE_DEFAULT_PRODUCTS},now=Date.parse('2026-12-31T11:00:00.000Z');
const fixtures=JSON.parse(readFileSync(new URL('./fixtures/native-design-v1.json',import.meta.url),'utf8'));
test('canonical native defaults and alternate shapes match documented fixture',()=>{
 assert.deepEqual(validateNativeSnapshot(fixtures.defaults,{now}),snapshot);
 assert.equal(validateNativeSnapshot(fixtures.alternate,{now}).products.atom.navStyle,'pill');
 assert.equal(fixtures.alternate.products.atom.cardShape,'squircle');
 assert.equal(fixtures.alternate.products.atom.geometry.cardRadiusPx,32);
 assert.equal(fixtures.alternate.products.atom.geometry.navOutlinePx,2);
});
test('unknown keys, product IDs, enum/style fields or script injection fail closed',()=>{
 for(const v of [{...p,css:'url(x)'},{...p,navStyle:'url(x)'},{...p,cardShape:'<script>'},{...p,thumbShape:'http'},{...p,geometry:{...p.geometry,evil:1}},{...p,geometry:{...p.geometry,navHeightPx:'44'}},{...p,motionDurationMs:501}, {...p,motionDurationMs:10.5}])assert.throws(()=>validateNativeProduct(v));
 assert.throws(()=>validateNativeProducts({atom:p,orbis:p}));assert.throws(()=>validateNativeProducts({}));
 for(const v of [{...snapshot,revision:0},{...snapshot,revision:9007199254740992},{...snapshot,publishedAt:'2026-12-31T12:00:00Z'},{...snapshot,publishedAt:'2026-02-31T10:00:00Z'},{...snapshot,schemaVersion:2},{...snapshot,versionId:'extra'}])assert.throws(()=>validateNativeSnapshot(v,{now}));
});
test('every geometry field has inclusive integer bounds, all outputs immutable',()=>{
 for(const [key,[min,max]] of Object.entries(NATIVE_GEOMETRY_RANGES)){
  for(const n of [min,max])assert.equal(validateNativeProduct({...p,geometry:{...p.geometry,[key]:n}}).geometry[key],n);
  for(const n of [min-1,max+1,min+.5,null])assert.throws(()=>validateNativeProduct({...p,geometry:{...p.geometry,[key]:n}}));
 }
 assert.throws(()=>{p.geometry.cardRadiusPx=8},TypeError);
});
test('native navigation metrics match Flutter dock/bar layout and text-scale thresholds',()=>{
 const base=nativeNavMetrics(p,390);
 assert.deepEqual(base,{diameter:60,activeWidth:126,gap:6,outline:4,bridge:22,height:64,fallback:false,effectiveStyle:'connected',showLabel:true});
 const wide=nativeNavMetrics(fixtures.alternate.products.atom,390);
 assert.equal(wide.effectiveStyle,'pill');assert.equal(wide.outline,1);assert.equal(wide.activeWidth,130);assert.equal(wide.diameter,56);assert.equal(wide.gap,4);
 assert.equal(nativeNavMetrics(p,200).effectiveStyle,'bar');
 assert.equal(nativeNavMetrics(p,390,{textScale:1.36}).effectiveStyle,'bar');
 assert.equal(nativeNavMetrics(p,390,{textScale:1.35}).effectiveStyle,'connected');
 assert.equal(nativeNavMetrics({...p,navStyle:'bar'},390).height,64);
 for(const width of [240,320,390,768])for(const product of [p,{...p,geometry:{...p.geometry,contentInsetPx:32,navButtonDiameterPx:72,navHeightPx:44,navGapPx:12,navActiveWidthPx:160}}]){
  const m=nativeNavMetrics(product,width);if(!m.fallback)assert(m.diameter>=44&&m.diameter<=m.height);
  assert(m.diameter*3+m.activeWidth+m.gap*3<=width-2*product.geometry.contentInsetPx+1e-6);
 }
});

test('canonical export uses same exact validated products and rejects invalid revision',()=>{
 const exported=createNativeDesignDraft(1,fixtures.alternate.products);
 assert.deepEqual(exported,{schemaVersion:1,kind:'native-design-draft',baseRevision:1,products:fixtures.alternate.products});
 assert.equal(Object.isFrozen(exported),true);
 for(const n of [-1,0.5,9007199254740992])assert.throws(()=>createNativeDesignDraft(n,NATIVE_DEFAULT_PRODUCTS));
 assert.throws(()=>createNativeDesignDraft(0,{atom:{...p,navStyle:'unsupported'}}));
});