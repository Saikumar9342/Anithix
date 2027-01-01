import assert from 'node:assert/strict';
import {chromium} from 'playwright';
// Local signed-out Studio only; block all non-loopback requests. No credentials or sign-in actions.
const origin=new URL(process.env.STUDIO_LOGIN_ORIGIN||'http://127.0.0.1:4316').origin;
assert.equal(new URL(origin).hostname,'127.0.0.1');
const b=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
try{
 const ctx=await b.newContext({viewport:{width:1536,height:742},reducedMotion:'reduce'});
 await ctx.addInitScript(()=>localStorage.setItem('anithix-studio:atelier-appearance','light'));
 await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin+'/admin/ui',{waitUntil:'domcontentloaded',timeout:90000});
 await p.getByRole('heading',{name:'Welcome back.'}).waitFor({timeout:90000});
 const sizes=[[1536,742],[1920,900],[1280,720],[1024,768],[768,1024],[390,844],[320,700]];
 for(const [width,height] of sizes){
  await p.setViewportSize({width,height});
  for(const theme of ['light','dark']){
   const shell=p.locator('.studio-halo');
   if(await shell.getAttribute('data-studio-appearance')!==theme)await p.getByRole('button',{name:theme==='dark'?'Switch to dark theme':'Switch to light theme'}).click();
   const art=p.locator('.editorial-image'),form=p.locator('.editorial-form'),button=p.getByRole('button',{name:'Continue with Google'});
   await p.waitForFunction(async t=>{const s=getComputedStyle(document.querySelector('.editorial-image'));const url=s.backgroundImage.match(/url\("?(.*?)"?\)/)?.[1];if(!url||!url.includes(t==='light'?'porcelain-sculpture.webp':'eclipse-sculpture.webp'))return false;const i=new Image();i.src=url;await i.decode();return i.naturalWidth>100},theme);
   const props=await p.evaluate(()=>{const art=document.querySelector('.editorial-art'),im=document.querySelector('.editorial-image'),ent=document.querySelector('.entrance-editorial'),form=document.querySelector('.editorial-form'),caption=document.querySelector('.editorial-caption');const rect=e=>{const b=e.getBoundingClientRect();return [Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]};return {scroll:document.documentElement.scrollWidth,w:innerWidth,art:rect(art),form:rect(form),caption:rect(caption),radius:getComputedStyle(art).borderRadius,bg:getComputedStyle(art).backgroundColor,entranceBg:getComputedStyle(ent).backgroundColor,mask:getComputedStyle(im).maskImage,captionColor:getComputedStyle(caption.querySelector('strong')).color,blend:getComputedStyle(im).mixBlendMode}});
   assert(props.scroll<=width+1,JSON.stringify(props)); assert.equal(props.radius,'0px');assert.equal(props.bg,'rgba(0, 0, 0, 0)');assert.notEqual(props.mask,'none');assert.equal(props.blend,theme==='light'?'multiply':'screen');assert.equal(props.entranceBg,theme==='light'?'rgb(255, 250, 244)':'rgb(16, 16, 17)');assert(await button.isVisible());assert(await button.isEnabled());
   const br=await button.boundingBox();assert(br.width>=44&&br.height>=44);if(width>900)assert(br.x>props.art[0]+props.art[2]-4);else assert(br.y>props.art[1]+props.art[3]);
   console.log('PASS',width,height,theme,JSON.stringify({art:props.art,form:props.form,caption:props.caption,background:props.entranceBg,blend:props.blend}));
   if(process.env.ENTRANCE_SCREENSHOTS==='1'&&[1536,1920,390].includes(width))await p.screenshot({path:(process.env.TEMP||'/tmp')+'/anithix-entrance-'+width+'-'+theme+'.png',fullPage:true});
  }
 }
 assert.deepEqual(errors,[]);
 await ctx.close();
}finally{await b.close()}
