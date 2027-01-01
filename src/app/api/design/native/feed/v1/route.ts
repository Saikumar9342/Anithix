import {CLOUD_CONFIG,isCloudConfigured} from '@/lib/brand-cloud-contract';
import {SITE_MODE} from '@/lib/site-mode';
import {NATIVE_DESIGN_CLOUD_ENABLED} from '@/lib/native-design-cloud-contract';
import {UI_CLOUD_ENABLED} from '@/lib/ui-cloud-contract';
import {atomAppearanceMinimumRevision} from '@/lib/design-contract/atom-live-appearance';
export const dynamic='force-dynamic';
// Public Firebase WEB application identifiers only; never include admin credentials,
// signed-in identities, drafts, service keys or any arbitrary collection path.
export function GET(){
 if(SITE_MODE!=='studio'||!isCloudConfigured())return Response.json({error:'Public publication feed unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});
 const {projectId,apiKey,appId}=CLOUD_CONFIG;
 const senderId=appId?.match(/^1:(\d+):web:[a-f\d]+$/)?.[1];
 if(!senderId)return Response.json({error:'Public publication feed unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});
 const minimum=atomAppearanceMinimumRevision(process.env.ANITHIX_ATOM_APPEARANCE_CLOUD,process.env.ANITHIX_ATOM_APPEARANCE_MIN_BRAND_REVISION);
 return Response.json({schemaVersion:1,projectId,apiKey,appId,messagingSenderId:senderId,feeds:{brand:true,ui:UI_CLOUD_ENABLED,native:NATIVE_DESIGN_CLOUD_ENABLED,appearance:minimum!==null}},{headers:{'Cache-Control':'public, max-age=300'}});
}
