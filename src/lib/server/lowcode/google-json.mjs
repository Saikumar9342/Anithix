export const STUDIO_PROJECT='anithix-studio';
export const RUNTIME_PROJECT='anithix-runtime-config';
export const SAFE_ID=/^[A-Za-z0-9_-]{1,128}$/;
export const isRecord=v=>v!==null&&typeof v==='object'&&Object.getPrototypeOf(v)===Object.prototype;
export async function boundedJson(response,limit=262144){
 if(!response.body)throw Error('Upstream body missing');
 const reader=response.body.getReader(),parts=[];let length=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>limit)throw Error('Upstream body too large');parts.push(value)}}finally{await reader.cancel().catch(()=>{})}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts)));
}
export async function fixedRequest(fetcher,url,options={},limit=262144){
 const response=await fetcher(url,{...options,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
 if(response.status===404)return {missing:true,headers:response.headers};
 if(!response.ok)throw Error('Upstream request rejected');
 return {data:await boundedJson(response,limit),headers:response.headers};
}
