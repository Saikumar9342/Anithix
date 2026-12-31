'use client';
import type {User} from 'firebase/auth';
import {loadBrandSdk,verifyBrandOwner} from './firebase-brand-client';
import {NATIVE_DESIGN_CLOUD_ENABLED} from './native-design-cloud-contract';
import {createNativeDesignStore} from './native-design-store';
import type {NativeDesignProducts} from './design-contract/native-consumer.mjs';
async function verifiedStore(user:User){
 if(!NATIVE_DESIGN_CLOUD_ENABLED)throw Error('Native publication is not activated');
 const uid=await verifyBrandOwner(user);
 const token=await user.getIdTokenResult(true);
 if(token.signInSecondFactor!=='phone'&&token.signInSecondFactor!=='totp')throw Error('Verified multifactor session required');
 const {db,fs}=await loadBrandSdk();
 return createNativeDesignStore({db,fs,uid});
}
export async function readNativeOwner(user:User){return (await verifiedStore(user)).read()}
export async function saveNativeDraft(user:User,base:number,products:NativeDesignProducts){await (await verifiedStore(user)).save(base,products)}
export async function publishNativeDesign(user:User,base:number,products:NativeDesignProducts){return (await verifiedStore(user)).publish(base,products)}
