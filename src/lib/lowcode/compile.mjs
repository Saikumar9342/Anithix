import {validateComposition,findBlock} from "../../components/studio-platform/builder-model.mjs";
import {validate,manifest} from "./contract.mjs";
const supported=new Set(["heading","text","metric","table","input","button","alert","card"]);
export function compileComposition(source,mappings={}) {
 const d=validateComposition(source);
 if(d.product!=="orbis")throw Error("Only Orbis capability v1 is registered.");
 return validate({schemaVersion:1,kind:"anithix-runtime-composition",product:d.product,capabilityVersion:1,pages:d.pages.map(p=>{
  const fields=[],workflows=[];
  const blocks=p.blocks.map(b=>{
   if(!supported.has(b.type))throw Error("Component not yet supported: "+b.type);if(b.variant!==findBlock(b.type).variants[0]||b.height!==0||b.align!=="left")throw Error("Runtime v1 supports only default variant, automatic height and left alignment for "+b.title);
   const m=Object.hasOwn(mappings,b.id)?mappings[b.id]:{};
   const out={id:b.id,type:b.type,title:b.title,span:b.span,detail:b.detail,binding:null,condition:null,target:""};
   if(b.type==="metric"||b.type==="table"){
    if(!Object.hasOwn(manifest.queries,m.query))throw Error("Choose a registered data source for "+b.title);
    out.binding={query:m.query,fields:m.fields||[]};
   } else if(b.type==="input"){
    fields.push({id:b.id,label:b.title||"Input",required:true,min:m.min??1,max:100});out.target=b.id;
   } else if(b.type==="button"){if(b.action==="none"&&!m.query)throw Error("Choose a workflow for "+b.title);
    const work=b.action==="navigate"?[{id:"navigate",type:"navigate",arg:b.target,next:null,condition:null,otherwise:null}]:m.query?[{id:"refresh",type:"refresh",arg:m.query,next:"done",condition:null,otherwise:null},{id:"done",type:"notice",arg:"Refreshed",next:null,condition:null,otherwise:null}]:[{id:"done",type:"notice",arg:b.detail||"Validated",next:null,condition:null,otherwise:null}];
    workflows.push({id:b.id,entry:"validate",steps:[{id:"validate",type:"validate",arg:"",next:work[0].id,condition:null,otherwise:null},...work]});out.target=b.id;
   } else if(b.type==="alert"&&m.conditionField){out.condition={field:m.conditionField,op:"equals",value:m.conditionValue??""};}
   return out;
  });return {id:p.id,name:p.name,gap:p.gap,fields,blocks,workflows};
 })});
}
