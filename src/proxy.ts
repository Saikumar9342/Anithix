import {NextRequest,NextResponse} from 'next/server';
import {SITE_MODE,siteRedirect} from '@/lib/site-mode';
export function proxy(request:NextRequest){
 if(process.env.NEXT_PUBLIC_ANITHIX_SUPABASE_STAGE==="1"||/^anithix-studio-qa(?:-[a-z0-9]{1,12})?\.netlify\.app$/.test(request.nextUrl.hostname)){
  const allowed=request.nextUrl.protocol==="https:"&&/^anithix-studio-qa(?:-[a-z0-9]{1,12})?\.netlify\.app$/.test(request.nextUrl.hostname)&&process.env.NEXT_PUBLIC_ANITHIX_SUPABASE_STAGE==="1"&&request.nextUrl.origin===process.env.NEXT_PUBLIC_ANITHIX_STAGE_ORIGIN;
  if(!allowed)return new NextResponse('Staging unavailable',{status:503,headers:{'Cache-Control':'no-store'}});
  if(request.nextUrl.pathname==='/')return NextResponse.redirect(new URL('/admin/ui?tab=canvas&product=orbis&mode=compose',request.url));
  if(!['/admin/ui','/api/lowcode/v1/review','/api/lowcode/v1/access'].includes(request.nextUrl.pathname))return new NextResponse('Synthetic staging only',{status:404,headers:{'Cache-Control':'no-store'}});
  const response=NextResponse.next();response.headers.set("Cache-Control","private, no-store");response.headers.set("X-Frame-Options","DENY");response.headers.set("Content-Security-Policy","frame-ancestors 'none'");response.headers.set("Referrer-Policy","no-referrer");return response;
 }
 const result=siteRedirect(SITE_MODE,request.nextUrl.pathname,request.method,new URL(request.url).search);
 if(!result)return NextResponse.next();
 if(result.status===404)return new NextResponse('Not found',{status:404,headers:{'Cache-Control':'no-store'}});
 return NextResponse.redirect(new URL(result.url,request.url),{status:result.status,headers:{'Cache-Control':'no-store'}});
}
export const config={matcher:['/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)']};
