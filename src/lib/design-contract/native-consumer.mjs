// Native geometry is a separate public-safe, non-executable protocol.
// Add a product only after its native renderer implements every advertised field.
export const NATIVE_PRODUCT_IDS=Object.freeze(['atom']);
export const NATIVE_MAX_CHARS=16384;
export const NATIVE_GEOMETRY_RANGES=Object.freeze({
 cardRadiusPx:[0,48],nestedRadiusPx:[0,48],buttonRadiusPx:[0,48],fieldRadiusPx:[0,48],iconRadiusPx:[0,999],
 navHeightPx:[44,80],navButtonDiameterPx:[40,72],navActiveWidthPx:[90,160],navOutlinePx:[1,6],navBridgePx:[0,24],navGapPx:[0,12],
 contentInsetPx:[2,32],sectionGapPx:[2,32],rowGapPx:[2,32],
});
export const NATIVE_NAV_STYLES=Object.freeze(['connected','pill','bar']);
export const NATIVE_CARD_SHAPES=Object.freeze(['rounded','squircle','square']);
export const NATIVE_THUMB_SHAPES=Object.freeze(['rounded','circle','square']);
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v))&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const bounded=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
export function validateNativeProduct(value){
 if(!exact(value,['geometry','navStyle','cardShape','thumbShape','motionDurationMs']))throw Error('Invalid native profile');
 const g=value.geometry;
 if(!exact(g,Object.keys(NATIVE_GEOMETRY_RANGES)))throw Error('Invalid native geometry');
 const geometry=Object.fromEntries(Object.entries(NATIVE_GEOMETRY_RANGES).map(([key,[min,max]])=>{
  if(!bounded(g[key],min,max))throw Error('Invalid dimension: '+key);
  return [key,g[key]];
 }));
 if(!NATIVE_NAV_STYLES.includes(value.navStyle)||!NATIVE_CARD_SHAPES.includes(value.cardShape)||!NATIVE_THUMB_SHAPES.includes(value.thumbShape)||!bounded(value.motionDurationMs,0,500))throw Error('Invalid shape or motion');
 return Object.freeze({geometry:Object.freeze(geometry),navStyle:value.navStyle,cardShape:value.cardShape,thumbShape:value.thumbShape,motionDurationMs:value.motionDurationMs});
}
export const NATIVE_DEFAULT_PRODUCTS=Object.freeze({atom:validateNativeProduct({
 geometry:{cardRadiusPx:24,nestedRadiusPx:12,buttonRadiusPx:28,fieldRadiusPx:16,iconRadiusPx:999,navHeightPx:58,navButtonDiameterPx:48,navActiveWidthPx:108,navOutlinePx:4,navBridgePx:0,navGapPx:4,contentInsetPx:16,sectionGapPx:16,rowGapPx:8},
 navStyle:'pill',cardShape:'rounded',thumbShape:'rounded',motionDurationMs:220,
})});
export function validateNativeProducts(value){
 if(!exact(value,NATIVE_PRODUCT_IDS))throw Error('Unsupported native product catalogue');
 return Object.freeze(Object.fromEntries(NATIVE_PRODUCT_IDS.map(id=>[id,validateNativeProduct(value[id])])));
}
export function createNativeDesignDraft(baseRevision,products){
 if(!Number.isSafeInteger(baseRevision)||baseRevision<0)throw Error('Invalid native draft revision');
 return Object.freeze({schemaVersion:1,kind:'native-design-draft',baseRevision,products:validateNativeProducts(products)});
}
export function validateNativeSnapshot(value,{now=Date.now()}={}){
 if(!exact(value,['schemaVersion','revision','publishedAt','products'])||value.schemaVersion!==1||!Number.isSafeInteger(value.revision)||value.revision<1||typeof value.publishedAt!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value.publishedAt))throw Error('Invalid native snapshot');
 const ts=Date.parse(value.publishedAt),normalized=value.publishedAt.includes('.')?value.publishedAt:value.publishedAt.replace('Z','.000Z');
 if(!Number.isFinite(ts)||ts>now+300000||new Date(ts).toISOString()!==normalized)throw Error('Invalid publication time');
 return Object.freeze({schemaVersion:1,revision:value.revision,publishedAt:value.publishedAt,products:validateNativeProducts(value.products)});
}
// Exact native renderer policy. Pill navigation uses one inverted semantic
// stadium with an inset active pill. Connected geometry is explicit opt-in.
export function nativeNavMetrics(product,width,{textScale=1}={}){
 const {geometry:g,navStyle}=validateNativeProduct(product);
 if(typeof width!=='number'||!Number.isFinite(width)||width<=0||typeof textScale!=='number'||!Number.isFinite(textScale)||textScale<=0)throw Error('Invalid viewport dimensions');
 const contentWidth=Math.max(0,width-2*g.contentInsetPx),pill=navStyle==='pill',padding=pill?g.navOutlinePx:0;
 const available=Math.max(0,contentWidth-g.navGapPx*3-padding*2);
 const diameter=Math.min(Math.max(44,g.navButtonDiameterPx),g.navHeightPx-padding*2,available/4);
 if(diameter<44||navStyle==='bar'||textScale>1.35){
  const height=Math.max(64,g.navHeightPx);
  return Object.freeze({diameter:contentWidth/4,activeWidth:contentWidth/4,gap:0,outline:0,bridge:0,height,padding:0,outerWidth:contentWidth,railHeight:height,fallback:true,effectiveStyle:'bar',showLabel:true});
 }
 const activeWidth=Math.max(diameter,Math.min(g.navActiveWidthPx,available-diameter*3));
 return Object.freeze({diameter,activeWidth,gap:g.navGapPx,outline:g.navOutlinePx,bridge:navStyle==='connected'?g.navBridgePx:0,height:g.navHeightPx,padding,outerWidth:diameter*3+activeWidth+g.navGapPx*3+padding*2,railHeight:diameter+padding*2,fallback:false,effectiveStyle:navStyle,showLabel:activeWidth>diameter+(pill?34:42)});
}
// Mirrors AtomGalleryLayout.columns/tileExtent and AtomProjectCover aspect ratios.
export function nativeGalleryMetrics(product,width,{textScale=1}={}){
 const {geometry:g,thumbShape}=validateNativeProduct(product);
 if(typeof width!=='number'||!Number.isFinite(width)||width<=0||typeof textScale!=='number'||!Number.isFinite(textScale)||textScale<=0)throw Error('Invalid viewport dimensions');
 const contentWidth=Math.max(0,width-2*g.contentInsetPx);
 const columns=contentWidth<300||textScale>1.35?1:Math.min(4,Math.max(2,Math.floor(contentWidth/172)));
 const tileWidth=Math.max(0,(contentWidth-(columns-1)*g.rowGapPx)/columns),aspect=thumbShape==='circle'?1:1.18,featuredAspect=thumbShape==='circle'?1:1.12;
 return Object.freeze({columns,tileWidth,tileExtent:tileWidth/aspect+Math.max(63,48*textScale+g.rowGapPx*2),aspect,featuredAspect});
}
