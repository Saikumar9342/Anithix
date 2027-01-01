import {createOwnerReviewRoute} from './review-route.mjs';
import {createStudioOwnerVerifier} from './owner-verifier.mjs';
import {createRuntimeAccessToken,createRuntimeRestStore} from './runtime-rest-store.mjs';
import {createRuntimeServiceReadRoute} from './service-read-route.mjs';
import {RUNTIME_PROJECT} from './google-json.mjs';
const configured=env=>env.ANITHIX_LOWCODE_RUNTIME_PROVISIONED==='1'&&env.ANITHIX_LOWCODE_RUNTIME_PROJECT===RUNTIME_PROJECT&&typeof env.ANITHIX_LOWCODE_RUNTIME_SERVICE_ACCOUNT_JSON==='string';
function storeFor(env,fetcher){
 if(!configured(env))throw Error('Runtime store unavailable');
 const accessToken=createRuntimeAccessToken({serviceAccount:JSON.parse(env.ANITHIX_LOWCODE_RUNTIME_SERVICE_ACCOUNT_JSON),fetcher});
 return createRuntimeRestStore({accessToken,fetcher,allowCapabilityV2:env.ANITHIX_LOWCODE_CAPABILITY_V2==='1'});
}
export function bindPrivateReview(env=process.env,fetcher=fetch){
 const probe=()=>env.ANITHIX_LOWCODE_OWNER_PROBE==='1';
 const enabled=()=>configured(env)&&(probe()||env.ANITHIX_LOWCODE_CLOUD==='1');
 if(!enabled())return createOwnerReviewRoute();
 try{return createOwnerReviewRoute({enabled,allowWrites:()=>!probe()&&env.ANITHIX_LOWCODE_CLOUD==='1'&&configured(env),verifyOwner:createStudioOwnerVerifier({apiKey:env.NEXT_PUBLIC_FIREBASE_API_KEY,fetcher}),store:storeFor(env,fetcher)})}catch{return createOwnerReviewRoute()}
}
export function bindServiceRead(env=process.env,fetcher=fetch){
 if(env.ANITHIX_LOWCODE_OWNER_PROBE==='1'||env.ANITHIX_LOWCODE_SERVICE_READ!=='1'||!configured(env))return createRuntimeServiceReadRoute();
 try{return createRuntimeServiceReadRoute({enabled:()=>env.ANITHIX_LOWCODE_OWNER_PROBE!=='1'&&env.ANITHIX_LOWCODE_SERVICE_READ==='1'&&configured(env),binding:JSON.parse(env.ANITHIX_LOWCODE_ORBIS_BINDING_JSON),secret:env.ANITHIX_LOWCODE_ORBIS_SERVICE_KEY,store:storeFor(env,fetcher)})}catch{return createRuntimeServiceReadRoute()}
}
