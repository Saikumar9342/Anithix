export type SiteMode='studio'|'public'|'legacy';
export const PUBLIC_ORIGIN='https://anithix.com';
export const STUDIO_ORIGIN='https://studio.anithix.com';
export const LEGACY_PORTFOLIO_ORIGIN='https://atom.anithix.com';
export function parseSiteMode(raw:unknown):SiteMode{return raw==='studio'||raw==='public'?raw:'legacy'}
export const SITE_MODE=parseSiteMode(process.env.NEXT_PUBLIC_ANITHIX_SITE_MODE);
const publicPaths=new Set(['/','/products','/about','/ecosystem','/contact','/founder','/technology','/timeline','/ai-lab']);
const products=new Set(['atom','orbis','graviton','lumen','forge','univault','pulse']);
const adminPaths=new Set(['/admin/ui','/admin/brand']);
/** Only explicit, canonical redirects; never forward query strings or accept an arbitrary origin. */
export function siteRedirect(mode:SiteMode,pathname:string,method='GET',search=''):{url:string;status:307}|{status:404}|null{
 const path=pathname==='/'?'/':pathname.replace(/\/$/,'');
 const read=method==='GET'||method==='HEAD';
 // The apex formerly hosted this portfolio app. Preserve only its known public
 // route families, on the fixed existing portfolio hostname, with original query.
 const legacyPortfolio=['/p','/u','/projects'].some(p=>path===p||path.startsWith(p+'/'))||path==='/privacy-policy'||path==='/terms-of-service';
 if(mode==='public'&&legacyPortfolio){
   if(!read||/[\\\r\n\u0000]/.test(pathname)||typeof search!=='string'||(search!==''&&!search.startsWith('?'))||/[\r\n\u0000]/.test(search))return {status:404};
   return {url:LEGACY_PORTFOLIO_ORIGIN+pathname+search,status:307};
 }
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

/** Public-only, exact GET/HEAD flagship home; protect the release assets in other modes. */
export function publicExperienceRoute(mode:SiteMode,pathname:string,method='GET'):'rewrite'|'deny'|null{
 const read=method==='GET'||method==='HEAD';
 if(pathname==='/experience'||pathname.startsWith('/experience/'))return mode==='public'&&read?null:'deny';
 return mode==='public'&&read&&pathname==='/'?'rewrite':null;
}
