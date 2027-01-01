
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin=new URL(process.env.STUDIO_PREVIEW_ORIGIN||'http://127.0.0.1:4295');
assert(['127.0.0.1','localhost'].includes(origin.hostname));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
const products=[['atom','Atom','Native mobile'],['orbis','Orbis','Web application'],['graviton','Graviton','Web application'],['lumen','Lumen','Portfolio website'],['forge','Forge','Backend prototype'],['univault','UniVault','Native mobile'],['pulse','Pulse','Native desktop']];
try{
 for(const width of [1920,1280,390])for(const theme of ['dark','light']){
  const context=await browser.newContext({viewport:{width,height:960},reducedMotion:'reduce'});
  try{
   await context.route('**/*',r=>new URL(r.request().url()).origin===origin.origin?r.continue():r.abort());
   await context.addInitScript(t=>localStorage.setItem('anithix-studio:atelier-appearance',t),theme);
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   const visit=async(path,sel)=>{await page.goto(new URL(path,origin).href,{waitUntil:'domcontentloaded',timeout:120000});await page.locator(sel).waitFor({timeout:60000});};
   const fit=async(label)=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow '+label+' '+width+' '+theme);
   for(const [id,name,kind] of products){
    const native=kind.startsWith('Native')||kind==='Backend prototype';
    await visit('/admin/ui?tab=canvas&product='+id,native?'.native-workspace-canvas':'.reference-workbench[data-single-selector=true]');
    assert.equal(await page.locator('#studio-design-products').count(),0);await fit(id+' Canvas');
    if(native)assert.equal(await page.locator('.native-workspace-canvas').getAttribute('data-product'),id);
    await visit('/admin/ui?tab=components&product='+id,native?'.platform-native-lab':'.clab-workbench-v3');
    assert.equal(await page.locator('.clab-workbench-v3').count(),native?0:1);
    if(native){assert.equal(await page.locator('.platform-native-lab').getAttribute('data-platform'),kind);assert.equal(await page.locator('.native-collection').count(),id==='atom'?1:0);}
    else assert((await page.locator('.lab-title').innerText()).includes(name));
    if(id==='atom'){
      await page.getByRole('button',{name:/Cards & surfaces/}).click();
      await page.getByRole('button',{name:'Notched',exact:true}).click();
      assert.equal(await page.locator('.native-collection').getAttribute('data-card-shape'),'notched');
      await page.getByRole('button',{name:/Login & identity/}).click();
      assert.equal(await page.locator('.native-collection').getAttribute('data-screen'),'Login');
      await page.getByRole('button',{name:'Light',exact:true}).click();assert.equal(await page.locator('.native-collection').getAttribute('data-login-tone'),'light');
      await page.getByRole('button',{name:/Tutorial & feedback/}).click();assert.equal(await page.locator('.native-collection').getAttribute('data-screen'),'Workspace');
      const search=page.getByRole('textbox',{name:'Find native component'});await search.fill('bottom navigation');assert.equal(await page.locator('.pnl-library nav button').count(),1);await search.fill('');
      await page.getByRole('button',{name:/Edit in Canvas/}).click();await page.locator('.native-workspace-canvas').waitFor();
    }
    await fit(id+' Components');
    await visit('/admin/ui?tab=canvas&mode=foundation&product='+id,native?'.platform-native-lab':'.design-panel');assert.equal(await page.locator('.design-panel').count(),native?0:1);if(!native)assert.equal(await page.locator('.design-profile-list>div').count(),3);await fit(id+' Theme');
    await visit('/admin/ui?tab=identity&product='+id,'.identity-studio-redesign');assert((await page.getByRole('tabpanel',{name:'Identity'}).innerText()).includes(name));await fit(id+' Identity');
    await visit('/admin/ui?tab=projects&product='+id,'.pw-root');assert.equal((await page.locator('.pw-product-title h2').innerText()).trim(),name);await fit(id+' Projects');
    await visit('/admin/ui?tab=code&product='+id,'.code-workspace');assert((await page.locator('.cw-heading').innerText()).includes(name));await fit(id+' Code');
    console.log('PASS',width,theme,id,kind,'Canvas · Components · Theme · Identity · Projects · Code');
   }

   if(width===1920&&theme==='dark'){
    await visit('/admin/ui?tab=components&product=orbis','.clab-workbench-v3');
    for(const n of ['Atom','UniVault','Pulse','Forge','Lumen','Graviton','Orbis']){
      await page.getByRole('combobox',{name:'Workspace product'}).click();
      await page.getByRole('option',{name:n,exact:true}).click();
      const native=['Atom','UniVault','Pulse','Forge'].includes(n);
      await page.locator(native?'.platform-native-lab':'.clab-workbench-v3').waitFor();
      assert.equal(await page.locator('.clab-workbench-v3').count(),native?0:1);
      assert.equal(await page.locator('.native-collection').count(),n==='Atom'?1:0);
    }
    console.log('PASS in-place product switching across all seven component catalogs');
   }
   assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
}finally{await browser.close()}
