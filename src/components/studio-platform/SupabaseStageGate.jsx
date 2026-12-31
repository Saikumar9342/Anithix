"use client";
import {useEffect,useState,useCallback} from "react";
import Image from "next/image";
import {createClient} from "@supabase/supabase-js";
import "./supabase-stage.css";
function freshTotp(session,now=Math.floor(Date.now()/1000)){
 try{const part=session.access_token.split(".")[1],claims=JSON.parse(atob(part.replace(/-/g,"+").replace(/_/g,"/")));return claims.aal==="aal2"&&claims.exp>now&&Array.isArray(claims.amr)&&claims.amr.some(x=>x.method==="totp"&&Number.isSafeInteger(x.timestamp)&&x.timestamp<=now&&now-x.timestamp<=600)}catch{return false}
}
export function StageGate({role,origin,url,publishable,children,clientFactory=createClient}){
 const [client,setClient]=useState(null),[session,setSession]=useState(null),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[code,setCode]=useState(""),[factor,setFactor]=useState(""),[qr,setQr]=useState(""),[busy,setBusy]=useState(false),[msg,setMsg]=useState(""),[tick,setTick]=useState(0),[theme,setTheme]=useState("dark");
 useEffect(()=>{let mounted=true,stop=()=>{};Promise.resolve().then(()=>{
  if(!mounted||location.origin!==origin||window.parent!==window||!new RegExp("^https://anithix-"+role+"-qa(?:-[a-z0-9]{1,12})?\\.netlify\\.app$").test(origin||"")||!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url||"")||!/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(publishable||""))return;
  const c=clientFactory(url,publishable,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false}});setClient(c);
  const {data}=c.auth.onAuthStateChange((_e,s)=>{if(mounted){setSession(s);setTick(Math.floor(Date.now()/1000))}});stop=()=>data.subscription.unsubscribe();
  c.auth.getSession().then(r=>{if(mounted){setSession(r.data?.session??null);setTick(Math.floor(Date.now()/1000))}}).catch(()=>{});
 });return()=>{mounted=false;stop()}},[role,origin,url,publishable,clientFactory]);
 const fresh=Boolean(session&&tick>0&&freshTotp(session,tick));
 useEffect(()=>{if(!session)return;const timer=setInterval(()=>setTick(Math.floor(Date.now()/1000)),1000);return()=>clearInterval(timer)},[session]);
 useEffect(()=>{if(!client||!session||fresh)return;let active=true;client.auth.mfa.listFactors().then(r=>{if(active&&!r.error){const verified=r.data?.totp?.find(f=>f.status==="verified");if(verified)setFactor(verified.id)}}).catch(()=>{});return()=>{active=false}},[client,session,fresh]);
 const token=useCallback(async()=>{if(!client)throw Error("Staging session unavailable");const r=await client.auth.getSession(),s=r.data?.session;if(!s||!freshTotp(s))throw Error("Fresh authenticator verification required");const user=await client.auth.getUser(s.access_token);if(user.error||user.data?.user?.id!==s.user.id)throw Error("Staging identity unavailable");return s.access_token},[client]);
 async function run(task){if(busy)return;setBusy(true);setMsg("");try{await task()}catch{setMsg("Staging authentication was not completed. Check the sign-in or authenticator code.")}finally{setBusy(false)}}
 const signIn=e=>{e.preventDefault();void run(async()=>{const r=await client.auth.signInWithPassword({email,password});setPassword("");if(r.error)throw r.error;setSession(r.data.session)})};
 const enroll=()=>run(async()=>{const r=await client.auth.mfa.enroll({factorType:"totp",friendlyName:"Anithix QA staging"});if(r.error)throw r.error;setFactor(r.data.id);setQr(r.data.totp.qr_code)});
 const verify=e=>{e.preventDefault();void run(async()=>{const r=await client.auth.mfa.challengeAndVerify({factorId:factor,code});setCode("");if(r.error)throw r.error;setQr("");const current=await client.auth.getSession();setSession(current.data.session);setTick(Math.floor(Date.now()/1000))})};
 const logout=()=>run(async()=>{await client.auth.signOut({scope:"local"});setSession(null);setPassword("");setCode("");setQr("");setFactor("")});
 return <main className="qa-stage-shell" data-qa-theme={theme}><header className="qa-stage-header"><div><b>ANITHIX / {role.toUpperCase()}</b><span>PRIVATE QA STAGING · SYNTHETIC ONLY</span></div><div className="qa-stage-actions"><button type="button" onClick={()=>setTheme(theme==="dark"?"light":"dark")}>{theme==="dark"?"Light":"Dark"} theme</button>{session&&<button type="button" onClick={logout} disabled={busy}>Sign out</button>}</div></header>
 {!client?<section className="qa-stage-auth"><h1>Staging unavailable</h1><p>Requires the configured isolated staging site.</p></section>:!session?<section className="qa-stage-auth"><h1>Sign in to staging.</h1><p>Use only your provisioned QA account. No signup or live account connections.</p><form onSubmit={signIn}><label>Email<input type="email" value={email} autoComplete="username" onChange={e=>setEmail(e.target.value)} required/></label><label>Password<input type="password" value={password} autoComplete="current-password" onChange={e=>setPassword(e.target.value)} required/></label><button disabled={busy}>Sign in</button></form></section>:!fresh?<section className="qa-stage-auth"><h1>Authenticator verification.</h1><p>Required for staging review and read access. AAL2 is enforced on the server and database.</p>{!factor&&<button type="button" onClick={enroll} disabled={busy}>Enroll TOTP authenticator</button>}{qr&&<Image unoptimized width={180} height={180} className="qa-stage-qr" src={qr} alt="Scan this code with your authenticator"/>}{factor&&<form onSubmit={verify}><label>Authenticator code<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" value={code} onChange={e=>setCode(e.target.value)} required/></label><button disabled={busy||code.length!==6}>Verify</button></form>}</section>:<div className="qa-stage-content">{children({token,session,theme})}</div>}
 {msg&&<p role="alert" className="qa-stage-message">{msg}</p>}</main>
}
