import {validateComposition,findBlock} from "../../components/studio-platform/builder-model.mjs";
import {validate,capabilityManifest} from "./contract.mjs";
const supported=new Set(["heading","text","metric","table","input","button","alert","card"]);
export function compileComposition(source,mappings={},version=1) {
 return compileWithManifest(source,mappings,capabilityManifest(version));
}
export function compileWithManifest(source,mappings,manifest) {
 const version=manifest.version;
 const d=validateComposition(source);
 if(d.product!==manifest.product)throw Error("Choose the matching product runtime.");
 return validate({schemaVersion:1,kind:"anithix-runtime-composition",product:d.product,capabilityVersion:version,pages:d.pages.map(p=>{
  const fields=[],workflows=[];
  const blocks=p.blocks.map(b=>{
   if(!supported.has(b.type))throw Error("Component not yet supported: "+b.type);if(b.variant!==findBlock(b.type).variants[0]||b.height!==0||b.align!=="left")throw Error("Runtime v1 supports only default variant, automatic height and left alignment for "+b.title);
   const m=Object.hasOwn(mappings,b.id)?mappings[b.id]:{};
   const out={id:b.id,type:b.type,title:b.title,span:b.span,detail:b.detail,binding:null,condition:null,target:""};
   if(b.type==="metric"||b.type==="table"){
    if(!Object.hasOwn(manifest.queries,m.query))throw Error("Choose a registered data source for "+b.title);
    out.binding={query:m.query,fields:m.fields||[]};
   } else if(b.type==="input"){
    fields.push({id:b.id,label:b.title||"Input",required:m.required??true,min:m.min??1,max:m.max??100});out.target=b.id;
   } else if(b.type==="button"){if(m.screen&&(version!==2||!manifest.screens.includes(m.screen)||m.query||b.action!=="none"))throw Error("Choose exactly one approved workflow target for "+b.title);if(b.action==="none"&&!m.query&&!m.screen)throw Error("Choose a workflow for "+b.title);if(version===2&&b.action!=="none"&&m.query)throw Error("Choose exactly one workflow target for "+b.title);
    const work=m.screen?[{id:"open",type:"open-screen",arg:m.screen,next:null,condition:null,otherwise:null}]:b.action==="navigate"?[{id:"navigate",type:"navigate",arg:b.target,next:null,condition:null,otherwise:null}]:m.query?[{id:"refresh",type:"refresh",arg:m.query,next:"done",condition:null,otherwise:null},{id:"done",type:"notice",arg:"Refreshed",next:null,condition:null,otherwise:null}]:[{id:"done",type:"notice",arg:b.detail||"Validated",next:null,condition:null,otherwise:null}];
    workflows.push({id:b.id,entry:"validate",steps:[{id:"validate",type:"validate",arg:"",next:work[0].id,condition:null,otherwise:null},...work]});out.target=b.id;
   } else if(b.type==="alert"&&m.conditionField){out.condition={field:m.conditionField,op:"equals",value:m.conditionValue??""};}
   return out;
  });return {id:p.id,name:p.name,gap:p.gap,fields,blocks,workflows};
 })},manifest);
}
