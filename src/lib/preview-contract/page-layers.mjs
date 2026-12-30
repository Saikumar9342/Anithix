/** Only fixed route and layer identifiers cross the trusted preview bridge. */
export const PAGE_LAYERS='ANITHIX_ORBIS_PAGE_LAYERS';
export const LAYER_SELECT='ANITHIX_ORBIS_LAYER_SELECT';
export const LAYER_SELECTED='ANITHIX_ORBIS_LAYER_SELECTED';
export const STUDIO_ORIGIN='https://studio.anithix.com',ORDINARY_ORIGIN='https://orbis.anithix.com';
const L=(id,title,selector,detail)=>Object.freeze({id,title,selector,detail});
const mark=id=>'[data-orbis-preview-layer="'+id+'"]';
const own=(id,title,detail)=>L(id,title,mark(id),detail);
const slot=(id,title,detail)=>L(id,title,'[data-orbis-layout-slot="'+id+'"]',detail);
const heading=L('heading','Page heading','.workspace-heading','Page title and help');
const defs={
 dashboard:{path:'/',title:'Dashboard',layers:[L('heading','Dashboard heading','.studio-workspace-head','Title and refresh'),slot('launch','Create content','Creator actions and onboarding'),slot('metrics','Workspace metrics','Pending, published and account totals'),slot('content','Content and activity','Library and activity region'),slot('pipeline','Content pipeline','Post status breakdown'),slot('accounts','Connected accounts','Linked accounts'),slot('publication','Latest publication','Publication history'),slot('formats','Content formats','Formats of actual records')]},
 posts:{path:'/posts',title:'Posts',layers:[L('heading','Page heading','.studio-library-title','Title and summary'),L('actions','Post actions','.studio-library-actions','Refresh, view and draft actions'),L('refresh','Refresh posts','[aria-label="Refresh posts"]','Reload posts'),L('grid-button','Grid view','[aria-label="Grid view"]','Select grid display'),L('list-button','List view','[aria-label="List view"]','Select list display'),L('select-drafts','Select drafts','.studio-select-drafts','Selection control'),L('write-post','Write post','.studio-write-post','Draft creation button'),L('filters','Status filters','.studio-library-controlbar > :first-child','Post status selection'),L('search','Search and filters','.studio-library-tools','Search and filter controls'),L('search-input','Search posts','input[aria-label="Search this page"]','Current page search field'),L('filter-button','Filters button','.studio-filter-toggle','Open filter controls'),...['all','generating','draft','published','failed'].map(id=>L('status-'+id,id==='draft'?'Pending tab':id[0].toUpperCase()+id.slice(1)+' tab','[data-orbis-post-status="'+id+'"]','Status filter button')),L('extra-filters','Expanded filters','.studio-compact-filters','Platform and format filters'),L('library','Post library','.studio-library-main','Actual post cards, list or empty state'),L('inspector','Selected post preview','.studio-post-inspector','Review selected media')]},
 calendar:{path:'/calendar',title:'Calendar',layers:[heading,L('calendar-toolbar','Month controls','.workspace-calendar .workspace-toolbar','Select calendar month'),L('calendar','Calendar content','.workspace-calendar','Actual dated post records'),L('month-grid','Monthly grid','.editorial-calendar-board','Calendar date grid'),L('month-list','Dated records','.workspace-calendar .workspace-rows','Actual list of posts')]},
 planner:{path:'/planner',title:'Content Planner',layers:[heading,own('ideas','Idea Studio','Explore creative concepts'),L('themes','Draft themes','.draft-themes','Story and motivation inputs'),own('next-drafts','From themes to drafts','Open the review and agent workspace'),own('campaign-header','Campaign heading','Campaign planner title'),own('campaign-steps','Campaign steps','Progress through brief and plan'),own('campaign-brief','Campaign brief','Campaign form'),own('campaign-schedule','Schedule','Delivery and platform form')]},
 brand:{path:'/brand',title:'Brand Studio',layers:[heading,own('writing-reference','Writing reference','Current writing direction'),own('saved-brand','Saved brand voice','Brand voice availability and planner link')]},
 music:{path:'/music',title:'Music Library',layers:[heading,own('music-library','Music library','Current music library controls or availability')]},
 workflows:{path:'/workflows',title:'Workflows',layers:[heading,own('workflow-plan','Plan','Planning stage'),own('workflow-draft','Draft','Drafting stage'),own('workflow-review','Review','Review stage'),own('workflow-publishing','Publishing status','Publishing policy')]},
 analytics:{path:'/analytics',title:'Analytics',layers:[heading,L('metrics','Workspace metrics','.studio-analytics-metrics','Actual library totals'),L('breakdown','Post breakdown','[aria-label="Post breakdown"]','Breakdown and grouping filters'),own('social-insights','Social account insights','Provider reporting availability')]},
 agents:{path:'/agent-team',title:'Agent Team',layers:[heading,own('story-agent','Storytelling agent','Storytelling role'),own('motivation-agent','Motivation agent','Motivation role'),own('agent-planner','Plan your next drafts','Agent theme planning link')]},
 settings:{path:'/settings',title:'Settings',layers:[heading,L('tabs','Settings sections','.settings-tabs','Workspace settings tabs'),own('settings-content','Current settings panel','Active settings content')]},
};
const SHARED_LAYERS=Object.freeze([
 L('shell-brand','Product brand','.sidebar-brand .orbis-brand-lockup, .ui-nav-brand','Product mark and wordmark'),
 L('shell-collapse','Collapse sidebar button','.sidebar-collapse-toggle','Desktop navigation collapse control'),
 L('shell-navigation','Main navigation','.sidebar-nav, .ui-config-nav nav','Navigation destinations'),
 L('shell-mobile-menu','Mobile menu button','.topbar-mobile-toggle','Open mobile navigation'),
 L('shell-theme','Theme control','.sidebar-theme, .ui-nav-account button[aria-label^="Switch to "]','Application theme switch'),
 L('shell-quick-find','Quick find','[aria-label="Quick find"], .topbar-search','Search workspace'),
 L('shell-topbar','Top bar','.topbar','Application header'),L('shell-breadcrumb','Breadcrumb','.topbar-path','Current navigation path'),L('shell-new-draft','New draft button','.topbar-new-draft','Create a new draft'),L('shell-close','Close mobile navigation','.sidebar-close','Close the mobile drawer'),L('shell-account','Account control','.sidebar-footer, .ui-nav-account','Profile and account actions'),
 ...Object.entries(defs).map(([id,v])=>L('shell-nav-'+id,v.title+' navigation link','.sidebar-nav a[href="'+v.path+'"], .ui-config-nav a[href="'+v.path+'"]','Navigation destination')),

]);
export const LAYER_PAGES=Object.freeze(Object.fromEntries(Object.entries(defs).map(([id,x])=>[id,Object.freeze({...x,layers:Object.freeze([...x.layers,...SHARED_LAYERS])})])));
export const pageForPath=path=>Object.keys(LAYER_PAGES).find(id=>LAYER_PAGES[id].path===path)??null;
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v))&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const nOk=n=>typeof n==='string'&&/^[0-9a-f]{32}$/.test(n);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const base=['type','schemaVersion','nonce','productId'];
function idsFor(page){return Object.hasOwn(LAYER_PAGES,page)?LAYER_PAGES[page].layers.map(l=>l.id):null}
function validPage(page,revision,layers){const ids=idsFor(page);return !!ids&&positive(revision)&&Array.isArray(layers)&&layers.length<=ids.length&&new Set(layers).size===layers.length&&layers.every(id=>ids.includes(id))}
function envelope(type,nonce){if(!nOk(nonce))throw Error('Invalid layer session');return {type,schemaVersion:1,nonce,productId:'orbis'}}
function validEnvelope(e,source,origin,nonce,type,fields){const v=e?.data;return !!source&&e.source===source&&e.origin===origin&&nOk(nonce)&&exact(v,[...base,...fields])&&v.type===type&&v.schemaVersion===1&&v.productId==='orbis'&&v.nonce===nonce}
export function pageLayers(nonce,page,revision,layers){if(!validPage(page,revision,layers))throw Error('Invalid page layers');return {...envelope(PAGE_LAYERS,nonce),page,revision,layers:[...layers]}}
export function readPageLayers(event,frame,nonce,previous=0){if(!validEnvelope(event,frame,ORDINARY_ORIGIN,nonce,PAGE_LAYERS,['page','revision','layers']))return null;const {page,revision,layers}=event.data;return validPage(page,revision,layers)&&revision>previous?Object.freeze({page,revision,layers:Object.freeze([...layers])}):null}
function validSelection(page,revision,id,requestId){const ids=idsFor(page);return !!ids&&positive(revision)&&positive(requestId)&&(id===null||ids.includes(id))}
export function layerSelect(nonce,page,revision,id,requestId,offset=0){if(!Number.isInteger(offset)||offset<0||offset>48)throw Error('Invalid collapse button offset');if(!validSelection(page,revision,id,requestId))throw Error('Invalid selected layer');return {...envelope(LAYER_SELECT,nonce),page,revision,id,requestId,offset}}
export function readLayerSelect(event,parent,nonce,current,previous=0){if(!current||!validEnvelope(event,parent,STUDIO_ORIGIN,nonce,LAYER_SELECT,['page','revision','id','requestId','offset']))return null;const {page,revision,id,requestId,offset}=event.data;return Number.isInteger(offset)&&offset>=0&&offset<=48&&validSelection(page,revision,id,requestId)&&page===current.page&&revision===current.revision&&requestId>previous&&(id===null||current.layers.includes(id))?{page,revision,id,requestId,offset}:null}
export function layerSelected(nonce,selection){const {page,revision,id,requestId}=selection;if(!validSelection(page,revision,id,requestId))throw Error('Invalid selection acknowledgement');return {...envelope(LAYER_SELECTED,nonce),page,revision,id,requestId}}
export function readLayerSelected(event,frame,nonce,pending){if(!pending||!validEnvelope(event,frame,ORDINARY_ORIGIN,nonce,LAYER_SELECTED,['page','revision','id','requestId']))return false;const {page,revision,id,requestId}=event.data;return validSelection(page,revision,id,requestId)&&page===pending.page&&revision===pending.revision&&id===pending.id&&requestId===pending.requestId}
