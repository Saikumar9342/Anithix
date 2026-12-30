import {useId} from 'react';
import './studio-fold-mark.css';

/** Original Fold identity. The same three facets are used in the static SVG assets. */
export function StudioFoldMark({size=38,animated=false,tone}:{size?:number;animated?:boolean;tone?:'light'|'dark'}){
 const clip=useId();
 return <svg className="studio-fold-mark" data-fold-animated={animated?'true':undefined} data-fold-tone={tone} viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" focusable="false">
  {animated&&<defs><clipPath id={clip}><rect x=".8" y=".8" width="98.4" height="98.4" rx="23"/></clipPath></defs>}
  <rect className="fold-plate" x=".8" y=".8" width="98.4" height="98.4" rx="23" fill="var(--fold-plate,#171719)" stroke="var(--fold-edge,#343437)" strokeWidth="1.6"/>
  {animated&&<g clipPath={`url(#${clip})`}><path className="fold-sheen" d="M-43 -10H-22L45 110H24Z" fill="var(--fold-glint,#fff)" opacity=".09"/></g>}
  <polygon className="fold-facet fold-facet-one" points="19,75 43,21 57,21 33,75" fill="var(--fold-main,#F4F4F2)"/>
  <polygon className="fold-facet fold-facet-two" points="57,21 81,75 66,75 51,41" fill="var(--fold-secondary,#C4C5C7)"/>
  <polygon className="fold-facet fold-facet-three" points="37,57 59,49 64,60 33,72" fill="var(--fold-main,#F4F4F2)"/>
 </svg>
}
