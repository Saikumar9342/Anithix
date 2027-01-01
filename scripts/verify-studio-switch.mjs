import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin=new URL(process.env.STUDIO_PREVIEW_ORIGIN||'http://127.0.0.1:4267');
assert(['127.0.0.1','localhost'].includes(origin.hostname),'Only run against loopback Studio mock preview');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
try{
 for(const width of [320,390,1280])for(const appearance of ['dark','light'])for(const reducedMotion of ['no-preference','reduce']){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion});
  try{
   await context.route('**/*',route=>new URL(route.request().url()).origin===origin.origin?route.continue():route.abort());
   await context.addInitScript(theme=>localStorage.setItem('anithix-studio:atelier-appearance',theme),appearance);
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(new URL('/admin/ui?tab=canvas&product=atom',origin).href,{waitUntil:'domcontentloaded'});
   await page.locator('.studio-halo[data-studio-appearance='+appearance+']').waitFor({timeout:60000});
   const screenControls=page.getByRole('button',{name:'Screen controls',exact:true});
   if(await screenControls.isVisible())await screenControls.click();
   await page.getByRole('navigation',{name:'Native editing sections'}).getByRole('button',{name:'Navigation',exact:true}).click();
   const tutorial=page.getByRole('switch',{name:'Tutorial enabled',exact:true}),arrows=page.getByRole('switch',{name:'Decorative card arrows',exact:true});
   await tutorial.waitFor({timeout:60000});
   async function geometry(locator,state){
    assert.equal(await locator.getAttribute('aria-checked'),String(state));
    await locator.scrollIntoViewIfNeeded();await page.waitForTimeout(250);
    const m=await locator.evaluate(el=>{const thumb=el.querySelector('[data-slot=switch-thumb]'),r=el.getBoundingClientRect(),s=thumb.getBoundingClientRect(),style=getComputedStyle(thumb);return {trackW:r.width,trackH:r.height,w:s.width,h:s.height,left:s.left-r.left,right:r.right-s.right,top:s.top-r.top,bottom:r.bottom-s.bottom,translate:style.translate,duration:style.transitionDuration,trackColor:getComputedStyle(el).backgroundColor,thumbColor:style.backgroundColor}});
    assert(Math.abs(m.trackW-36)<1&&Math.abs(m.trackH-21)<1,JSON.stringify(m));
    assert(Math.abs(m.w-15)<1&&Math.abs(m.h-15)<1,JSON.stringify(m));
    assert(m.left>=2.5&&m.right>=2.5&&m.top>=2.5&&m.bottom>=2.5,JSON.stringify(m));
    assert(Math.abs(m.top-m.bottom)<.8,JSON.stringify(m));
    assert(Math.abs((state?m.right:m.left)-3)<.8,JSON.stringify(m));
    const luma=rgb=>rgb.match(/[\d.]+/g).slice(0,3).map(x=>Number(x)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
    const colors=[luma(m.trackColor),luma(m.thumbColor)].sort((a,b)=>a-b);assert((colors[1]+.05)/(colors[0]+.05)>=3,JSON.stringify(m));
    assert.equal(m.translate,'none');if(reducedMotion==='reduce')assert(m.duration.split(',').every(d=>parseFloat(d)===0),JSON.stringify(m));
    return m;
   }
   await geometry(tutorial,true);await geometry(arrows,false);
   await tutorial.focus();await page.keyboard.press('Space');await geometry(tutorial,false);
   assert(await tutorial.evaluate(el=>document.activeElement===el&&getComputedStyle(el).outlineStyle!=='none'&&parseFloat(getComputedStyle(el).outlineWidth)>0),'Keyboard focus ring missing');
   await tutorial.press('Space');await geometry(tutorial,true);await arrows.click();await geometry(arrows,true);await arrows.click();await geometry(arrows,false);
   const step=page.getByRole('switch',{name:'Include Build your story',exact:true});
   await geometry(step,true);await step.click();await geometry(step,false);await step.click();await geometry(step,true);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow');
   assert.deepEqual(errors,[]);
   console.log('PASS',width,appearance,reducedMotion,'actual Atom tutorial switches, equal 3px insets, keyboard, no overflow');
  }finally{await context.close()}
 }
}finally{await browser.close()}
