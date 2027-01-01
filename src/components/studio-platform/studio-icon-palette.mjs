// Product icon colours are sampled locally from the already-approved image.
// No external image requests, profile mutation or published app changes.
import {contrastRatio,accessibleOnColor} from '../../lib/brand-contract/brand-consumer.mjs';
const hex=/^#[\da-f]{6}$/i;
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const toHex=a=>'#'+a.map(x=>Math.round(Math.max(0,Math.min(255,x))).toString(16).padStart(2,'0')).join('').toUpperCase();
const mix=(a,b,t)=>toHex(rgb(a).map((n,i)=>n+(rgb(b)[i]-n)*t));
function readable(seed,bg,toward,min=4.5){let value=seed;for(let i=0;i<24&&contrastRatio(value,bg)<min;i++)value=mix(value,toward,.13);return contrastRatio(value,bg)>=min?value:toward}
export function sampleIconAccent(pixels){
 if(!pixels||pixels.length%4!==0||pixels.length<4)return null;
 const bins=Array.from({length:12},()=>({weight:0,channels:[0,0,0],count:0}));
 let eligible=0;
 for(let i=0;i<pixels.length;i+=4){
  const [r,g,b,a]=[pixels[i],pixels[i+1],pixels[i+2],pixels[i+3]];
  if(a<160)continue;const high=Math.max(r,g,b),low=Math.min(r,g,b),delta=high-low;
  if(high<48||delta<43||delta/high<.22||low>218)continue;
  let h=high===r?(g-b)/delta:high===g?(b-r)/delta+2:(r-g)/delta+4;h=(h*60+360)%360;
  const bin=bins[Math.floor((h+15)%360/30)],weight=(delta/255)*(0.4+high/255)*(a/255);
  bin.weight+=weight;bin.count++;bin.channels[0]+=r*weight;bin.channels[1]+=g*weight;bin.channels[2]+=b*weight;eligible++;
 }
 if(eligible<Math.max(8,pixels.length/4*.015))return null;
 const bin=bins.reduce((max,b)=>b.weight>max.weight?b:max,bins[0]);if(!bin.weight)return null;
 return toHex(bin.channels.map(n=>n/bin.weight));
}
export function studioIconPalette(seed,appearance='dark'){
 const color=hex.test(seed??'')?seed.toUpperCase():'#D6AB72',dark=appearance==='dark';
 const bg=mix(dark?'#10111A':'#F3EFE9',color,dark?.075:.06),sidebar=mix(dark?'#1A1B25':'#ECE7E1',color,dark?.15:.13),card=mix(dark?'#1B1D28':'#FFFAF4',color,dark?.12:.035),control=mix(dark?'#292B37':'#F0EBE7',color,dark?.15:.09);
 const primary=readable(mix(color,dark?'#FFF2D7':'#211A1D',dark?.48:.4),card,dark?'#FFFFFF':'#000000',5.2);
 const active=mix(dark?'#262430':'#F0E6DC',color,dark?.24:.20),activeFg=readable(primary,active,dark?'#FFFFFF':'#000000',4.5),ink=accessibleOnColor(primary);
 const end=readable(mix(primary,dark?'#F9D2A4':'#2E1820',dark?.15:.12),card,dark?'#FFFFFF':'#000000',5);
 const sheenEnd=contrastRatio(ink,end)>=4.5?end:primary;
 const muted=readable(readable(dark?'#BEB6CA':'#625862',card,dark?'#FFFFFF':'#000000'),control,dark?'#FFFFFF':'#000000');
 return Object.freeze({'--studio-product-glow':color,'--halo-bg':bg,'--halo-sidebar':sidebar,'--halo-card':card,'--halo-control':control,'--halo-border':mix(dark?'#4B4856':'#C4BAB9',color,dark?.22:.18),'--halo-divider':mix(dark?'#373541':'#DDD3CC',color,.13),'--halo-fg':dark?'#F0EBF3':'#30242F','--halo-muted':muted,'--halo-strong':dark?'#FFF9F4':'#251B28','--halo-primary':primary,'--halo-ink':ink,'--halo-selected':active,'--atelier-active':active,'--atelier-active-fg':activeFg,'--atelier-focus':primary,'--studio-iris':primary,'--studio-iris-surface':mix(card,color,.15),'--studio-rail-highlight':mix(sidebar,color,.24),'--studio-rail-end':bg,'--studio-plate-start':mix(card,color,.13),'--studio-plate-end':card,'--atelier-stage':mix(bg,color,.06),'--atelier-dot':mix(dark?'#42404D':'#C4BDBA',color,.16),'--studio-action-sheen':'linear-gradient(120deg,'+primary+','+sheenEnd+')','--studio-selected-sheen':'linear-gradient(110deg,'+active+','+mix(card,color,.12)+')'});
}
