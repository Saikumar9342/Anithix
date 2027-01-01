import assert from 'node:assert/strict';
import test from 'node:test';
test('native feed only exposes allowlisted public client identifiers and actual activation flags',async()=>{
 const fixture={NEXT_PUBLIC_ANITHIX_SITE_MODE:'studio',NEXT_PUBLIC_ANITHIX_BRAND_CLOUD:'1',NEXT_PUBLIC_ANITHIX_UI_CLOUD:'1',NEXT_PUBLIC_ANITHIX_NATIVE_DESIGN_CLOUD:'1',NEXT_PUBLIC_FIREBASE_API_KEY:'AIzaSyntheticNoNetworkKey123456789',NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN:'anithix-studio.firebaseapp.com',NEXT_PUBLIC_FIREBASE_PROJECT_ID:'anithix-studio',NEXT_PUBLIC_FIREBASE_APP_ID:'1:123:web:abcdef',ANITHIX_ATOM_APPEARANCE_CLOUD:'0',ANITHIX_ATOM_APPEARANCE_MIN_BRAND_REVISION:'4',ANITHIX_LOWCODE_RUNTIME_SERVICE_ACCOUNT_JSON:'never-return-this-fixture'};
 Object.assign(process.env,fixture);
 const {GET}=await import('./route.ts');
 const result=GET();assert.equal(result.status,200);
 assert.deepEqual(await result.json(),{schemaVersion:1,projectId:'anithix-studio',apiKey:fixture.NEXT_PUBLIC_FIREBASE_API_KEY,appId:'1:123:web:abcdef',messagingSenderId:'123',feeds:{brand:true,ui:true,native:true,appearance:false}});
 process.env.ANITHIX_ATOM_APPEARANCE_CLOUD='1';
 assert.equal((await GET().json()).feeds.appearance,true);
});
