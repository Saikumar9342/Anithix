// Firestore REST expands each value into a typed map; 2 MiB is above the wire
// representation of the <=4000 finite ASCII assignments, with generous formatting overhead.
// The normalized product and snapshot still pass their separate 262144-char validation.
export const MAX_UI_REST_BYTES=2097152;
export async function readUiRestText(response){
 const reader=response.body?.getReader();
 if(!reader)throw Error('Missing UI response body');
 const decoder=new TextDecoder('utf-8',{fatal:true});
 let text='',bytes=0;
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)return text+decoder.decode();
   bytes+=value.byteLength;
   if(bytes>MAX_UI_REST_BYTES)throw Error('UI response exceeds limit');
   text+=decoder.decode(value,{stream:true});
  }
 }catch(error){try{await reader.cancel()}catch{}throw error}
 finally{reader.releaseLock()}
}