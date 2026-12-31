import {notFound,redirect} from 'next/navigation';
import {PREVIEW} from '@/lib/brand-manifest';
import {CLOUD_BRAND_ENABLED} from '@/lib/brand-cloud-contract';
import {UI_CLOUD_ENABLED} from '@/lib/ui-cloud-contract';
import {SITE_MODE,STUDIO_ORIGIN} from '@/lib/site-mode';
import {BrandHeader,BrandFooter} from '@/components/brand/BrandChrome';
import {StudioWorkspace} from '@/components/studio-platform/StudioWorkspace';
import {SupabaseStudioStage} from '@/components/studio-platform/SupabaseStudioStage';
import {UiConsole} from '@/components/brand/UiConsole';
export const metadata={title:'UI studio',robots:{index:false,follow:false},...(SITE_MODE==='studio'?{icons:{icon:[{url:'/studio/fold-dark.svg',type:'image/svg+xml',sizes:'any'}]}}:{})};
export default function AdminUiPage(){if(process.env.NEXT_PUBLIC_ANITHIX_SUPABASE_STAGE==="1")return <SupabaseStudioStage/>;if(SITE_MODE==='public')redirect(STUDIO_ORIGIN+'/admin/ui');if(!PREVIEW&&(!CLOUD_BRAND_ENABLED||!UI_CLOUD_ENABLED))notFound();return SITE_MODE==='studio'?<StudioWorkspace/>:<div className="brand-page"><BrandHeader/><main className="brand-main admin-main"><UiConsole/></main><BrandFooter/></div>}
