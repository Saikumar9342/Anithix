import {PRODUCT_IDS} from '../ui-contract/ui-consumer.mjs';
import {validateDesignProduct,validateDesignProducts} from './design-consumer.mjs';
// The website extends only the separate design catalogue; UI and brand v1
// retain their established seven-product contract for frozen Orbis.
export const WEBSITE_DESIGN_ID='anithix';
export const DESIGN_PRODUCT_IDS=Object.freeze([...PRODUCT_IDS,WEBSITE_DESIGN_ID]);
export const WEBSITE_DESIGN_DEFAULT=validateDesignProduct({preset:'native',tokens:{
  background:'#151514',foreground:'#F9F7F0',surface:'#222220',surfaceForeground:'#F9F7F0',
  primary:'#E2CCA1',primaryForeground:'#161513',accent:'#C5A773',accentForeground:'#161513',
  border:'#4D4942',muted:'#2F2D28',mutedForeground:'#D0C7B7',
  radiusPx:12,spacePx:18,fontFamily:'system',motion:'standard',
}});
export const ATOM_DESIGN_DEFAULT=validateDesignProduct({preset:'native',tokens:{
  background:'#F0F0F0',foreground:'#141718',surface:'#FFFFFF',surfaceForeground:'#141718',
  primary:'#3448C5',primaryForeground:'#FFFFFF',accent:'#E7EBFF',accentForeground:'#283BA7',
  border:'#DADCE5',muted:'#E9EAF0',mutedForeground:'#526071',
  radiusPx:24,spacePx:16,fontFamily:'system',motion:'standard',
}});
export function catalogDesignProducts(value,{legacy=false}={}){
 const p=validateDesignProducts(value);
 const ids=legacy&&!Object.hasOwn(p,WEBSITE_DESIGN_ID)?PRODUCT_IDS:DESIGN_PRODUCT_IDS;
 if(Object.keys(p).length!==ids.length||ids.some(id=>!Object.hasOwn(p,id)))throw Error('Invalid design catalogue');
 return Object.freeze(Object.fromEntries(ids.map(id=>[id,p[id]])));
}
