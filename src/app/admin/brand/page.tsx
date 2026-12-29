import '@/components/brand/brand-console-polish.css';
import {notFound,redirect} from 'next/navigation';
import {PREVIEW} from '@/lib/brand-manifest';
import {BrandHeader,BrandFooter} from '@/components/brand/BrandChrome';
import {BrandConsole} from '@/components/brand/BrandConsole';
import {CloudBrandConsole} from '@/components/brand/CloudBrandConsole';
import {CLOUD_BRAND_ENABLED,PUBLIC_IDS,type PublicId} from '@/lib/brand-cloud-contract';
import {UI_CLOUD_ENABLED} from '@/lib/ui-cloud-contract';
import {SITE_MODE,STUDIO_ORIGIN} from '@/lib/site-mode';
import {StudioChrome} from '@/components/brand/StudioChrome';
export const metadata={title:'Brand console',robots:{index:false,follow:false}};
export default async function AdminBrandPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){if(SITE_MODE==='public')redirect(STUDIO_ORIGIN+'/admin/brand');if(!PREVIEW&&!CLOUD_BRAND_ENABLED)notFound();if(SITE_MODE==='studio'&&(PREVIEW||UI_CLOUD_ENABLED)){const {product}=await searchParams;const suffix=typeof product==='string'&&PUBLIC_IDS.includes(product as PublicId)?'&product='+product:'';redirect('/admin/ui?tab=identity'+suffix)}const console=PREVIEW?<BrandConsole/>:<CloudBrandConsole/>;return SITE_MODE==='studio'?<StudioChrome>{console}</StudioChrome>:<div className="brand-page"><BrandHeader/><main className="brand-main admin-main">{console}</main><BrandFooter/></div>}
