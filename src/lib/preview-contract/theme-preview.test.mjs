import test from "node:test";
import assert from "node:assert/strict";
import {themeCapability,readThemeCapability,themeConfig,readThemeConfig,themeApplied,readThemeApplied} from "./theme-preview.mjs";
import {validateDesignProduct} from "../design-contract/design-consumer.mjs";
const nonce="a".repeat(32),parent={},frame={},studio="https://studio.anithix.com",orbis="https://orbis.anithix.com";
const design={preset:"native",tokens:{background:"#171514",foreground:"#F1EEE8",surface:"#232321",surfaceForeground:"#F5F1EB",primary:"#A52C1B",primaryForeground:"#FFFFFF",accent:"#DE947F",accentForeground:"#1B1613",border:"#81786F",muted:"#35312E",mutedForeground:"#E0D6CC",radiusPx:6,spacePx:12,fontFamily:"system",motion:"standard"}};
const options={parent,nonce,lastRequest:0,validate:validateDesignProduct};
test("theme only accepts exact trusted Orbis draft and revision, clear is explicit",()=>{
 const cfg=themeConfig(nonce,1,4,design,validateDesignProduct);
 const event={source:parent,origin:studio,data:cfg};
 assert.deepEqual(readThemeConfig(event,options),{requestId:1,baseRevision:4,design:validateDesignProduct(design)});
 assert.equal(readThemeConfig({...event,data:themeConfig(nonce,2,0,null,validateDesignProduct)},options).design,null);
 for(const data of [{...cfg,productId:"atom"},{...cfg,nonce:"b".repeat(32)},{...cfg,baseRevision:-1},{...cfg,requestId:0},{...cfg,credential:"secret"},{...cfg,design:{...design,css:"body{display:none}"}},{...cfg,design:{...design,tokens:{...design.tokens,primary:"url(https://evil.invalid)"}}}])assert.equal(readThemeConfig({...event,data},options),null);
 assert.equal(readThemeConfig({...event,origin:"https://evil.invalid"},options),null);
 assert.equal(readThemeConfig({...event,source:{}},options),null);
 assert.equal(readThemeConfig(event,{...options,lastRequest:1}),null);
});
test("capability and exact request/revision acknowledgement are pinned to real frame",()=>{
 const event={source:frame,origin:orbis,data:themeCapability(nonce)};
 assert.equal(readThemeCapability(event,frame,nonce),true);
 assert.equal(readThemeCapability({...event,source:{}},frame,nonce),false);
 const pending={requestId:2,baseRevision:4};
 const ack={...event,data:themeApplied(nonce,pending)};
 assert.equal(readThemeApplied(ack,frame,nonce,pending),true);
 assert.equal(readThemeApplied(ack,frame,nonce,{...pending,baseRevision:5}),false);
 assert.equal(readThemeApplied(ack,frame,nonce,{...pending,requestId:3}),false);
 assert.equal(readThemeApplied({...ack,origin:studio},frame,nonce,pending),false);
});