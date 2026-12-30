import {CLOUD_CONFIG,isCloudConfigured,restSnapshot,validatePublicSnapshot} from '@/lib/brand-cloud-contract';
import {SITE_MODE,STUDIO_ORIGIN} from '@/lib/site-mode';
export const dynamic='force-dynamic';
const fail=()=>Response.json({error:'Published branding unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});
export async function GET(request:Request){
 try{
  if(SITE_MODE==='public'){
   // Fixed, credential-free public brand relay. Avoid a possible configuration
   // loop if the Studio hostname is accidentally assigned a public-mode build.
   if(new URL(request.url).hostname===new URL(STUDIO_ORIGIN).hostname)return fail();
   const res=await fetch(STUDIO_ORIGIN+'/api/brand/v1',{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(3500),cache:'no-store'});
   if(!res.ok)return fail();const raw=await res.text();if(raw.length>200000)return fail();
   const snapshot=validatePublicSnapshot(JSON.parse(raw));
   return Response.json(snapshot,{headers:{'Cache-Control':'public, max-age=0, s-maxage=5, must-revalidate, stale-if-error=60','ETag':`"brand-v${snapshot.revision}"`}});
  }
  if(!isCloudConfigured())return fail();
  const project=CLOUD_CONFIG.projectId;const url=new URL(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/brandPublished/current`);
  url.searchParams.set('key',CLOUD_CONFIG.apiKey!);
  const res=await fetch(url,{signal:AbortSignal.timeout(3500),redirect:'error',cache:'no-store'});
  if(!res.ok)return fail();const raw=await res.text();if(raw.length>240000)return fail();
  const snapshot=restSnapshot(JSON.parse(raw).fields);if(JSON.stringify(snapshot).length>200000)return fail();
  return Response.json(snapshot,{headers:{'Cache-Control':'public, max-age=0, s-maxage=5, must-revalidate, stale-if-error=60','ETag':`"brand-v${snapshot.revision}"`}});
 }catch{return fail()}
}
