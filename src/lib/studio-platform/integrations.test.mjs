import test from "node:test";
import assert from "node:assert/strict";
import integrations_module from "./integrations.ts";
const {createProjectConfiguration,validateProjectConfiguration,importProjectConfiguration,exportProjectConfiguration,getSetupStatus,parseAuthenticatedHealthEvidence,MAX_CONFIG_BYTES}=integrations_module;
const projectId="test-app";
const fresh=()=>createProjectConfiguration(projectId);
const filled=()=>{
 const c=fresh();
 c.environments[0].publicVariables.push({name:"NEXT_PUBLIC_API_ORIGIN",value:"https://api.example.com"},{name:"VITE_FEATURE_ENABLED",value:false},{name:"PUBLIC_TIMEOUT",value:5000});
 c.environments[0].secretReferences.push({name:"DATABASE_URL",reference:"server-env"});
 c.integrations.push({id:"content-api",provider:"generic",label:"Content API",environment:"development",origin:"https://api.example.com",secretReferenceNames:["DATABASE_URL"]});
 return c;
};
test("exact three environment groups, valid export/import metadata roundtrip",()=>{
 const c=filled();const safe=validateProjectConfiguration(c);assert.ok(safe);
 assert.deepEqual(importProjectConfiguration(exportProjectConfiguration(c),projectId),safe);
 assert.equal(importProjectConfiguration(exportProjectConfiguration(c),"another-app"),null);
 assert.equal(getSetupStatus(c,"content-api"),"configured");
 c.integrations[0].origin=null;
 assert.equal(getSetupStatus(c,"content-api"),"unverified");
 assert.equal(getSetupStatus(c,"unknown"),"unverified");
});
test("reject sensitive names, raw API keys, secret values, URLs with paths, untrusted fields",()=>{
 let c=filled();c.environments[0].publicVariables.push({name:"NEXT_PUBLIC_API_KEY",value:"false"});assert.equal(validateProjectConfiguration(c),null);
 for(const val of ["sk-secret-fake","eyJhbGciOiJIUzI1NiJ9.abc","https://api.example.com?token=secret","https://api.example.com/path","https://10.0.0.1","https://local.internal","arbitrary string"]){
  c=filled();c.environments[0].publicVariables[0].value=val;assert.equal(validateProjectConfiguration(c),null,val);
 }
 c=filled();c.environments[0].secretReferences[0].reference="actual-secret";assert.equal(validateProjectConfiguration(c),null);
 c=filled();c.environments[0].secretReferences[0].value="actual-secret";assert.equal(validateProjectConfiguration(c),null);
 c=filled();c.integrations[0].origin="https://localhost:1234";assert.equal(validateProjectConfiguration(c),null);
 c=filled();c.integrations[0].status="healthy";assert.equal(validateProjectConfiguration(c),null);
 c=filled();c.integrations[0].probeUrl="https://api.example.com";assert.equal(validateProjectConfiguration(c),null);
 c=filled();c.password="secret";assert.equal(validateProjectConfiguration(c),null);
 assert.equal(importProjectConfiguration("x".repeat(MAX_CONFIG_BYTES+1)),null);
});
test("isolated refs, duplicates, no health import, ephemeral verified evidence bounds",()=>{
 let c=filled();c.integrations[0].environment="production";assert.equal(validateProjectConfiguration(c),null);
 c=filled();c.integrations.push({...c.integrations[0]});assert.equal(validateProjectConfiguration(c),null);
 c=filled();c.environments[0].secretReferences.push({...c.environments[0].secretReferences[0]});assert.equal(validateProjectConfiguration(c),null);
 c=filled();c.environments[1].id="development";assert.equal(validateProjectConfiguration(c),null);
 c=filled();const now=1700000000000;
 const health={integrationId:"content-api",status:"healthy",checkedAt:now};
 assert.deepEqual(parseAuthenticatedHealthEvidence(health,c,now),health);
 assert.equal(parseAuthenticatedHealthEvidence({...health,checkedAt:now-300001},c,now),null);
 assert.equal(parseAuthenticatedHealthEvidence({...health,checkedAt:now+1},c,now),null);
 assert.equal(parseAuthenticatedHealthEvidence({...health,token:"secret"},c,now),null);
 c.integrations[0].origin=null;
 assert.equal(parseAuthenticatedHealthEvidence(health,c,now),null);
 assert.equal(importProjectConfiguration(JSON.stringify({...c,health})),null);
});
