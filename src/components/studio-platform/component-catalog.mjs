/** Generic component recipes. Never sent to a product or treated as a published UI contract. */
const v=(id,label,description)=>Object.freeze({id,label,description});
const e=(id,category,label,description,variants)=>Object.freeze({id,category,label,description,variants:Object.freeze(variants)});
export const CATEGORIES=Object.freeze(['Navigation','Layout','Forms','Selection','Data display','Feedback','Visuals','Foundations']);
export const CATALOG=Object.freeze([
 e('navigation','Navigation','Navigation','Move between destinations in space-efficient, responsive patterns.',[
  v('sidebar','Sidebar','Persistent side links'),v('top','Top bar','Horizontal destinations'),v('rail','Icon rail','Compact icon-led choices'),v('dock','Bottom dock','Thumb-friendly destinations'),v('mega','Mega menu','Expandable grouped navigation'),v('breadcrumbs','Breadcrumbs','Hierarchical path'),v('split','Split menu','Primary and secondary regions'),v('segmented','Segmented','Short peer destinations')]),
 e('layout','Layout','Layout & grids','Compare content arrangements using the same three independent surfaces.',[
  v('stack','Stack','One-column rhythm'),v('columns','Three columns','Equal-width peers'),v('feature','Feature grid','Lead item spans columns'),v('split','Split','Two equal panels'),v('aside','Main + aside','Primary and secondary'),v('reverse','Aside + main','Leading context'),v('mosaic','Mosaic','Asymmetric tiled composition'),v('strip','Horizontal strip','Scrollable sequence')]),
 e('card','Layout','Cards & surfaces','See hierarchy, borders and elevation applied to actual selectable cards.',[
  v('outlined','Outlined','Visible border'),v('filled','Filled','Solid surface'),v('elevated','Elevated','Lift with shadow'),v('flat','Flat','Minimal separator'),v('accent','Accent','Color-led emphasis'),v('inset','Inset','Recessed surface'),v('glass','Glass','Translucent layer'),v('framed','Framed','Double edge')]),
 e('button','Forms','Buttons','Try button recipes with size, disabled and busy states.',[
  v('solid','Solid','High emphasis'),v('outline','Outline','Border emphasis'),v('soft','Soft','Low emphasis fill'),v('ghost','Ghost','No resting fill'),v('tonal','Tonal','Color tinted'),v('pill','Pill','Fully rounded'),v('raised','Raised','Elevated action'),v('split-border','Split border','Two-tone edge')]),
 e('input','Forms','Text inputs','Type and submit locally to inspect focus, error and helper states.',[
  v('outlined','Outlined','Clear boundary'),v('filled','Filled','Solid surface'),v('underline','Underline','Single bottom rule'),v('soft','Soft','Tinted fill'),v('inset','Inset','Recessed edge'),v('strong','Strong','High-contrast edge'),v('pill','Pill','Round field'),v('minimal','Minimal','Quiet boundary')]),
 e('selection','Selection','Selection controls','Use native, labeled inputs and stateful choices.',[
  v('checkbox','Checkbox','Select independent options'),v('radio','Radio group','One of several options'),v('switch','Switch','Binary setting'),v('chips','Choice chips','Multiple toggle choices'),v('segmented','Segmented','One mode at a time'),v('select','Select menu','Native select'),v('slider','Range slider','Bounded numeric choice'),v('stepper','Stepper','Increment or decrement')]),
 e('tabs','Selection','Tabs','Switch between content panels with eight visual presentations.',[
  v('underline','Underline','Active baseline'),v('pill','Pill','Rounded highlight'),v('segmented','Segmented','Shared track'),v('bordered','Bordered','Individual outlines'),v('solid','Solid','Filled active tab'),v('line-top','Top line','Selection stripe'),v('vertical','Vertical','Side panel listing'),v('raised','Raised','Elevated active item')]),
 e('data','Data display','Data presentations','Compare actual sortable/filterable synthetic design records.',[
  v('table','Table','Column headers'),v('striped','Striped table','Alternating rows'),v('compact','Dense table','Compact rows'),v('list','List','Item and details'),v('grid','Grid','Equal record cards'),v('kanban','Kanban','Grouped by status'),v('timeline','Timeline','Chronological list'),v('accordion','Accordion','Expandable record details')]),
 e('feedback','Feedback','Feedback & states','Inspect meaningful status states; trigger the feedback locally.',[
  v('info','Information','Neutral guidance'),v('success','Success','Positive confirmation'),v('warning','Warning','Caution without blocking'),v('error','Error','Actionable error'),v('toast','Toast','Short transient notice'),v('skeleton','Skeleton','Reserved loading shape'),v('spinner','Spinner','Indeterminate loading'),v('empty','Empty state','No matching items')]),
 e('overlay','Feedback','Overlays','Open a real focus-managed local dialog or panel.',[
  v('dialog','Dialog','Centered modal'),v('sheet','Right sheet','Trailing panel'),v('left','Left drawer','Leading panel'),v('bottom','Bottom sheet','Bottom-anchored'),v('fullscreen','Fullscreen','Focused editing surface'),v('confirm','Confirmation','Explicit decision')]),
 e('chart','Visuals','Charts','Visualize the same illustrative five values; no live statistics.',[
  v('bar','Bar','Compare categories'),v('line','Line','Sequence trend'),v('area','Area','Volume under trend'),v('donut','Donut','Part-to-whole'),v('horizontal','Horizontal bars','Readable labels'),v('sparkline','Sparkline','Compact trend'),v('heatmap','Heatmap','Relative intensity'),v('progress','Progress','Ratio against a scale')]),
 e('motion','Visuals','Motion & transitions','Replay a small, non-blocking transition. Reduced-motion settings apply.',[
  v('fade','Fade','Opacity only'),v('rise','Rise','Upward reveal'),v('slide','Slide','Lateral transition'),v('scale','Scale','Subtle expansion'),v('stagger','Stagger','Sequential entry'),v('pulse','Pulse','Single emphasis'),v('flip','Flip','Perspective flip'),v('spring','Spring','Soft settling')]),
 e('typography','Foundations','Typography','Inspect role-based type sizes and weights, including Jersey 15.',[
  v('display','Display','Jersey 15 heading'),v('heading','Heading','Readable section title'),v('subheading','Subheading','Supporting hierarchy'),v('body','Body','Comfortable reading'),v('compact','Compact','Dense labels'),v('mono','Monospace','Code or figures'),v('eyebrow','Eyebrow','Short uppercase label'),v('caption','Caption','Secondary note')]),
 e('icons','Foundations','Icon styles','Compare coherent icon treatments on the same licensed Lucide pictograms.',[
  v('outline','Outline','Fine outlined glyph'),v('bold','Bold stroke','Heavier strokes'),v('filled','Filled','Solid closed silhouettes'),v('duotone','Duotone','Tinted fill and outline'),v('rounded','Rounded','Soft stroke ends'),v('square','Square','Squared stroke ends'),v('badge','Badge','Round icon backing'),v('tile','Tile','Framed square backing')]),
 e('spacing','Foundations','Spacing scale','Inspect eight consistent gap tokens between real elements.',[
  v('space-4','4 px','Micro'),v('space-8','8 px','Tight'),v('space-12','12 px','Compact'),v('space-16','16 px','Default'),v('space-20','20 px','Relaxed'),v('space-24','24 px','Comfortable'),v('space-32','32 px','Section'),v('space-48','48 px','Generous')])
]);
export const TOTAL_VARIANTS=CATALOG.reduce((n,e)=>n+e.variants.length,0);
export const defaultRecipes=()=>Object.fromEntries(CATALOG.map(e=>[e.id,e.variants[0].id]));
export function filterCatalog(query='',category='All'){
 const q=String(query).trim().toLowerCase().slice(0,120);
 return CATALOG.filter(e=>(category==='All'||category===e.category)&&(!q||[e.label,e.description,e.category,...e.variants.flatMap(v=>[v.label,v.description])].some(s=>s.toLowerCase().includes(q))));
}
export function createRecipe(id,variant){
 const entry=CATALOG.find(e=>e.id===id);
 if(!entry?.variants.some(v=>v.id===variant))throw Error('Unknown component recipe');
 return Object.freeze({schemaVersion:1,kind:'anithix-component-recipe',component:id,variant});
}

/** Curated local kits. Each recipe is independently overrideable. */
export const BUNDLES=Object.freeze([
 Object.freeze({id:'calm',label:'Calm studio',description:'Clear hierarchy, subtle edges and a readable interface.',recipes:Object.freeze({...defaultRecipes(),layout:'feature',card:'outlined',button:'solid',tabs:'underline',motion:'fade',spacing:'space-16',icons:'outline'})}),
 Object.freeze({id:'operations',label:'Compact operations',description:'Efficient information density and quiet controls.',recipes:Object.freeze({...defaultRecipes(),navigation:'rail',layout:'columns',card:'flat',button:'soft',input:'minimal',selection:'chips',tabs:'segmented',data:'compact',feedback:'toast',overlay:'sheet',chart:'sparkline',motion:'rise',typography:'compact',spacing:'space-8',icons:'bold'})}),
 Object.freeze({id:'creator',label:'Expressive creator',description:'Focused media, tactile surfaces and restrained motion.',recipes:Object.freeze({...defaultRecipes(),navigation:'dock',layout:'mosaic',card:'glass',button:'pill',input:'soft',selection:'chips',tabs:'pill',data:'grid',feedback:'success',overlay:'bottom',chart:'donut',motion:'stagger',typography:'display',spacing:'space-24',icons:'duotone'})}),
 Object.freeze({id:'publication',label:'Editorial publication',description:'An expressive reading rhythm, quiet controls and structured stories.',recipes:Object.freeze({...defaultRecipes(),navigation:'top',layout:'aside',card:'flat',button:'outline',input:'underline',selection:'radio',tabs:'line-top',data:'timeline',feedback:'info',overlay:'dialog',chart:'line',motion:'fade',typography:'heading',spacing:'space-32',icons:'outline'})}),
 Object.freeze({id:'commerce',label:'Product gallery',description:'Distinctive product cards and focused actions.',recipes:Object.freeze({...defaultRecipes(),navigation:'mega',layout:'mosaic',card:'elevated',button:'raised',input:'soft',selection:'chips',tabs:'pill',data:'grid',feedback:'success',chart:'bar',motion:'scale',typography:'subheading',spacing:'space-20',icons:'duotone',overlay:'sheet'})}),
 Object.freeze({id:'technical',label:'Technical console',description:'Minimal borders, readable data, restrained motion.',recipes:Object.freeze({...defaultRecipes(),navigation:'rail',layout:'split',card:'framed',button:'split-border',input:'strong',selection:'select',tabs:'bordered',data:'striped',feedback:'warning',overlay:'fullscreen',chart:'heatmap',motion:'fade',typography:'mono',spacing:'space-12',icons:'square'})}),
 Object.freeze({id:'portfolio',label:'Portfolio showcase',description:'Spacious imagery, tactile actions and creative hierarchy.',recipes:Object.freeze({...defaultRecipes(),navigation:'dock',layout:'strip',card:'glass',button:'tonal',input:'pill',selection:'segmented',tabs:'raised',data:'grid',feedback:'empty',overlay:'bottom',chart:'donut',motion:'spring',typography:'display',spacing:'space-48',icons:'badge'})}),
 Object.freeze({id:'utility',label:'Everyday utility',description:'Accessible, familiar controls and simple navigation.',recipes:Object.freeze({...defaultRecipes(),navigation:'sidebar',layout:'stack',card:'filled',button:'solid',input:'outlined',selection:'checkbox',tabs:'underline',data:'list',feedback:'toast',overlay:'confirm',chart:'progress',motion:'rise',typography:'body',spacing:'space-16',icons:'rounded'})}),
 Object.freeze({id:'analytics',label:'Analytics desk',description:'Structured metrics, dense tables and dashboard focus.',recipes:Object.freeze({...defaultRecipes(),navigation:'split',layout:'feature',card:'inset',button:'soft',input:'filled',selection:'slider',tabs:'vertical',data:'table',feedback:'skeleton',overlay:'sheet',chart:'horizontal',motion:'slide',typography:'caption',spacing:'space-8',icons:'tile'})})
]);
export function createBundleRecipe(values){
 if(!values||typeof values!=='object'||Array.isArray(values)||Object.keys(values).length!==CATALOG.length)throw Error('Invalid bundle');
 const recipes={};for(const e of CATALOG){if(!Object.hasOwn(values,e.id))throw Error('Missing component recipe');recipes[e.id]=createRecipe(e.id,values[e.id]).variant;}
 return Object.freeze({schemaVersion:1,kind:'anithix-component-bundle',recipes:Object.freeze(recipes)});
}
