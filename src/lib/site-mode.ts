export type SiteMode='studio'|'public'|'legacy';
export const PUBLIC_ORIGIN='https://anithix.com';
export const STUDIO_ORIGIN='https://studio.anithix.com';
export function parseSiteMode(raw:unknown):SiteMode{return raw==='studio'||raw==='public'?raw:'legacy'}
export const SITE_MODE=parseSiteMode(process.env.NEXT_PUBLIC_ANITHIX_SITE_MODE);
const publicPaths=new Set(['/','/products','/about','/ecosystem','/contact','/founder','/technology','/timeline','/ai-lab']);
const products=new Set(['atom','orbis','graviton','lumen','forge','univault','pulse']);
const adminPaths=new Set(['/admin/ui','/admin/brand']);
/** Only explicit, canonical redirects; never forward query strings or accept an arbitrary origin. */
export function siteRedirect(mode:SiteMode,pathname:string,method='GET'):{url:string;status:307}|{status:404}|null{
 const path=pathname==='/'?'/':pathname.replace(/\/$/,'');
 const read=method==='GET'||method==='HEAD';
 if(mode==='public'&&(path==='/admin'||path.startsWith('/admin/'))){
   if(!read)return {status:404};
   return {url:STUDIO_ORIGIN+(adminPaths.has(path)?path:'/admin/ui'),status:307};
 }
 if(mode==='studio'){
   if(path==='/'||path==='/admin')return read?{url:'/admin/ui',status:307}:{status:404};
   if(publicPaths.has(path)||path.startsWith('/products/')){
     if(!read)return {status:404};
     const destination=path.startsWith('/products/')&&!products.has(path.slice('/products/'.length))?'/products':path;
     return {url:PUBLIC_ORIGIN+destination,status:307};
   }
 }
 return null;
}
