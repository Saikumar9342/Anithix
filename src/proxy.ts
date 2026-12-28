import {NextRequest,NextResponse} from 'next/server';
import {SITE_MODE,siteRedirect} from '@/lib/site-mode';
export function proxy(request:NextRequest){
 const result=siteRedirect(SITE_MODE,request.nextUrl.pathname,request.method,new URL(request.url).search);
 if(!result)return NextResponse.next();
 if(result.status===404)return new NextResponse('Not found',{status:404,headers:{'Cache-Control':'no-store'}});
 return NextResponse.redirect(new URL(result.url,request.url),{status:result.status,headers:{'Cache-Control':'no-store'}});
}
export const config={matcher:['/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)']};
