// Studio-owned finite, data-only design recipes. Existing runtime contracts remain unchanged.
import {accessibleOnColor} from '../../lib/brand-contract/brand-consumer.mjs';
import {validateDesignProduct} from '../../lib/design-contract/design-consumer.mjs';
import {validateNativeProduct} from '../../lib/design-contract/native-consumer.mjs';
const web=(id,label,description,colors,radiusPx,spacePx,fontFamily='system',motion='standard')=>Object.freeze({id,label,description,colors:Object.freeze(colors),radiusPx,spacePx,fontFamily,motion});
export const WEB_STYLE_RECIPES=Object.freeze([
 web('atelier','Champagne atelier','Warm gold, ink and soft edges.',['#161616','#22221F','#DEB669','#C8B99E','#33312C','#48443C'],14,18),
 web('porcelain','Porcelain','Warm neutral surfaces with a cobalt accent.',['#F3ECE7','#FFF9F4','#3448C5','#F3BF9D','#E7DCD4','#CEC0B6'],24,20),
 web('midnight','Midnight cobalt','Ink-blue surfaces and electric cobalt.',['#101522','#1B2435','#566CF2','#8BB8FF','#293449','#354763'],18,18),
 web('editorial','Editorial paper','Ivory, burgundy and sharp detail.',['#FBF5E9','#FFFFFF','#83383C','#D99B5A','#ECE1D1','#C8B7AA'],4,20),
 web('forest','Forest studio','Evergreen, muted mint and grounded corners.',['#152A23','#203D30','#96D7B2','#E8CD82','#305342','#416253'],16,16),
 web('arctic','Arctic glass','Cool whites, slate and ice blue.',['#EEF4FA','#FFFFFF','#22548C','#A7D7EB','#DDE8F3','#B8C9D9'],22,20),
 web('violet','Violet hour','Deep plum and a luminous lavender accent.',['#201727','#2F243A','#CAA9F5','#F5B9C6','#432F50','#624976'],20,16),
 web('graphite','Graphite mono','Neutral, squared and quietly technical.',['#171717','#252525','#D6D6D6','#AAA9A7','#353535','#595959'],6,12),
 web('terracotta','Terracotta','Soft sand, warm clay and generous rhythm.',['#F7EEE2','#FFFAF3','#A44C30','#DBA168','#EAD9C8','#C9A88F'],20,24),
 web('precision','Precision','High contrast, compact forms and reduced motion.',['#0E1116','#1A2029','#F8D04F','#7CC9DD','#333D4B','#526174'],8,10,'system','reduced'),
 web('retro','Pixel studio','Graphic type with hard edges and bright accent.',['#151522','#22223A','#9BFFCE','#F8C76E','#36364E','#5D5D7B'],2,14,'jersey-15'),
 web('linen','Linen','Soft light neutrals, evergreen and accessible accents.',['#F6F4EE','#FFFFFF','#28664F','#D5B67B','#E8E4DA','#C2BEB2'],12,24)
]);
export function applyWebStyleRecipe(product,id){
 const r=WEB_STYLE_RECIPES.find(v=>v.id===id);if(!r)throw Error('Unknown web style recipe');
 const [background,surface,primary,accent,muted,border]=r.colors;
 return validateDesignProduct({preset:product.preset,tokens:{...product.tokens,background,foreground:accessibleOnColor(background),surface,surfaceForeground:accessibleOnColor(surface),primary,primaryForeground:accessibleOnColor(primary),accent,accentForeground:accessibleOnColor(accent),muted,mutedForeground:accessibleOnColor(muted),border,radiusPx:r.radiusPx,spacePx:r.spacePx,fontFamily:r.fontFamily,motion:r.motion}});
}
const native=(id,label,description,patch,geometry)=>Object.freeze({id,label,description,patch:Object.freeze(patch),geometry:Object.freeze(geometry)});
export const NATIVE_STYLE_RECIPES=Object.freeze([
 native('object-gallery','Object gallery','Sculpted gallery, glass dock and large objects.',{cardShape:'notched',navStyle:'pill',thumbShape:'rounded',dockStyle:'frosted',workspaceStyle:'object-gallery',projectMosaicStyle:'sculpted',motionDurationMs:220},{cardRadiusPx:28,buttonRadiusPx:28,fieldRadiusPx:18,contentInsetPx:16,sectionGapPx:18,rowGapPx:10,mosaicGapPx:10,navHeightPx:58}),
 native('soft-orbit','Soft orbit','Rounded surfaces, round thumbnails and connected dock.',{cardShape:'squircle',navStyle:'connected',thumbShape:'circle',dockStyle:'frosted',motionDurationMs:240},{cardRadiusPx:32,buttonRadiusPx:32,fieldRadiusPx:24,contentInsetPx:18,sectionGapPx:20,rowGapPx:10,navHeightPx:64,navButtonDiameterPx:52}),
 native('editorial','Editorial','Spacious cards, simple surfaces and structured composition.',{cardShape:'rounded',navStyle:'bar',thumbShape:'rounded',workspaceStyle:'editorial',projectMosaicStyle:'classic',dockStyle:'standard',motionDurationMs:180},{cardRadiusPx:14,buttonRadiusPx:14,fieldRadiusPx:12,contentInsetPx:24,sectionGapPx:24,rowGapPx:12,navHeightPx:60}),
 native('precision','Precision grid','Squared surfaces, crisp inputs and tighter spacing.',{cardShape:'square',navStyle:'bar',thumbShape:'square',dockStyle:'standard',workspaceStyle:'editorial',projectMosaicStyle:'classic',motionDurationMs:140},{cardRadiusPx:0,buttonRadiusPx:6,fieldRadiusPx:6,contentInsetPx:12,sectionGapPx:12,rowGapPx:6,mosaicGapPx:6,navHeightPx:56}),
 native('tactile','Tactile','Generous corner treatments and oversized touch targets.',{cardShape:'squircle',navStyle:'pill',thumbShape:'rounded',dockStyle:'standard',motionDurationMs:260},{cardRadiusPx:40,buttonRadiusPx:36,fieldRadiusPx:24,contentInsetPx:20,sectionGapPx:24,rowGapPx:14,navHeightPx:72,navButtonDiameterPx:58,toolbarIconPx:32}),
 native('compact','Compact collection','Small gaps, compact cards and simple dock.',{cardShape:'rounded',navStyle:'bar',thumbShape:'rounded',projectMosaicStyle:'classic',motionDurationMs:120},{cardRadiusPx:12,buttonRadiusPx:12,fieldRadiusPx:10,contentInsetPx:10,sectionGapPx:8,rowGapPx:6,mosaicGapPx:6,navHeightPx:52,navButtonDiameterPx:44}),
 native('gallery','Immersive gallery','Oversized project tiles and large cover artwork.',{cardShape:'notched',navStyle:'connected',thumbShape:'rounded',workspaceStyle:'object-gallery',projectMosaicStyle:'sculpted',dockStyle:'frosted',motionDurationMs:280},{cardRadiusPx:32,cardNotchPx:44,mosaicHeroHeightPx:300,mosaicTileHeightPx:205,mosaicCoverScalePct:95,mosaicGapPx:14,contentInsetPx:14,sectionGapPx:20,navHeightPx:62}),
 native('quiet','Quiet motion','Comfortable spacing and no transition delay.',{cardShape:'rounded',navStyle:'pill',thumbShape:'rounded',dockStyle:'standard',motionDurationMs:0},{cardRadiusPx:20,buttonRadiusPx:20,fieldRadiusPx:14,contentInsetPx:20,sectionGapPx:20,rowGapPx:12,navHeightPx:64}),
 native('minimal','Minimal system','Simple outline, small corners and conventional navigation.',{cardShape:'rounded',navStyle:'bar',thumbShape:'square',dockStyle:'standard',motionDurationMs:160},{cardRadiusPx:8,buttonRadiusPx:8,fieldRadiusPx:8,contentInsetPx:16,sectionGapPx:16,rowGapPx:8,navHeightPx:56}),
 native('sculpture','Sculpture','Asymmetric cards, soft fields and spacious composition.',{cardShape:'notched',navStyle:'pill',thumbShape:'circle',workspaceStyle:'object-gallery',projectMosaicStyle:'sculpted',dockStyle:'frosted',motionDurationMs:300},{cardRadiusPx:36,cardNotchPx:48,buttonRadiusPx:40,fieldRadiusPx:22,mosaicGapPx:20,mosaicTileHeightPx:184,contentInsetPx:24,sectionGapPx:24,navHeightPx:68})
]);
export function applyNativeStyleRecipe(product,id){
 const r=NATIVE_STYLE_RECIPES.find(v=>v.id===id);if(!r)throw Error('Unknown native style recipe');
 return validateNativeProduct({...product,...r.patch,geometry:{...product.geometry,...r.geometry}});
}
