export function stageSessionKey(session){
 try{const part=session.access_token.split(".")[1],claims=JSON.parse(atob(part.replace(/-/g,"+").replace(/_/g,"/")));if(claims.sub!==session.user.id||! /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(claims.session_id))return "";const totp=Array.isArray(claims.amr)?Math.max(0,...claims.amr.filter(x=>x?.method==="totp"&&Number.isSafeInteger(x.timestamp)).map(x=>x.timestamp)):0;return claims.sub+":"+claims.session_id+":"+claims.aal+":"+totp}catch{return ""}
}
export function freshTotp(session,now=Math.floor(Date.now()/1000)){
 if(!stageSessionKey(session))return false;
 try{const part=session.access_token.split(".")[1],claims=JSON.parse(atob(part.replace(/-/g,"+").replace(/_/g,"/")));return claims.aal==="aal2"&&claims.exp>now&&Array.isArray(claims.amr)&&claims.amr.some(x=>x.method==="totp"&&Number.isSafeInteger(x.timestamp)&&x.timestamp<=now&&now-x.timestamp<=600)}catch{return false}
}
