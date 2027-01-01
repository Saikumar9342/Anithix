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
 const bg=mix(dark?'#121416':'#F7F6F3',color,dark?.025:.012),sidebar=mix(dark?'#191B1E':'#F4F3F0',color,dark?.035:.018),card=mix(dark?'#202225':'#FEFDFB',color,dark?.035:.012),control=mix(dark?'#2A2D31':'#EEECE9',color,dark?.04:.025);
 const primary=readable(mix(color,dark?'#F8DDC7':'#201D1B',dark?.32:.36),card,dark?'#FFFFFF':'#000000',5.2);
 const active=mix(dark?'#292B2F':'#F0EEEA',color,dark?.13:.075),activeFg=readable(primary,active,dark?'#FFFFFF':'#000000',4.5),ink=accessibleOnColor(primary);
 const end=readable(mix(primary,dark?'#F4D8BE':'#2C2420',dark?.08:.08),card,dark?'#FFFFFF':'#000000',5);
 const sheenEnd=contrastRatio(ink,end)>=4.5?end:primary;
 const muted=readable(readable(dark?'#BFC1C2':'#65615E',card,dark?'#FFFFFF':'#000000'),control,dark?'#FFFFFF':'#000000');
 return Object.freeze({'--studio-product-glow':color,'--halo-bg':bg,'--halo-sidebar':sidebar,'--halo-card':card,'--halo-control':control,'--halo-border':mix(dark?'#414447':'#D7D4CF',color,dark?.06:.055),'--halo-divider':mix(dark?'#35373A':'#E5E2DE',color,.035),'--halo-fg':dark?'#EEEEED':'#292724','--halo-muted':muted,'--halo-strong':dark?'#FCFAF6':'#1F1D1B','--halo-primary':primary,'--halo-ink':ink,'--halo-selected':active,'--atelier-active':active,'--atelier-active-fg':activeFg,'--atelier-focus':primary,'--studio-iris':primary,'--studio-iris-surface':mix(card,color,.065),'--studio-rail-highlight':mix(sidebar,color,.055),'--studio-rail-end':bg,'--studio-plate-start':mix(card,color,.045),'--studio-plate-end':card,'--atelier-stage':mix(bg,color,.025),'--atelier-dot':mix(dark?'#404348':'#CDC9C3',color,.045),'--studio-action-sheen':'linear-gradient(120deg,'+primary+','+sheenEnd+')','--studio-selected-sheen':'linear-gradient(110deg,'+active+','+mix(card,color,.04)+')'});
}
