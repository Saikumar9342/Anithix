import {CLOUD_CONFIG,isCloudConfigured} from '@/lib/brand-cloud-contract';
import {NATIVE_DESIGN_CLOUD_ENABLED,nativeRestSnapshot,readNativeRestText} from '@/lib/native-design-cloud-contract';
import {atomPublishedResponse,ATOM_PUBLISHED_REVALIDATE_SECONDS} from '@/lib/design-contract/atom-published-response';
import {NATIVE_MAX_CHARS} from '@/lib/design-contract/native-consumer.mjs';
export const dynamic='force-dynamic';
const fail=()=>Response.json({error:'Published native design configuration unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});
/** The only public record is read-only, bounded presentation metadata. */
export async function GET(request:Request){
 if(!NATIVE_DESIGN_CLOUD_ENABLED||!isCloudConfigured())return fail();
 try{
  const url=new URL('https://firestore.googleapis.com/v1/projects/anithix-studio/databases/(default)/documents/nativeDesignPublished/current');
  url.searchParams.set('key',CLOUD_CONFIG.apiKey!);
  const res=await fetch(url,{signal:AbortSignal.timeout(3500),redirect:'error',next:{revalidate:ATOM_PUBLISHED_REVALIDATE_SECONDS}});
  if(!res.ok)return fail();
  const raw=await readNativeRestText(res);
  const snapshot=nativeRestSnapshot(JSON.parse(raw).fields);if(JSON.stringify(snapshot).length>NATIVE_MAX_CHARS)return fail();
  return atomPublishedResponse(snapshot,'native-design',request);
 }catch{return fail()}
}
