/** Public-only response for already validated native Atom snapshots. No writes. */
export const ATOM_PUBLISHED_REVALIDATE_SECONDS=5;
export const ATOM_PUBLISHED_CACHE='public, max-age=0, s-maxage=5, must-revalidate, stale-if-error=60';
export function atomPublishedResponse(snapshot:{revision:number},kind:'native-design'|'atom-appearance',request?:Request){
 if(!Number.isSafeInteger(snapshot.revision)||snapshot.revision<1)throw Error('Invalid published revision');
 const etag=`"${kind}-v${snapshot.revision}"`,headers={'Cache-Control':ATOM_PUBLISHED_CACHE,ETag:etag};
 const match=request?.headers.get('if-none-match');
 // Only compare after the current validated snapshot was read. Outages and
 // malformed/disabled publications remain 503, never falsely report 304.
 if(match&&match.length<=1024&&match.split(',').some(value=>{const t=value.trim();return t==='*'||t===etag||t==='W/'+etag}))return new Response(null,{status:304,headers});
 return Response.json(snapshot,{headers});
}
