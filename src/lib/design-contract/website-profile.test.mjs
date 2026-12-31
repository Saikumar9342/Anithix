import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PRODUCT_IDS,validateUiProducts} from '../ui-contract/ui-consumer.mjs';
import {presetDesign,validateDesignSnapshot} from './design-consumer.mjs';
import {DESIGN_PRODUCT_IDS,WEBSITE_DESIGN_DEFAULT,catalogDesignProducts} from './website-profile.mjs';
test('website design profile is separate from frozen UI and brand catalogue',()=>{
 assert.equal(DESIGN_PRODUCT_IDS.length,8);assert.equal(PRODUCT_IDS.length,7);
 const seven=Object.fromEntries(PRODUCT_IDS.map(id=>[id,presetDesign('native')]));
 const eight={...seven,anithix:WEBSITE_DESIGN_DEFAULT};
 assert.deepEqual(catalogDesignProducts(eight).anithix,WEBSITE_DESIGN_DEFAULT);
 assert.throws(()=>catalogDesignProducts(seven));
 assert.deepEqual(catalogDesignProducts(seven,{legacy:true}),seven);
 assert.throws(()=>catalogDesignProducts({...eight,evil:WEBSITE_DESIGN_DEFAULT}));
 assert.throws(()=>validateUiProducts({anithix:{radius:'rounded'}}));
 assert.deepEqual(validateDesignSnapshot({schemaVersion:1,revision:1,publishedAt:'2026-12-31T10:00:00.000Z',products:eight}).products.anithix,WEBSITE_DESIGN_DEFAULT);
});
