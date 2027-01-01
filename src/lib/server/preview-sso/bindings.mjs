import {createStudioOwnerVerifier} from '../lowcode/owner-verifier.mjs';
import {createStudioPreviewBroker} from './broker-route.mjs';
// No Studio persistence or service account. Dedicated separately provisioned
// asymmetric keys and Orbis authoritative link/session repository required.
export function bindStudioPreviewBroker({env=process.env,fetcher=fetch}={}){
 const enabled=()=>env.ANITHIX_ORBIS_PREVIEW_SSO_ENABLED==='1'&&env.ANITHIX_ORBIS_PREVIEW_SSO_PROVISIONED==='1';
 if(!enabled())return createStudioPreviewBroker();
 try{return createStudioPreviewBroker({enabled,verifyOwner:createStudioOwnerVerifier({apiKey:env.NEXT_PUBLIC_FIREBASE_API_KEY,fetcher,requireGoogleSubject:true,allowReadOnlyPreview:true}),studioPrivateKey:env.ANITHIX_ORBIS_PREVIEW_STUDIO_ED25519_PRIVATE_KEY,orbisPublicKey:env.ANITHIX_ORBIS_PREVIEW_ORBIS_ED25519_PUBLIC_KEY,fetcher})}catch{return createStudioPreviewBroker()}
}
