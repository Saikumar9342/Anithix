import test from "node:test";
import assert from "node:assert/strict";
import registry_module from "./registry.ts";
const {createProjectDraft}=registry_module;
import project_bundle_module from "./project-bundle.ts";
const {createProjectBundle,validateProjectBundle,importProjectBundle,exportProjectBundle,MAX_BUNDLE_BYTES}=project_bundle_module;
const bundle=()=>createProjectBundle(createProjectDraft({id:"sample-app",name:"Sample App",platform:"web",previewOrigin:"https://sample.example.com",suggested:{density:"compact"}}));
test("portable project bundle roundtrips metadata and suggested UI only",()=>{
 const b=bundle(); b.configuration.environments[0].secretReferences.push({name:"DATABASE_URL",reference:"server-env"});
 b.configuration.integrations.push({id:"db",provider:"supabase",label:"Database",environment:"development",origin:"https://sample.supabase.co",secretReferenceNames:["DATABASE_URL"]});
 assert.deepEqual(importProjectBundle(exportProjectBundle(b)),b);
 assert.equal(importProjectBundle("x".repeat(MAX_BUNDLE_BYTES+1)),null);
});
test("rejects imported connected status, unknown fields, raw secret and ID mismatch",()=>{
 const b=bundle();
 for(const value of [{...b,connected:true},{...b,project:{...b.project,status:"connected"}},{...b,configuration:{...b.configuration,projectId:"another-app"}},{...b,configuration:{...b.configuration,secret:"raw"}},{...b,project:{...b.project,previewOrigin:"https://127.0.0.1"}}])assert.equal(validateProjectBundle(value),null);
 assert.throws(()=>createProjectBundle(createProjectDraft({id:"orbis",name:"Orbis",platform:"mobile"})));
 b.configuration.environments[0].secretReferences.push({name:"DATABASE_URL",reference:"server-env",value:"raw"});
 assert.equal(validateProjectBundle(b),null);
});
