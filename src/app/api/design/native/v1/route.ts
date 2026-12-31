import {CLOUD_CONFIG,isCloudConfigured} from '@/lib/brand-cloud-contract';
import {NATIVE_DESIGN_CLOUD_ENABLED,nativeRestSnapshot} from '@/lib/native-design-cloud-contract';
import {NATIVE_MAX_CHARS} from '@/lib/design-contract/native-consumer.mjs';
export const dynamic='force-dynamic';
const fail=()=>Response.json({error:'Published native design configuration unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});
/** The only public record is read-only, bounded presentation metadata. */
export async function GET(){
 if(!NATIVE_DESIGN_CLOUD_ENABLED||!isCloudConfigured())return fail();
 try{
  const url=new URL('https://firestore.googleapis.com/v1/projects/anithix-studio/databases/(default)/documents/nativeDesignPublished/current');
  url.searchParams.set('key',CLOUD_CONFIG.apiKey!);
  const res=await fetch(url,{signal:AbortSignal.timeout(3500),redirect:'error',next:{revalidate:60}});
  if(!res.ok||Number(res.headers.get("content-length"))>NATIVE_MAX_CHARS)return fail();
  const raw=await res.text();if(raw.length>NATIVE_MAX_CHARS)return fail();
  const snapshot=nativeRestSnapshot(JSON.parse(raw).fields);if(JSON.stringify(snapshot).length>NATIVE_MAX_CHARS)return fail();
  return Response.json(snapshot,{headers:{'Cache-Control':'public, max-age=60, stale-if-error=3600',ETag:`"native-design-v${snapshot.revision}"`}});
 }catch{return fail()}
}
