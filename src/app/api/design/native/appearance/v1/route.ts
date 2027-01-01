import {GET as getBrand} from '@/app/api/brand/v1/route';
import {atomPublishedResponse} from '@/lib/design-contract/atom-published-response';
import {SITE_MODE} from '@/lib/site-mode';
import {atomAppearanceMinimumRevision,composeAtomNativeAppearance} from '@/lib/design-contract/atom-live-appearance';
export const dynamic='force-dynamic';
const fail=()=>Response.json({error:'Published Atom appearance unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});
export async function GET(request:Request){
 const minimum=atomAppearanceMinimumRevision(process.env.ANITHIX_ATOM_APPEARANCE_CLOUD,process.env.ANITHIX_ATOM_APPEARANCE_MIN_BRAND_REVISION);
 if(SITE_MODE!=='studio'||minimum===null)return fail();
 try{
  const res=await getBrand(request);if(!res.ok)return fail();
  const snapshot=composeAtomNativeAppearance(await res.json(),minimum);
  return atomPublishedResponse(snapshot,'atom-appearance',request);
 }catch{return fail()}
}
