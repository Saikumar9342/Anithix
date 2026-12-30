/** Bounded, serializable screen composition. No scripts, credentials, HTML or network calls. */
const entry=(id,label,group,variants,title,detail,span)=>Object.freeze({id,label,group,variants:Object.freeze(variants),title,detail,span});
export const BLOCKS=Object.freeze([
 entry('heading','Heading','Content',['display','heading','eyebrow'],'Screen title','',12),
 entry('text','Paragraph','Content',['body','caption','mono'],'A short introduction','Write clear information here.',12),
 entry('image','Image placeholder','Content',['wide','square','portrait'],'Visual area','Choose media in your own app.',6),
 entry('badge','Badge','Content',['subtle','outline','solid'],'New','',3),
 entry('button','Button','Controls',['solid','outline','ghost','pill'],'Continue','',4),
 entry('input','Text input','Controls',['outline','filled','underline'],'Name','Enter a value',6),
 entry('select','Select','Controls',['outline','filled','pill'],'Category','Choose an option',6),
 entry('checkbox','Checkbox','Controls',['standard','card','inline'],'Accept terms','',6),
 entry('switch','Switch','Controls',['standard','card','inline'],'Notifications','',6),
 entry('tabs','Tabs','Navigation',['underline','pill','segmented'],'Overview','Details, activity',12),
 entry('navigation','Navigation','Navigation',['top','rail','sidebar','dock'],'Workspace','Home, library, settings',12),
 entry('metric','Metric','Data',['outline','solid','minimal'],'Total items','128',4),
 entry('chart','Chart','Data',['bar','line','donut','progress'],'Activity','Example values',8),
 entry('table','Table','Data',['standard','compact','striped'],'Records','Example data',12),
 entry('list','List','Data',['rows','cards','timeline'],'Recent items','Example data',6),
 entry('card','Card','Surfaces',['outline','filled','elevated','flat'],'Summary','Write a short description.',6),
 entry('alert','Notice','Surfaces',['info','success','warning','error'],'Information','Provide useful context.',12),
 entry('divider','Divider','Surfaces',['solid','dashed','subtle'],'Separator','',12),
 entry('spacer','Spacer','Surfaces',['small','medium','large'],'Space','',12),
 entry('avatar','Avatar','Content',['circle','square','initials'],'Team member','AK',3)
]);
export const SPANS=Object.freeze([3,4,6,8,9,12]);
export const HEIGHTS=Object.freeze([0,96,144,192,256,320]);
export const findBlock=id=>BLOCKS.find(b=>b.id===id);
const nonempty=(v,max)=>typeof v==='string'&&v.length>0&&v.length<=max;
const safeText=(v,max)=>typeof v==='string'&&v.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v);
const idOk=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9-]{0,63}$/.test(v);
const keys=(v,allowed)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===allowed.length&&allowed.every(k=>Object.hasOwn(v,k));
const ids=new Set(['atom','orbis','graviton','lumen','forge','univault','pulse']);
export function validateComposition(value){
 if(!keys(value,['schemaVersion','kind','product','pages'])||value.schemaVersion!==1||value.kind!=='anithix-screen-composition'||!ids.has(value.product)||!Array.isArray(value.pages)||!value.pages.length||value.pages.length>12)throw Error('Choose a valid Anithix screen composition.');
 const pageIds=new Set(),blockIds=new Set();let total=0;
 for(const p of value.pages){
  if(!keys(p,['id','name','gap','blocks'])||!idOk(p.id)||pageIds.has(p.id)||!nonempty(p.name,60)||!safeText(p.name,60)||![8,12,16,20,24,32].includes(p.gap)||!Array.isArray(p.blocks)||p.blocks.length>60)throw Error('Invalid screen.');
  pageIds.add(p.id);total+=p.blocks.length;if(total>240)throw Error('Composition is too large.');
  for(const b of p.blocks){
   const def=findBlock(b?.type);
   if(!keys(b,['id','type','variant','title','detail','span','height','align','action','target'])||!def||!idOk(b.id)||blockIds.has(b.id)||!def.variants.includes(b.variant)||!safeText(b.title,100)||!safeText(b.detail,500)||!SPANS.includes(b.span)||!HEIGHTS.includes(b.height)||!['left','center','right'].includes(b.align)||!['none','toast','navigate'].includes(b.action)||typeof b.target!=='string'||b.target.length>64||(b.type!=='button'&&b.action!=='none')||(b.action!=='navigate'&&b.target!==''))throw Error('Invalid component configuration.');
   blockIds.add(b.id);
  }
 }
 for(const p of value.pages)for(const b of p.blocks)if(b.action==='navigate'&&!pageIds.has(b.target))throw Error('Choose an existing destination screen.');
 return structuredClone(value);
}
export const blankComposition=product=>validateComposition({schemaVersion:1,kind:'anithix-screen-composition',product,pages:[{id:'screen-1',name:'Untitled screen',gap:16,blocks:[]}]});
export function makeBlock(type,id){
 const def=findBlock(type);if(!def||!idOk(id))throw Error('Unsupported component.');
 return {id,type,variant:def.variants[0],title:def.title,detail:def.detail,span:def.span,height:0,align:'left',action:'none',target:''};
}
export function addBlock(doc,pageId,block,beforeId){
 const next=structuredClone(doc),page=next.pages.find(p=>p.id===pageId);if(!page)throw Error('Screen not found.');
 const index=beforeId?page.blocks.findIndex(b=>b.id===beforeId):-1;
 page.blocks.splice(index<0?page.blocks.length:index,0,block);return validateComposition(next);
}
export function moveBlock(doc,pageId,id,beforeId){
 const next=structuredClone(doc),page=next.pages.find(p=>p.id===pageId);if(!page)throw Error('Screen not found.');
 if(id===beforeId)return validateComposition(next);
 const i=page.blocks.findIndex(b=>b.id===id);if(i<0)throw Error('Component not found.');
 const [block]=page.blocks.splice(i,1),j=beforeId?page.blocks.findIndex(b=>b.id===beforeId):-1;
 page.blocks.splice(j<0?page.blocks.length:j,0,block);return validateComposition(next);
}
export function patchBlock(doc,pageId,id,patch){
 const next=structuredClone(doc),page=next.pages.find(p=>p.id===pageId),i=page?.blocks.findIndex(b=>b.id===id)??-1;
 if(!page||i<0)throw Error('Component not found.');
 page.blocks[i]={...page.blocks[i],...patch,id,type:page.blocks[i].type};return validateComposition(next);
}
export function removeBlock(doc,pageId,id){
 const next=structuredClone(doc),page=next.pages.find(p=>p.id===pageId);if(!page)throw Error('Screen not found.');
 page.blocks=page.blocks.filter(b=>b.id!==id);return validateComposition(next);
}
export function removePage(doc,id){
 if(doc.pages.length===1)throw Error('Keep at least one screen.');
 const next=structuredClone(doc);next.pages=next.pages.filter(p=>p.id!==id);
 for(const p of next.pages)for(const b of p.blocks)if(b.target===id){b.action='none';b.target=''}
 return validateComposition(next);
}
export const STARTERS=Object.freeze([
 {id:'overview',label:'Overview',description:'Metrics, chart and records',blocks:['heading','metric','metric','metric','chart','list','table']},
 {id:'form',label:'Form',description:'A guided form and action',blocks:['heading','text','input','input','select','checkbox','button']},
 {id:'mobile',label:'Mobile flow',description:'Compact content and navigation',blocks:['heading','card','list','button','navigation']},
 {id:'editorial',label:'Editorial',description:'Image-led page and content',blocks:['heading','image','text','card','button']}
]);
