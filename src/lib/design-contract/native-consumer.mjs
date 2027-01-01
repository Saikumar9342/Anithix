import {validateNativeElementLayout} from './native-elements.mjs';
import {validateNativeControlLayout,NATIVE_CONTROL_DEFAULTS} from './native-controls.mjs';
// Native geometry is a separate public-safe, non-executable protocol.
// Add a product only after its native renderer implements every advertised field.
export const NATIVE_PRODUCT_IDS=Object.freeze(['atom']);
export const NATIVE_MAX_CHARS=16384;
export const NATIVE_GEOMETRY_RANGES=Object.freeze({
 cardRadiusPx:[0,48],nestedRadiusPx:[0,48],buttonRadiusPx:[0,48],fieldRadiusPx:[0,48],iconRadiusPx:[0,999],
 navHeightPx:[44,80],navButtonDiameterPx:[40,72],navActiveWidthPx:[90,160],navOutlinePx:[1,6],navBridgePx:[0,24],navGapPx:[0,12],
 contentInsetPx:[2,32],sectionGapPx:[2,32],rowGapPx:[2,32],cardPaddingPx:[4,24],cardNotchPx:[24,48],
 mosaicGapPx:[2,32],mosaicDotPx:[1,3],mosaicGridPx:[8,32],mosaicHeroHeightPx:[140,320],mosaicTileHeightPx:[96,240],mosaicCoverScalePct:[55,100],mosaicCoverOffsetPx:[0,32],mosaicDockBlurPx:[0,24],mosaicDetailImageHeightPx:[128,360],toolbarIconPx:[24,32],tutorialSheetRadiusPx:[16,40],tutorialBlurPx:[0,24],launchHeroSizePx:[144,320],launchSheenPct:[0,100],
});
export const NATIVE_NAV_STYLES=Object.freeze(['connected','pill','bar']);
export const NATIVE_CARD_SHAPES=Object.freeze(['rounded','squircle','square','notched']);
export const NATIVE_THUMB_SHAPES=Object.freeze(['rounded','circle','square']);
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v))&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export const NATIVE_OPTIONAL_GEOMETRY_DEFAULTS=Object.freeze({cardPaddingPx:12,cardNotchPx:40,mosaicGapPx:10,mosaicDotPx:1,mosaicGridPx:16,mosaicHeroHeightPx:220,mosaicTileHeightPx:154,mosaicCoverScalePct:75,mosaicCoverOffsetPx:12,mosaicDockBlurPx:16,mosaicDetailImageHeightPx:240,toolbarIconPx:26,tutorialSheetRadiusPx:28,tutorialBlurPx:16,launchHeroSizePx:144,launchSheenPct:0});
export const NATIVE_MOSAIC_LAYOUTS=Object.freeze(['classic','editorial']);
export const NATIVE_COVER_POLICIES=Object.freeze(['existing','icon-only']);
export const NATIVE_DOCK_STYLES=Object.freeze(['standard','frosted']);
export const NATIVE_LOGIN_STYLES=Object.freeze(['classic','collage']);
export const NATIVE_LOGIN_TONES=Object.freeze(['light','dark']);
export const NATIVE_ARTWORK_STYLES=Object.freeze(['approved','generated']);
export const NATIVE_WORKSPACE_STYLES=Object.freeze(['editorial','object-gallery']);
export const NATIVE_PROJECT_MOSAIC_STYLES=Object.freeze(['sculpted','classic']);
export const NATIVE_TUTORIAL_STYLES=Object.freeze(['coachmark','classic']);
export const NATIVE_TUTORIAL_TONES=Object.freeze(['auto','light','dark']);
export const NATIVE_TUTORIAL_CATALOG=Object.freeze({
 resume:Object.freeze({screen:'home',anchor:'Resume & CV',title:'Build your story',description:'Open Resume & CV to manage your professional document.'}),
 projects:Object.freeze({screen:'home',anchor:'Projects',title:'Showcase your work',description:'Open Projects to organize and display your portfolio work.'}),
 design:Object.freeze({screen:'home',anchor:'Appearance',title:'Make it yours',description:'Open Appearance to customize your website style, theme and layout.'}),
 add_project:Object.freeze({screen:'projects',anchor:'Add project',title:'Add a project',description:'Tap the plus icon to open the project editor.'}),
 upload_area:Object.freeze({screen:'resume',anchor:'Upload PDF',title:'Upload your CV',description:'Choose a PDF resume to manage your portfolio document.'}),
});
export const NATIVE_TUTORIAL_IDS=Object.freeze(Object.keys(NATIVE_TUTORIAL_CATALOG));
function safeTutorialSteps(value){if(!Array.isArray(value)||value.length<1||value.length>NATIVE_TUTORIAL_IDS.length||new Set(value).size!==value.length||!value.every(id=>typeof id==='string'&&NATIVE_TUTORIAL_IDS.includes(id)))throw Error('Invalid native tutorial steps');return Object.freeze([...value])}
export const NATIVE_LAUNCH_STYLES=Object.freeze(['precision','classic']);
export const NATIVE_LAUNCH_TONES=Object.freeze(['dark','light','auto']);
const optionalProduct={launchStyle:NATIVE_LAUNCH_STYLES,launchTone:NATIVE_LAUNCH_TONES,decorativeCardArrows:[true,false],projectMosaicStyle:NATIVE_PROJECT_MOSAIC_STYLES,tutorialStyle:NATIVE_TUTORIAL_STYLES,tutorialTone:NATIVE_TUTORIAL_TONES,tutorialEnabled:[true,false],workspaceStyle:NATIVE_WORKSPACE_STYLES,artworkStyle:NATIVE_ARTWORK_STYLES,mosaicLayout:NATIVE_MOSAIC_LAYOUTS,coverPolicy:NATIVE_COVER_POLICIES,dockStyle:NATIVE_DOCK_STYLES,loginStyle:NATIVE_LOGIN_STYLES,loginTone:NATIVE_LOGIN_TONES};
const requiredGeometry=Object.keys(NATIVE_GEOMETRY_RANGES).filter(k=>!Object.hasOwn(NATIVE_OPTIONAL_GEOMETRY_DEFAULTS,k));
const bounded=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
export function validateNativeProduct(value){
 if(!exact(value,['geometry','navStyle','cardShape','thumbShape','motionDurationMs',...Object.keys(optionalProduct).filter(k=>value&&Object.hasOwn(value,k)),...(value&&Object.hasOwn(value,'tutorialSteps')?['tutorialSteps']:[]),...(value&&Object.hasOwn(value,'elementLayout')?['elementLayout']:[]),...(value&&Object.hasOwn(value,'controlLayout')?['controlLayout']:[])]))throw Error('Invalid native profile');
 const g=value.geometry;
 if(!exact(g,[...requiredGeometry,...Object.keys(NATIVE_OPTIONAL_GEOMETRY_DEFAULTS).filter(k=>g&&Object.hasOwn(g,k))]))throw Error('Invalid native geometry');
 const geometry=Object.fromEntries(Object.entries(NATIVE_GEOMETRY_RANGES).filter(([key])=>Object.hasOwn(g,key)).map(([key,[min,max]])=>{
  if(!bounded(g[key],min,max))throw Error('Invalid dimension: '+key);
  return [key,g[key]];
 }));
 if(!NATIVE_NAV_STYLES.includes(value.navStyle)||!NATIVE_CARD_SHAPES.includes(value.cardShape)||!NATIVE_THUMB_SHAPES.includes(value.thumbShape)||!bounded(value.motionDurationMs,0,500))throw Error('Invalid shape or motion');
 const extras=Object.fromEntries(Object.entries(optionalProduct).filter(([k])=>Object.hasOwn(value,k)).map(([k,allowed])=>{if(!allowed.includes(value[k]))throw Error('Invalid native policy: '+k);return [k,value[k]]}));
 return Object.freeze({geometry:Object.freeze(geometry),navStyle:value.navStyle,cardShape:value.cardShape,thumbShape:value.thumbShape,motionDurationMs:value.motionDurationMs,...extras,...(Object.hasOwn(value,'tutorialSteps')?{tutorialSteps:safeTutorialSteps(value.tutorialSteps)}:{}),...(Object.hasOwn(value,'elementLayout')?{elementLayout:validateNativeElementLayout(value.elementLayout)}:{}),...(Object.hasOwn(value,'controlLayout')?{controlLayout:validateNativeControlLayout(value.controlLayout)}:{})});
}
export const NATIVE_DEFAULT_PRODUCTS=Object.freeze({atom:validateNativeProduct({
 geometry:{cardRadiusPx:24,nestedRadiusPx:12,buttonRadiusPx:28,fieldRadiusPx:16,iconRadiusPx:999,navHeightPx:58,navButtonDiameterPx:48,navActiveWidthPx:108,navOutlinePx:4,navBridgePx:0,navGapPx:4,contentInsetPx:16,sectionGapPx:16,rowGapPx:8,...NATIVE_OPTIONAL_GEOMETRY_DEFAULTS,toolbarIconPx:30,launchHeroSizePx:244,launchSheenPct:70},
 navStyle:'pill',cardShape:'notched',thumbShape:'rounded',motionDurationMs:220,mosaicLayout:'editorial',coverPolicy:'icon-only',dockStyle:'frosted',loginStyle:'collage',loginTone:'dark',artworkStyle:'approved',workspaceStyle:'object-gallery',decorativeCardArrows:false,projectMosaicStyle:'sculpted',tutorialStyle:'coachmark',tutorialTone:'auto',tutorialEnabled:true,tutorialSteps:NATIVE_TUTORIAL_IDS,launchStyle:'precision',launchTone:'dark',
})});
// Resolve optional controls for rendering/editing, without mutating historical wire snapshots.
export function nativeProfileOptions(product){
 const p=validateNativeProduct(product);return Object.freeze({mosaicLayout:p.mosaicLayout??'classic',coverPolicy:p.coverPolicy??'existing',dockStyle:p.dockStyle??'standard',loginStyle:p.loginStyle??'classic',loginTone:p.loginTone??'light',artworkStyle:p.artworkStyle??'generated',workspaceStyle:p.workspaceStyle??'editorial',decorativeCardArrows:p.decorativeCardArrows??true,projectMosaicStyle:p.projectMosaicStyle??'classic',tutorialStyle:p.tutorialStyle??'classic',tutorialTone:p.tutorialTone??'auto',tutorialEnabled:p.tutorialEnabled??true,tutorialSteps:p.tutorialSteps??NATIVE_TUTORIAL_IDS,launchStyle:p.launchStyle??'classic',launchTone:p.launchTone??'auto'});
}
export function nativeGeometryValues(product){
 return Object.freeze({...NATIVE_OPTIONAL_GEOMETRY_DEFAULTS,...validateNativeProduct(product).geometry});
}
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
 const {thumbShape}=validateNativeProduct(product),g=nativeGeometryValues(product);
 if(typeof width!=='number'||!Number.isFinite(width)||width<=0||typeof textScale!=='number'||!Number.isFinite(textScale)||textScale<=0)throw Error('Invalid viewport dimensions');
 const contentWidth=Math.max(0,width-2*g.contentInsetPx);
 const columns=contentWidth<300||textScale>1.35?1:Math.min(4,Math.max(2,Math.floor(contentWidth/172)));
 const tileWidth=Math.max(0,(contentWidth-(columns-1)*g.rowGapPx)/columns),aspect=thumbShape==='circle'?1:1.44,featuredAspect=thumbShape==='circle'?1:1.72;
 const coverInset=Math.min(10,Math.max(2,g.rowGapPx*.5)),coverWidth=Math.max(0,tileWidth-coverInset*2),captionHeight=g.cardPaddingPx*2+g.rowGapPx*.5+Math.max(53,50*textScale);
 return Object.freeze({columns,tileWidth,tileExtent:coverWidth/aspect+coverInset+captionHeight,aspect,featuredAspect,coverInset,coverWidth,captionHeight});
}

// Same eased top-right recess as AtomCoverNotch. The action hit target stays 44px;
// only the cover art is clipped, so text, focus and actions stay safe.
export function nativeNotchPath(product,width,height){
 const {cardShape,thumbShape}=validateNativeProduct(product),g=nativeGeometryValues(product);
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Invalid cover size');
 if(cardShape!=='notched'||thumbShape!=='rounded')return null;
 const n=Math.min(g.cardNotchPx,Math.min(width,height)*.35),r=Math.min(g.nestedRadiusPx,Math.min(width,height)/4,n/2);
 return ['M',r,0,'L',width-n-r,0,'Q',width-n,0,width-n,r,'L',width-n,n-r,'Q',width-n,n,width-n+r,n,'L',width-r,n,'Q',width,n,width,n+r,'L',width,height-r,'Q',width,height,width-r,height,'L',r,height,'Q',0,height,0,height-r,'L',0,r,'Q',0,0,r,0,'Z'].join(' ');
}

// Matches SignalPortfolioPanel metric band fallback, after Studio inset/padding.
export function nativeOverviewMetrics(product,width,{textScale=1}={}){
 const g=nativeGeometryValues(product);
 if(!Number.isFinite(width)||width<=0||!Number.isFinite(textScale)||textScale<=0)throw Error('Invalid viewport dimensions');
 const available=Math.max(0,width-2*g.contentInsetPx-2*g.cardPaddingPx);
 return Object.freeze({vertical:available<248||textScale>1.35,available,identityPadding:g.cardPaddingPx*1.25,metricPadding:g.cardPaddingPx,dividerGap:g.rowGapPx*2});
}

// Mirrors the native mosaic block (max eight entries) row-major occupancy grid.
export function nativeMosaicMetrics(product,width,count,{textScale=1}={}){
 const g=nativeGeometryValues(product);if(!Number.isFinite(width)||width<=0||!Number.isInteger(count)||count<0||count>8||!Number.isFinite(textScale)||textScale<=0)throw Error('Invalid mosaic dimensions');
 const contentWidth=Math.max(0,width-2*g.contentInsetPx),columns=textScale>1.35||contentWidth<260?1:contentWidth<320?2:4,gap=g.mosaicGapPx;
 const unit=Math.max(1,(contentWidth-gap*(columns-1))/columns),unitHeight=columns===1?g.mosaicTileHeightPx:Math.min(g.mosaicTileHeightPx,unit*1.18),cells=[],occupied=new Set();
 const sculpted=columns===4&&nativeProfileOptions(product).projectMosaicStyle==='sculpted',widths=sculpted?[2,2,1,1,3,1,1,2]:[1,2,1,1,1,1,2,1],heights=sculpted?[2,1,1,2,1,1,1,1]:[1,2,1,1,2,1,2,1];
 const slots=product.controlLayout?validateNativeControlLayout(product.controlLayout).orders.projectMosaicSlots:NATIVE_CONTROL_DEFAULTS.orders.projectMosaicSlots;
 for(let i=0;i<count;i++){const slot=Number(slots[i].slice(4))-1,w=columns===1?1:Math.min(columns,widths[slot]),h=columns===1?1:heights[slot];let row=0,col=0;
  // Explicit vacancy check avoids any implicit browser grid reordering.
  for(row=0;row<32;row++){let found=false;for(col=0;col<=columns-w;col++){let free=true;for(let y=row;y<row+h;y++)for(let x=col;x<col+w;x++)if(occupied.has(y*columns+x))free=false;if(free){found=true;break}}if(found)break}
  for(let y=row;y<row+h;y++)for(let x=col;x<col+w;x++)occupied.add(y*columns+x);
  cells.push(Object.freeze({row,col,w,h,width:unit*w+gap*(w-1),height:unitHeight*h+gap*(h-1)}));
 }
 return Object.freeze({contentWidth,columns,gap,unit,unitHeight,rows:Math.max(0,...cells.map(c=>c.row+c.h)),cells:Object.freeze(cells)});
}
export function nativeCoverMetrics(product,width,height){
 const g=nativeGeometryValues(product);if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Invalid cover');
 const pad=Math.min(16,Math.max(5,g.cardPaddingPx*.7)),small=Math.min(width,height),size=Math.min(Math.max(24,small-2*pad),Math.max(24,small*g.mosaicCoverScalePct/100));
 return Object.freeze({pad,size,offset:Math.min(g.mosaicCoverOffsetPx,height*.11)});
}
