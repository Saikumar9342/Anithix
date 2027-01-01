import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {NATIVE_DEFAULT_PRODUCTS,NATIVE_GEOMETRY_RANGES,validateNativeProduct,validateNativeSnapshot,validateNativeProducts,nativeNavMetrics,nativeGalleryMetrics,nativeOverviewMetrics,nativeMosaicMetrics,nativeCoverMetrics,nativeProfileOptions,NATIVE_OPTIONAL_GEOMETRY_DEFAULTS,nativeGeometryValues,nativeNotchPath,createNativeDesignDraft} from './native-consumer.mjs';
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
test('ProFile pill dock and explicit connected/bar variants match exact Flutter geometry',()=>{
 const base=nativeNavMetrics(p,390);
 assert.deepEqual(base,{diameter:48,activeWidth:108,gap:4,outline:4,bridge:0,height:58,padding:4,outerWidth:272,railHeight:56,fallback:false,effectiveStyle:'pill',showLabel:true});
 const alt=nativeNavMetrics(fixtures.alternate.products.atom,390);
 assert.equal(alt.effectiveStyle,'pill');assert.equal(alt.outline,2);assert.equal(alt.padding,2);assert.equal(alt.activeWidth,130);assert.equal(alt.diameter,56);assert.equal(alt.outerWidth,314);
 const connected={...p,navStyle:'connected',geometry:{...p.geometry,navHeightPx:64,navButtonDiameterPx:60,navActiveWidthPx:126,navBridgePx:22,navGapPx:6}};
 const c=nativeNavMetrics(connected,390);assert.equal(c.effectiveStyle,'connected');assert.equal(c.bridge,22);assert.equal(c.padding,0);assert.equal(c.outerWidth,324);
 assert.equal(nativeNavMetrics(p,200).effectiveStyle,'bar');
 assert.equal(nativeNavMetrics(p,390,{textScale:1.36}).effectiveStyle,'bar');
 assert.equal(nativeNavMetrics(p,390,{textScale:1.35}).effectiveStyle,'pill');
 assert.equal(nativeNavMetrics({...p,navStyle:'bar'},390).height,64);
 for(const width of [240,320,390,768])for(const product of [p,connected,{...p,geometry:{...p.geometry,contentInsetPx:32,navButtonDiameterPx:72,navHeightPx:44,navGapPx:12,navActiveWidthPx:160}}]){
  const m=nativeNavMetrics(product,width);if(!m.fallback)assert(m.diameter>=44&&m.railHeight<=m.height);
  assert(m.outerWidth<=width-2*product.geometry.contentInsetPx+1e-6);
 }
});
test('responsive image-first gallery matches Flutter cover ratios, columns and accessible fallbacks',()=>{
 const g=nativeGalleryMetrics(p,390);
 assert.equal(g.columns,2);assert.equal(g.tileWidth,175);assert.equal(g.aspect,1.44);assert.equal(g.featuredAspect,1.72);assert.equal(g.coverInset,4);assert.equal(g.coverWidth,167);assert.equal(g.captionHeight,81);assert.equal(g.tileExtent,167/1.44+85);
 const alt=nativeGalleryMetrics(fixtures.alternate.products.atom,390);
 assert.equal(alt.columns,2);assert.equal(alt.tileWidth,169);assert.equal(alt.aspect,1);assert.equal(alt.featuredAspect,1);assert.equal(alt.coverInset,6);assert.equal(alt.tileExtent,157+6+32+6+53);
 assert.equal(nativeGalleryMetrics(p,320).columns,1);assert.equal(nativeGalleryMetrics(p,390,{textScale:1.36}).columns,1);assert.equal(nativeGalleryMetrics(p,768).columns,4);
});

test('canonical export uses same exact validated products and rejects invalid revision',()=>{
 const exported=createNativeDesignDraft(1,fixtures.alternate.products);
 assert.deepEqual(exported,{schemaVersion:1,kind:'native-design-draft',baseRevision:1,products:fixtures.alternate.products});
 assert.equal(Object.isFrozen(exported),true);
 for(const n of [-1,0.5,9007199254740992])assert.throws(()=>createNativeDesignDraft(n,NATIVE_DEFAULT_PRODUCTS));
 assert.throws(()=>createNativeDesignDraft(0,{atom:{...p,navStyle:'unsupported'}}));
});
test('legacy wire profile remains unchanged, optional fields resolve only for controls',()=>{
 const {cardPaddingPx,cardNotchPx}=p.geometry;const geometry=Object.fromEntries(Object.entries(p.geometry).filter(([k])=>!Object.hasOwn(NATIVE_OPTIONAL_GEOMETRY_DEFAULTS,k)));
 assert.equal(cardPaddingPx,12);assert.equal(cardNotchPx,40);
 const old={geometry,navStyle:p.navStyle,cardShape:'rounded',thumbShape:p.thumbShape,motionDurationMs:p.motionDurationMs};
 assert.deepEqual(validateNativeProduct(old),old);
 assert.deepEqual(validateNativeSnapshot({...snapshot,products:{atom:old}},{now}).products.atom,old);
 assert.equal(nativeGeometryValues(old).cardPaddingPx,12);assert.equal(nativeGeometryValues(old).cardNotchPx,40);
 for(const g of [{...geometry,cardPaddingPx:4},{...geometry,cardNotchPx:48}])assert.deepEqual(validateNativeProduct({...old,geometry:g}).geometry,g);
 assert.throws(()=>validateNativeProduct({...old,geometry:{...geometry,cardPaddingPx:null}}));
});
test('notch is eased, bounded and applies only to rounded covers',()=>{
 assert.equal(nativeNotchPath(p,100,80),'M 12 0 L 60 0 Q 72 0 72 12 L 72 16 Q 72 28 84 28 L 88 28 Q 100 28 100 40 L 100 68 Q 100 80 88 80 L 12 80 Q 0 80 0 68 L 0 12 Q 0 0 12 0 Z');
 assert.equal(nativeNotchPath({...p,thumbShape:'circle'},100,80),null);
 assert.equal(nativeNotchPath({...p,cardShape:'rounded'},100,80),null);
 const adjusted={...p,geometry:{...p.geometry,cardPaddingPx:24,cardNotchPx:48}};
 assert.notEqual(nativeNotchPath(adjusted,350,200),nativeNotchPath(p,350,200));
 assert.equal(nativeGalleryMetrics(adjusted,390).captionHeight-nativeGalleryMetrics(p,390).captionHeight,24);
 assert.throws(()=>nativeNotchPath(p,0,80));
});

test('portfolio metrics band mirrors native padding and accessible vertical fallback',()=>{
 assert.deepEqual(nativeOverviewMetrics(p,390),{vertical:false,available:334,identityPadding:15,metricPadding:12,dividerGap:16});
 assert.equal(nativeOverviewMetrics(p,303).vertical,true);
 assert.equal(nativeOverviewMetrics(p,304).vertical,false);
 assert.equal(nativeOverviewMetrics(p,390,{textScale:1.36}).vertical,true);
 const adjusted={...p,geometry:{...p.geometry,cardPaddingPx:24,rowGapPx:20,contentInsetPx:32}};
 assert.deepEqual(nativeOverviewMetrics(adjusted,350),{vertical:true,available:238,identityPadding:30,metricPadding:24,dividerGap:40});
 assert.throws(()=>nativeOverviewMetrics(p,0));
});

test('mosaic and login policies use explicit bounded v1 defaults, legacy immutable fallback',()=>{
 assert.deepEqual(nativeProfileOptions(p),{mosaicLayout:'editorial',coverPolicy:'icon-only',dockStyle:'frosted',loginStyle:'collage',loginTone:'dark',artworkStyle:'approved',workspaceStyle:'object-gallery',decorativeCardArrows:false,projectMosaicStyle:'sculpted',tutorialStyle:'coachmark',tutorialTone:'auto',tutorialEnabled:true,tutorialSteps:['resume','projects','design','add_project','upload_area'],launchStyle:'precision',launchTone:'dark'});
 const old=fixtures.alternate.products.atom;
 assert.deepEqual(nativeProfileOptions(old),{mosaicLayout:'classic',coverPolicy:'existing',dockStyle:'standard',loginStyle:'classic',loginTone:'light',artworkStyle:'generated',workspaceStyle:'editorial',decorativeCardArrows:true,projectMosaicStyle:'classic',tutorialStyle:'classic',tutorialTone:'auto',tutorialEnabled:true,tutorialSteps:['resume','projects','design','add_project','upload_area'],launchStyle:'classic',launchTone:'auto'});
 assert.deepEqual(validateNativeProduct(old),old);
 for(const key of ['mosaicLayout','coverPolicy','dockStyle','loginStyle','loginTone','artworkStyle','workspaceStyle','projectMosaicStyle','tutorialStyle','tutorialTone','decorativeCardArrows','tutorialEnabled','launchStyle','launchTone'])assert.throws(()=>validateNativeProduct({...p,[key]:'script'}));
});
test('mosaic occupancy packs unique entries within width, native responsive fallback and cover metrics',()=>{
 const m=nativeMosaicMetrics(p,390,7);assert.equal(m.columns,4);assert.equal(m.contentWidth,358);assert.equal(m.unit,82);assert.equal(m.gap,10);assert.equal(m.cells[0].w,2);assert.equal(m.cells[0].h,2);assert.equal(m.cells[1].w,2);assert.equal(m.cells[1].h,1);assert.equal(nativeMosaicMetrics(p,390,8).rows,4);const legacy=nativeMosaicMetrics({...p,projectMosaicStyle:'classic'},390,7);assert.equal(legacy.cells[0].w,1);assert.equal(legacy.cells[1].h,2);
 for(const width of [220,295,390,800])for(const scale of [1,1.6]){const mm=nativeMosaicMetrics(p,width,8,{textScale:scale}),occupied=new Set();for(const c of mm.cells){assert(c.col+c.w<=mm.columns);for(let y=c.row;y<c.row+c.h;y++)for(let x=c.col;x<c.col+c.w;x++){const k=y*mm.columns+x;assert(!occupied.has(k));occupied.add(k)}}if(scale>1.35)assert.equal(mm.columns,1)}
 assert.equal(nativeMosaicMetrics(p,310,3).columns,2);assert.equal(nativeMosaicMetrics(p,280,3).columns,1);assert.equal(nativeMosaicMetrics(p,390,0).rows,0);
 assert.deepEqual(nativeCoverMetrics(p,200,220),{pad:8.399999999999999,size:150,offset:12});
 assert.throws(()=>nativeMosaicMetrics(p,390,9));
});
test('tutorial contract uses only exact stable step IDs; bounded order, booleans, tone and toolbar geometry preserve legacy values',async()=>{const {NATIVE_TUTORIAL_IDS,NATIVE_TUTORIAL_CATALOG}=await import('./native-consumer.mjs');assert.equal(nativeGeometryValues(p).toolbarIconPx,30);assert.equal(nativeGeometryValues(fixtures.alternate.products.atom).toolbarIconPx,26);assert.deepEqual(NATIVE_TUTORIAL_IDS,['resume','projects','design','add_project','upload_area']);assert.equal(NATIVE_TUTORIAL_CATALOG.upload_area.anchor,'Upload PDF');assert.deepEqual(validateNativeProduct({...p,tutorialSteps:['upload_area','projects'],tutorialEnabled:false}).tutorialSteps,['upload_area','projects']);for(const tutorialSteps of [[],['resume','resume'],['invalid'],['javascript:alert(1)'],[{id:'resume',title:'external'}],['resume','projects','design','add_project','upload_area','resume']])assert.throws(()=>validateNativeProduct({...p,tutorialSteps}));for(const x of [0,1,'false',null])assert.throws(()=>validateNativeProduct({...p,decorativeCardArrows:x}));});
test('launch precision style and tone are bounded independent appearance policies, legacy classic no sheen',()=>{assert.equal(nativeProfileOptions(p).launchStyle,'precision');assert.equal(nativeProfileOptions(p).launchTone,'dark');assert.equal(nativeGeometryValues(p).launchHeroSizePx,244);assert.equal(nativeGeometryValues(p).launchSheenPct,70);const legacy=fixtures.alternate.products.atom;assert.equal(nativeProfileOptions(legacy).launchStyle,'classic');assert.equal(nativeProfileOptions(legacy).launchTone,'auto');assert.equal(nativeGeometryValues(legacy).launchHeroSizePx,144);assert.equal(nativeGeometryValues(legacy).launchSheenPct,0);assert.throws(()=>validateNativeProduct({...p,launchStyle:'arbitraryJS'}));assert.throws(()=>validateNativeProduct({...p,launchTone:'url()'}));});
