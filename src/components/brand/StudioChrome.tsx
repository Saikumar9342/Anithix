'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {SlidersHorizontal,Palette,ShieldCheck,HelpCircle} from 'lucide-react';
import type {ReactNode} from 'react';
import './studio-shell.css';
export function StudioChrome({children}:{children:ReactNode}){
 const path=usePathname();
 return <div className="studio-shell brand-page"><header className="studio-shell-top"><div className="studio-shell-brand"><Link href="/admin/ui" className="brand-wordmark" aria-label="Anithix Studio home">ANITHIX<span>.</span></Link><span className="studio-shell-label">STUDIO</span></div><nav aria-label="Studio configuration"><Link href="/admin/ui" aria-current={path==='/admin/ui'?'page':undefined}><SlidersHorizontal size={17}/> <span>UI</span></Link><Link href="/admin/brand" aria-current={path==='/admin/brand'?'page':undefined}><Palette size={17}/> <span>Identity</span></Link></nav><div className="studio-shell-end"><span className="studio-private"><ShieldCheck size={16}/> Private</span><details className="studio-help"><summary aria-label="Studio help"><HelpCircle size={20}/></summary><div><strong>Configuration only</strong><p>Save changes privately, review, then explicitly publish a new revision. Unsupported products remain preview-only. Restore any version as a new draft.</p></div></details></div></header><main className="studio-shell-main brand-main admin-main">{children}</main></div>
}
