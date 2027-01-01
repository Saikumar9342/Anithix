'use client';
import type {ReactNode} from 'react';
import {LockKeyhole} from 'lucide-react';
import './studio-entrance-editorial.css';

export function StudioEntrance({verification,children}:{verification:boolean;children:ReactNode}){
 return <section className="studio-entrance entrance-editorial" aria-label={verification?'Private Studio verification':'Private Studio sign in'} data-auth-phase={verification?'verification':'signin'}>
  <div className="editorial-art" aria-hidden="true">
   <div className="editorial-image"/>
   <div className="editorial-caption"><span>THE DESIGN WORKSPACE</span><strong>Bring every product<br/> into focus.</strong><p>One place to shape what you build.</p></div>
  </div>
  <div className="editorial-form-area">
   <div className="editorial-form">
    <div className="editorial-kicker"><span className="editorial-dot"/><span>{verification?'OWNER VERIFICATION':'PRIVATE WORKSPACE'}</span></div>
    <h1>{verification?"Verify it's you":"Welcome back"}<span>.</span></h1>
    <p className="editorial-intro">{verification?'Enter the current six-digit code from your authenticator app.':'Sign in to manage the design, identity and configuration of your products.'}</p>
    <div className="editorial-actions">{children}</div>
    <div className="editorial-security"><LockKeyhole size={16}/><span>Access is restricted to the provisioned owner.</span></div>
   </div>
  </div>
 </section>;
}
