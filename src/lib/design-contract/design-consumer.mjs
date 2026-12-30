// Public appearance only. No CSS source, HTML, executable code, URLs or user data.
import {accessibleOnColor,contrastRatio} from '../brand-contract/brand-consumer.mjs';
export const DESIGN_PRESETS=Object.freeze(['shadcn','tailwind','native']);
export const COLOR_KEYS=Object.freeze(['background','foreground','surface','surfaceForeground','primary','primaryForeground','accent','accentForeground','border','muted','mutedForeground']);
export const DESIGN_MAX_CHARS=65536;
export const DESIGN_REFRESH_MS=60000;
export const DESIGN_CACHE_MS=7*24*60*60*1000;
const ID=/^[a-z][a-z0-9-]{0,47}$/;
const COLOR=/^#[\da-f]{6}$/i;
const isMap=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[null,Object.prototype].includes(Object.getPrototypeOf(v));
const exact=(v,keys)=>isMap(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const KEYS=[...COLOR_KEYS,'radiusPx','spacePx','fontFamily','motion'];
const PAIRS=[['foreground','background'],['surfaceForeground','surface'],['primaryForeground','primary'],['accentForeground','accent'],['mutedForeground','muted']];
export function validateDesignProduct(value){
 if(!exact(value,['preset','tokens'])||!DESIGN_PRESETS.includes(value.preset)||!exact(value.tokens,KEYS))throw Error('Invalid design product');
 const t=value.tokens;
 const tokens=Object.fromEntries(COLOR_KEYS.map(k=>{if(typeof t[k]!=='string'||!COLOR.test(t[k]))throw Error('Invalid color: '+k);return[k,t[k].toUpperCase()]}));
 for(const [fg,bg] of PAIRS)if(contrastRatio(tokens[fg],tokens[bg])<4.5)throw Error(fg+' / '+bg+' needs 4.5:1 contrast');
 if(!Number.isInteger(t.radiusPx)||t.radiusPx<0||t.radiusPx>32||!Number.isInteger(t.spacePx)||t.spacePx<2||t.spacePx>32)throw Error('Invalid dimensions');
 if(!['system','jersey-15'].includes(t.fontFamily)||!['standard','reduced'].includes(t.motion))throw Error('Invalid typography or motion');
 return Object.freeze({preset:value.preset,tokens:Object.freeze({...tokens,radiusPx:t.radiusPx,spacePx:t.spacePx,fontFamily:t.fontFamily,motion:t.motion})});
}
export function validateDesignProducts(value){
 if(!isMap(value)||!Object.keys(value).length||Object.keys(value).length>64)throw Error('Invalid design catalogue');
 const products=Object.create(null);
 for(const [id,p] of Object.entries(value)){if(!ID.test(id))throw Error('Invalid product ID');products[id]=validateDesignProduct(p)}
 return Object.freeze(products);
}
export function validateDesignSnapshot(value,{now=Date.now()}={}){
 if(!exact(value,['schemaVersion','revision','publishedAt','products'])||value.schemaVersion!==1||!Number.isSafeInteger(value.revision)||value.revision<1||typeof value.publishedAt!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value.publishedAt))throw Error('Invalid design snapshot');
 const date=Date.parse(value.publishedAt);
 if(!Number.isFinite(date)||date>now+300000)throw Error('Invalid publication time');
 return Object.freeze({schemaVersion:1,revision:value.revision,publishedAt:value.publishedAt,products:validateDesignProducts(value.products)});
}
// These are appearance recipes, not packages or CSS engines. Product identity colors survive.
export function presetDesign(preset,brand={}){
 if(!DESIGN_PRESETS.includes(preset))throw Error('Unknown preset');
 const primary=brand.primary??'#8C9AFF',accent=brand.accent??'#A2F2CF';
 const native=preset==='native',tailwind=preset==='tailwind';
 return validateDesignProduct({preset,tokens:{background:tailwind?'#F8FAFC':native?'#101216':'#141414',foreground:tailwind?'#111827':'#F8FAFC',surface:tailwind?'#FFFFFF':native?'#1A1D22':'#1F1F1F',surfaceForeground:tailwind?'#111827':'#F8FAFC',primary,primaryForeground:accessibleOnColor(primary),accent,accentForeground:accessibleOnColor(accent),border:tailwind?'#CBD5E1':'#3F3F46',muted:tailwind?'#E2E8F0':'#303036',mutedForeground:tailwind?'#334155':'#D4D4D8',radiusPx:tailwind?6:native?16:12,spacePx:tailwind?12:native?18:16,fontFamily:brand.fontFamily??'jersey-15',motion:brand.motion??'standard'}});
}
export function designCssTokens(product,{reducedMotion=false}={}){
 const {tokens:t}=validateDesignProduct(product),out={};
 for(const k of COLOR_KEYS)out['--anithix-'+k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())]=t[k];
 return Object.freeze({...out,'--anithix-radius':t.radiusPx+'px','--anithix-space':t.spacePx+'px','--anithix-font-family':t.fontFamily==='jersey-15'?'"Jersey 15", system-ui, sans-serif':'system-ui, sans-serif','--anithix-motion-duration':reducedMotion||t.motion==='reduced'?'0ms':'160ms'});
}
export function applyDesign(root,product,options={}){
 const p=validateDesignProduct(product);
 for(const [key,value] of Object.entries(designCssTokens(p,options)))root.style.setProperty(key,value);
 root.dataset.anithixPreset=p.preset;
 return p;
}
const safeRead=(s,k)=>{try{return s?.getItem(k)??null}catch{return null}};
const safeWrite=(s,k,v)=>{try{s?.setItem(k,v)}catch{}};
export function createDesignConsumer({productId,fallback,storage,fetcher=globalThis.fetch,now=()=>Date.now(),endpoint='/api/design/v1'}){
 if(!ID.test(productId)||typeof endpoint!=='string'||!/^\/[a-zA-Z0-9/_-]{1,100}$/.test(endpoint)||endpoint.startsWith('//'))throw Error('Invalid design consumer');
 const defaults=validateDesignProduct(fallback),key='anithix-design/v1/'+productId+'/'+endpoint;
 let memory=null,inflight;
 function cache(){
  let e=memory;
  try{const raw=safeRead(storage,key);if(!e&&raw&&raw.length<DESIGN_MAX_CHARS+1024)e=JSON.parse(raw)}catch{}
  if(!e||!exact(e,['savedAt','snapshot'])||!Number.isSafeInteger(e.savedAt)||e.savedAt>now()+60000||now()-e.savedAt>DESIGN_CACHE_MS)return null;
  try{const snapshot=validateDesignSnapshot(e.snapshot,{now:now()});return Object.hasOwn(snapshot.products,productId)?{savedAt:e.savedAt,snapshot}:null}catch{return null}
 }
 function initial(){const c=cache();return c?{product:c.snapshot.products[productId],revision:c.snapshot.revision,source:'cache',stale:now()-c.savedAt>DESIGN_REFRESH_MS}:{product:defaults,revision:0,source:'fallback',stale:true}}
 async function refresh({force=false}={}){
  const prev=initial();if(!force&&prev.source==='cache'&&!prev.stale)return prev;if(inflight)return inflight;
  inflight=(async()=>{const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),4000);
   try{const res=await fetcher(endpoint,{method:'GET',credentials:'omit',redirect:'error',headers:{Accept:'application/json'},signal:abort.signal,cache:'no-cache'});
    if(!res.ok||!res.headers.get('content-type')?.toLowerCase().includes('application/json'))throw Error('Design request failed');
    const length=Number(res.headers.get('content-length'));if(length>DESIGN_MAX_CHARS)throw Error('Design response too large');
    const raw=await res.text();if(raw.length>DESIGN_MAX_CHARS)throw Error('Design response too large');
    const snapshot=validateDesignSnapshot(JSON.parse(raw),{now:now()});if(snapshot.revision<prev.revision||!Object.hasOwn(snapshot.products,productId))throw Error('Old or missing product revision');
    memory={savedAt:now(),snapshot};safeWrite(storage,key,JSON.stringify(memory));return {product:snapshot.products[productId],revision:snapshot.revision,source:'network',stale:false};
   }catch{return initial()}finally{clearTimeout(timeout)}
  })();try{return await inflight}finally{inflight=undefined}
 }
 return {initial,refresh};
}
