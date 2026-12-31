import {CLOUD_CONFIG,isCloudConfigured} from '@/lib/brand-cloud-contract';
import {UI_CLOUD_ENABLED,restUiSnapshot} from '@/lib/ui-cloud-contract';
import {MAX_UI_CHARS} from '@/lib/ui-contract/ui-consumer.mjs';
import {readUiRestText} from '@/lib/ui-contract/ui-rest-reader.mjs';
export const dynamic='force-dynamic';
const fail=()=>Response.json({error:'Published UI configuration unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});
export async function GET(){if(!UI_CLOUD_ENABLED||!isCloudConfigured())return fail();try{const url=new URL('https://firestore.googleapis.com/v1/projects/anithix-studio/databases/(default)/documents/uiPublished/current');url.searchParams.set('key',CLOUD_CONFIG.apiKey!);const res=await fetch(url,{signal:AbortSignal.timeout(3500),redirect:'error',next:{revalidate:60}});if(!res.ok)return fail();const raw=await readUiRestText(res);const snapshot=restUiSnapshot(JSON.parse(raw).fields);if(JSON.stringify(snapshot).length>MAX_UI_CHARS)return fail();return Response.json(snapshot,{headers:{'Cache-Control':'public, max-age=60, stale-if-error=3600',ETag:`"ui-v${snapshot.revision}"`}})}catch{return fail()}}
