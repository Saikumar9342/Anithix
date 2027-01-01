import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const localCss=await readFile(new URL('./atom-canvas-local/canvas.css',import.meta.url),'utf8');
const hostCss=await readFile(new URL('../src/components/brand/hosted-atom-canvas.css',import.meta.url),'utf8');
const localHtml=(await readFile(new URL('./atom-canvas-local/canvas.html',import.meta.url),'utf8')).replace(/<link[^>]+>/,'<style>'+localCss+'</style>').replace(/<script[^>]+><\/script>/,'');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
try{
 for(const [width,height,stageWidth] of [[1920,1080,1450],[1536,864,1000],[1280,900,820],[1137,882,1137],[390,900,370]]){
  const page=await browser.newPage({viewport:{width,height}});
  await page.setContent('<style>body{margin:0;background:#161719;color:#f2eee7}.outer{height:70px}.hosted-atom-canvas{max-width:'+stageWidth+'px;margin:auto}'+hostCss+'</style><div class=outer>Studio shell test fixture</div><section class=hosted-atom-canvas data-state=live><header><div><strong>Atom Native Canvas</strong><small>Live synthetic emulator</small></div><button id=focus>Maximize display</button></header><iframe title="Synthetic native frame"></iframe><small>Local preview only</small></section>');
  await page.evaluate(({html})=>{const section=document.querySelector('section'),frame=section.querySelector('iframe');frame.srcdoc=html;const measure=()=>{const available=Math.floor(innerHeight-Math.max(frame.getBoundingClientRect().top,0)-6);frame.style.height=Math.max(frame.clientWidth<=560?1120:400,available)+'px'};measure();document.addEventListener('fullscreenchange',measure);window.addEventListener('resize',measure);document.querySelector('#focus').onclick=()=>document.fullscreenElement?document.exitFullscreen():section.requestFullscreen();},{html:localHtml});
  const frame=page.frameLocator('iframe');
  await frame.locator('#pair').waitFor();
  await frame.locator('main').evaluate(main=>{
   const doc=main.ownerDocument;doc.getElementById('pair').hidden=true;doc.getElementById('live').hidden=false;doc.getElementById('disconnect').hidden=false;doc.getElementById('waiting').hidden=true;
   const img=doc.getElementById('frame');img.hidden=false;img.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"><rect width="1080" height="1920" fill="#e8decc"/><text x="100" y="250" font-size="100">Synthetic</text></svg>');
   for(const name of ['Card radius','Card padding','Gallery gap','Dock height','Toolbar icon','Card height']){const label=doc.createElement('label'),span=doc.createElement('span'),range=doc.createElement('input');span.textContent=name+' 24 px';range.type='range';label.append(span,range);doc.getElementById('sliders').append(label)}
  });
  await frame.locator('#frame').evaluate(img=>img.decode());
  const measure=()=>frame.locator('main').evaluate(main=>{const d=main.ownerDocument,w=d.defaultView,img=d.querySelector('#frame'),b=img.getBoundingClientRect();return {width:b.width,height:b.height,vw:w.innerWidth,vh:w.innerHeight,sw:d.documentElement.scrollWidth,sh:d.documentElement.scrollHeight}});
  const verify=m=>{assert(m.sw<=m.vw+1&&m.sh<=m.vh+1,'Nested overflow '+JSON.stringify(m));assert(Math.abs(m.width/m.height-9/16)<.015,'Frame distortion '+JSON.stringify(m))};
  const closed=await measure();verify(closed);if(width!==390)assert(closed.height>=700,JSON.stringify(closed));
  await frame.locator('#geometryPanel summary').click();const open=await measure();verify(open);
  await frame.locator('#geometryPanel summary').click();
  if(width!==390){await page.locator('#focus').click();await page.waitForFunction(()=>document.fullscreenElement!==null);const full=await measure();verify(full);assert(full.height>=closed.height,JSON.stringify({closed,full}));await page.locator('#focus').click();await page.waitForFunction(()=>document.fullscreenElement===null);assert(await frame.locator('#frame').isVisible());console.log(width+'x'+height+' closed '+Math.round(closed.width)+'x'+Math.round(closed.height)+' open '+Math.round(open.width)+'x'+Math.round(open.height)+' fullscreen '+Math.round(full.width)+'x'+Math.round(full.height))}
  else console.log(width+'x'+height+' closed '+Math.round(closed.width)+'x'+Math.round(closed.height)+' open '+Math.round(open.width)+'x'+Math.round(open.height));
  await page.close();
 }
}finally{await browser.close()}
