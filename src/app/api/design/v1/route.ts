import {CLOUD_CONFIG,isCloudConfigured} from '@/lib/brand-cloud-contract';
import {DESIGN_CLOUD_ENABLED,designRestSnapshot} from '@/lib/design-cloud-contract';
import {DESIGN_MAX_CHARS} from '@/lib/design-contract/design-consumer.mjs';
export const dynamic='force-dynamic';
const fail=()=>Response.json({error:'Published design configuration unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});
/** Public presentation data only. Product server proxies fetch this fixed URL without credentials. */
export async function GET(){
 if(!DESIGN_CLOUD_ENABLED||!isCloudConfigured())return fail();
 try{
  const url=new URL('https://firestore.googleapis.com/v1/projects/anithix-studio/databases/(default)/documents/designPublished/current');
  url.searchParams.set('key',CLOUD_CONFIG.apiKey!);
  const res=await fetch(url,{signal:AbortSignal.timeout(3500),redirect:'error',next:{revalidate:60}});
  if(!res.ok)return fail();
  const raw=await res.text();if(raw.length>DESIGN_MAX_CHARS)return fail();
  const snapshot=designRestSnapshot(JSON.parse(raw).fields);if(JSON.stringify(snapshot).length>DESIGN_MAX_CHARS)return fail();
  return Response.json(snapshot,{headers:{'Cache-Control':'public, max-age=60, stale-if-error=3600',ETag:`"design-v${snapshot.revision}"`}})
 }catch{return fail()}
}
