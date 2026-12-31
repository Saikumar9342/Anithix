'use client';
import Link from 'next/link';
import {ArrowRight,ArrowUpRight,Search,SlidersHorizontal,LayoutGrid,List,ChevronDown,ChevronLeft,ChevronRight,Compass,Users,Info,CheckCircle2} from 'lucide-react';
import {useState,useMemo,type CSSProperties} from 'react';
import {catalogForPreview,PREVIEW,type ProductId,CATALOG} from '@/lib/brand-manifest';
import {useBrand} from './BrandProvider';
import {ProductIcon,ProductVisual} from './ProductVisual';
import './product-polish.css';

export function ProductAtlas(){
 const {manifest}=useBrand(),[filter,setFilter]=useState('All products'),[search,setSearch]=useState(''),[layout,setLayout]=useState<'grid'|'list'>('grid');
 const catalog=catalogForPreview(),categories=['All products',...new Set(catalog.map(p=>p.category))];
 const items=useMemo(()=>catalog.filter(p=>(filter==='All products'||p.category===filter)&&`${manifest.products[p.id].name} ${p.category} ${p.tagline} ${p.description}`.toLowerCase().includes(search.trim().toLowerCase())),[catalog,filter,search,manifest]);
 const countAvailable=catalog.filter(p=>p.status==='Available'&&p.url).length;
 return <section className="atlas atlas-v2" id="products">
  <div className="atlas-heading"><div><p className="brand-kicker"><span className="atlas-kicker-dot"/> ANITHIX PRODUCT UNIVERSE</p><h2 className="brand-display">Explore the ecosystem<span>.</span></h2><p className="atlas-copy">Independent products for real workflows. One connected design language.</p></div><div className="atlas-stat-row"><div className="atlas-stat"><LayoutGrid size={17}/><strong>{catalog.length}</strong><span>{PREVIEW?'Preview catalog':'Products'}</span></div><div className="atlas-stat"><CheckCircle2 size={17}/><strong>{countAvailable}</strong><span>Verified links</span></div></div></div>
  <div className="atlas-controls"><div className="atlas-filter-group"><label className="catalog-search"><Search size={18}/><input placeholder="Find a product" value={search} onChange={e=>setSearch(e.target.value)} aria-label="Search products"/></label><label className="atlas-category"><SlidersHorizontal size={16}/><select value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Product categories">{categories.map(c=><option key={c} value={c}>{c}</option>)}</select><ChevronDown size={15}/></label></div><div className="atlas-view-group"><span className="atlas-results" role="status">{items.length} {items.length===1?'product':'products'}</span><div className="atlas-view"><button aria-label="Grid view" title="Grid view" aria-pressed={layout==='grid'} onClick={()=>setLayout('grid')}><LayoutGrid size={17}/></button><button aria-label="List view" title="List view" aria-pressed={layout==='list'} onClick={()=>setLayout('list')}><List size={18}/></button></div></div></div>
  <div className={'atlas-grid '+(layout==='list'?'atlas-list':'')}>{items.map((p)=>{const b=manifest.products[p.id];return <article className="atlas-card" key={p.id} style={{'--mark':b.theme.primary,'--accent':b.theme.accent} as CSSProperties}>
    <div className="atlas-visual"><ProductVisual id={p.id} brand={b} compact/><span className="atlas-visual-label">Workflow preview</span></div>
    <div className="atlas-card-content"><div className="card-id"><ProductIcon id={p.id} brand={b}/><div><h3 style={{fontFamily:b.headingFont==='system'?'system-ui':undefined}}>{b.name}</h3><p>{p.category}</p></div><span className={`product-status ${p.status==='Available'?'available':''}`}><i/>{p.status}</span></div>
    <div className="card-copy"><h4>{p.tagline}</h4><p>{b.description||p.description}</p></div>
    <div className="card-footer"><Link href={`/products/${p.id}`} className="card-link">Explore product <ArrowRight size={16}/></Link>{p.url?<a href={p.url} target="_blank" rel="noreferrer" className="atlas-open" title={`Open ${b.name}`} aria-label={`Open ${b.name}`}><ArrowUpRight size={18}/></a>:<span className="domain-pending">{p.domain} · proposed</span>}</div></div>
   </article>})}</div>
   {!items.length&&<div className="empty-catalog"><Search size={26}/><strong>No matching product</strong><p>Try another category or search.</p><button className="brand-secondary" onClick={()=>{setSearch('');setFilter('All products')}}>Clear filters</button></div>}
 </section>
}
export function ProductDetail({id}:{id:ProductId}){
 const p=CATALOG.find(x=>x.id===id)!,{manifest}=useBrand(),brand=manifest.products[id],[step,setStep]=useState(0);
 const related=catalogForPreview().filter(x=>x.id!==id).slice(0,3);
 return <article className="product-detail detail-v2" style={{'--mark':brand.theme.primary,'--accent':brand.theme.accent} as CSSProperties}>
   <nav aria-label="Product breadcrumb" className="detail-breadcrumb"><Link href="/products"><ChevronLeft size={16}/> All products</Link><ChevronRight size={14}/><span>{brand.name}</span></nav>
   <div className="detail-hero">
    <div className="detail-intro"><div className="detail-identity"><ProductIcon id={id} brand={brand}/><span className="brand-kicker">{p.category}</span><span className={`product-status ${p.status==='Available'?'available':''}`}><i/>{p.status}</span></div><h1 className="brand-display" style={{fontFamily:brand.headingFont==='system'?'system-ui':undefined}}>{brand.name}<span>.</span></h1><h2>{p.tagline}</h2><p>{brand.description||p.description}</p><div className="detail-actions">{p.url?<a className="brand-primary" href={p.url} target="_blank" rel="noreferrer">Open {brand.name} <ArrowUpRight size={17}/></a>:<div className="detail-notlive"><Info size={18}/><div><strong>{p.domain}</strong><span>Proposed / not verified for this product</span></div></div>}<a href="#workflow" className="brand-secondary">Explore workflow <ArrowRight size={16}/></a></div></div>
    <section className="detail-demo" aria-label="Illustrated product workflow"><div className="detail-demo-top"><span><i/> Interactive walkthrough</span><small>Illustration · sample only</small></div><ProductVisual id={id} brand={brand} step={step}/><div className="detail-demo-bottom"><div><small>STEP {String(step+1).padStart(2,'0')} / 03</small><strong>{p.workflow[step]}</strong></div><div className="detail-step-nav"><button onClick={()=>setStep(i=>Math.max(0,i-1))} disabled={step===0} aria-label="Previous workflow step"><ChevronLeft size={19}/></button><button onClick={()=>setStep(i=>Math.min(2,i+1))} disabled={step===2} aria-label="Next workflow step"><ChevronRight size={19}/></button></div></div></section>
   </div>
   <section className="detail-workflow" id="workflow"><div><p className="brand-kicker">THE EXPERIENCE</p><h2 className="brand-display">How it works<span>.</span></h2><p>Three steps guide you through the product concept. This walkthrough is not a live session.</p></div><div className="workflow-steps">{p.workflow.map((s,i)=><button key={s} aria-pressed={step===i} onClick={()=>setStep(i)}><span>0{i+1}</span><strong>{s}</strong><ArrowRight size={17}/></button>)}</div></section>
   <div className="detail-bottom"><section><div className="detail-info-icon"><Users size={21}/></div><p className="brand-kicker">WHO IT&apos;S FOR</p><h3>{p.audience}</h3><p>{p.outcome}</p></section><section><div className="detail-info-icon"><Compass size={21}/></div><p className="brand-kicker">RELEASE STATUS</p><h3>{p.status}</h3><p>{p.note}</p></section></div>
   <section className="detail-related"><div><p className="brand-kicker">KEEP EXPLORING</p><h2 className="brand-display">More products<span>.</span></h2></div><div className="detail-related-grid">{related.map(q=>{const b=manifest.products[q.id];return <Link href={`/products/${q.id}`} key={q.id} className="detail-related-link" style={{'--mark':b.theme.primary} as CSSProperties}><ProductIcon id={q.id} brand={b}/><div><strong>{b.name}</strong><small>{q.category}</small></div><ArrowRight size={18}/></Link>})}</div></section>
 </article>
}
