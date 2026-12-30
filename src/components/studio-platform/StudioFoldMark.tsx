import {useId} from 'react';
import './studio-fold-mark.css';

/** Existing Anithix mark; animated authentication uses an optical trace, never a folding transform. */
export function StudioFoldMark({size=38,animated=false,tone}:{size?:number;animated?:boolean;tone?:'light'|'dark'}){
 const uid=useId(),mask=uid+'-trace',clip=uid+'-silhouette',gradient=uid+'-gold';
 const facets=<>
  <polygon className="fold-facet fold-facet-one" points="19,75 43,21 57,21 33,75" fill="var(--fold-main,#F4F4F2)"/>
  <polygon className="fold-facet fold-facet-two" points="57,21 81,75 66,75 51,41" fill="var(--fold-secondary,#C4C5C7)"/>
  <polygon className="fold-facet fold-facet-three" points="37,57 59,49 64,60 33,72" fill="var(--fold-main,#F4F4F2)"/>
 </>;
 return <svg className="studio-fold-mark" data-fold-animated={animated?'true':undefined} data-fold-tone={tone} viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" focusable="false">
  {animated&&<defs>
   <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
    <g stroke="white" strokeWidth="29" strokeLinecap="round" strokeLinejoin="round" fill="none">
     <path className="precision-trace precision-trace-left" pathLength="1" d="M24 79 L50 20"/>
     <path className="precision-trace precision-trace-right" pathLength="1" d="M50 20 L75 79"/>
     <path className="precision-trace precision-trace-bar" pathLength="1" d="M29 69 L67 53"/>
    </g>
   </mask>
   <clipPath id={clip}><polygon points="19,75 43,21 57,21 33,75"/><polygon points="57,21 81,75 66,75 51,41"/><polygon points="37,57 59,49 64,60 33,72"/></clipPath>
   <linearGradient id={gradient} x1="0" x2="1" y1="0" y2="0"><stop stopColor="var(--precision-gold)" stopOpacity="0"/><stop offset=".5" stopColor="var(--precision-gold)" stopOpacity=".85"/><stop offset="1" stopColor="var(--precision-gold)" stopOpacity="0"/></linearGradient>
  </defs>}
  <rect className="fold-plate" x=".8" y=".8" width="98.4" height="98.4" rx="23" fill="var(--fold-plate,#171719)" stroke="var(--fold-edge,#343437)" strokeWidth="1.6"/>
  {animated?<><g className="precision-mark-paint" mask={`url(#${mask})`}>{facets}</g>
   <g className="precision-highlights" clipPath={`url(#${clip})`} fill="none" stroke="var(--precision-gold)" strokeWidth="1.4" strokeLinecap="round">
    <path className="precision-line precision-line-left" pathLength="1" d="M25 75 L49 21"/>
    <path className="precision-line precision-line-right" pathLength="1" d="M52 22 L76 75"/>
    <path className="precision-line precision-line-bar" pathLength="1" d="M35 65 L61 55"/>
    <rect className="precision-glint" x="-42" y="6" width="34" height="87" transform="skewX(-13)" fill={`url(#${gradient})`} stroke="none"/>
   </g></>:facets}
 </svg>
}
