import Link from 'next/link';
import type {ReactNode} from 'react';
import {ArrowRight} from 'lucide-react';
import {BrandHeader,BrandFooter} from './BrandChrome';
export function InfoPage({kicker,title,accent,description,children}:{kicker:string;title:string;accent:string;description:string;children:ReactNode}){return <div className="brand-page"><BrandHeader/><main className="brand-main info-main"><section className="info-hero"><div><p className="brand-kicker">{kicker}</p><h1 className="brand-display">{title} <span>{accent}.</span></h1><p>{description}</p></div><div className="info-orbit" aria-hidden="true"><i/><i/><i/><b>A</b></div></section>{children}</main><BrandFooter/></div>}
export function InfoCards({items}:{items:readonly {label:string;title:string;description:string}[]}){return <div className="info-grid">{items.map((item,i)=><article className="info-card" key={item.title}><span className="brand-kicker">0{i+1} / {item.label}</span><h2>{item.title}</h2><p>{item.description}</p></article>)}</div>}
export function InfoLink({href,children}:{href:string;children:ReactNode}){return <Link href={href} className="brand-primary">{children}<ArrowRight size={18}/></Link>}
