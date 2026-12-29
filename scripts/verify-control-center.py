"""Local transport fixture, not real product data or a live deployment."""
from playwright.sync_api import sync_playwright, expect
from urllib.parse import urlparse
import json,os
BASE='http://127.0.0.1:4198'
ORIGINS={'orbis.anithix.com':'orbis','graviton-staging.anithix.com':'graviton','lumen.anithix.com':'lumen'}
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/tmp/studio-control-chromium/chromium',args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':1440,'height':900});errors=[];external=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 def route(r):
  u=urlparse(r.request.url)
  if r.request.url.startswith(BASE+'/'):r.continue_();return
  if u.hostname in ORIGINS and u.path in ['/studio-preview','/studio-website-preview']:
   product=ORIGINS[u.hostname]
   r.fulfill(status=200,content_type='text/html',body=f'''<!doctype html><title>Local protocol test fixture</title><h1>TRANSPORT FIXTURE — {product}</h1><p id="config"></p><script>const nonce=new URLSearchParams(location.search).get('nonce'),base={{schemaVersion:1,nonce,productId:{json.dumps(product)}}};addEventListener('message',e=>{{if(e.origin!=={json.dumps(BASE)}||e.source!==parent||e.data.type!=='ANITHIX_UI_PREVIEW_CONFIG'||e.data.productId!==base.productId||e.data.nonce!==nonce)return;document.querySelector('#config').textContent=JSON.stringify(e.data.config);parent.postMessage({{...base,type:'ANITHIX_UI_PREVIEW_APPLIED',requestId:e.data.requestId}},e.origin)}});parent.postMessage({{...base,type:'ANITHIX_UI_PREVIEW_READY'}},{json.dumps(BASE)});</script>''');return
  external.append(r.request.url);r.abort()
 page.route('**/*',route)
 assert page.goto(BASE+'/admin/ui',wait_until='networkidle').status==200
 expect(page.get_by_text('Actual app confirmed this view')).to_be_visible(timeout=12000)
 page.get_by_role('button',name='Presets',exact=True).click();expect(page.locator('[data-preset]')).to_have_count(8)
 for category,label,new in [('Structure','Spacing density','roomy'),('Structure','Content layout','wide-gallery'),('Surfaces','Corners','pill'),('Surfaces','Modal','bottom-sheet'),('Feedback','Table rows','cards'),('Feedback','Loading','ring')]:
  page.get_by_role('button',name=category,exact=True).click();page.get_by_role('button',name='Choose '+label,exact=True).click();expect(page.locator('.variant-grid button')).to_have_count(8);page.locator('button[data-option-value='+new+']').click();expect(page.frame_locator('.real-device iframe').locator('#config')).to_contain_text(new)
 page.get_by_role('button',name='Reset',exact=True).click();expect(page.frame_locator('.real-device iframe').locator('#config')).to_have_text('{}')
 page.get_by_role('button',name='Presets',exact=True).click()
 page.locator('[data-preset=creator]').click()
 expect(page.get_by_text('Actual app confirmed this view')).to_be_visible()
 child=page.frame_locator('.real-device iframe');expect(child.locator('#config')).to_contain_text('media-first');expect(child.locator('#config')).to_contain_text('sheet')
 page.get_by_role('button',name='Undo last change').click();expect(child.locator('#config')).to_have_text('{}')
 page.locator('[data-preset=focus]').click();expect(child.locator('#config')).to_contain_text('rail')
 expect(page.get_by_role('button',name='Save draft')).to_be_enabled()
 page.get_by_role('button',name='Save draft').click();page.get_by_role('button',name='Review & publish').click();page.get_by_role('button',name='Confirm',exact=True).click();expect(page.get_by_text('Simulation revision 1 created.')).to_be_visible()
 page.get_by_role('button',name='Published',exact=True).click();expect(child.locator('#config')).to_have_text('null')
 page.get_by_role('button',name='Draft',exact=True).click()
 page.get_by_role('button',name='Expand canvas',exact=True).click();expect(page.locator('.ui-inspector')).to_be_hidden();page.get_by_role('button',name='Show inspector',exact=True).click();expect(page.locator('.ui-inspector')).to_be_visible()
 page.get_by_role('button',name='Graviton',exact=False).first.click();expect(page.get_by_text('Actual app confirmed this view')).to_be_visible();expect(page.get_by_role('button',name='Save draft')).to_be_disabled();expect(page.get_by_role('button',name='Review & publish')).to_be_disabled()
 page.get_by_role('button',name='Structure',exact=True).click();expect(page.get_by_role('button',name='Choose Navigation')).to_have_count(0);page.get_by_role('button',name='Choose Spacing density').click();page.locator('button[data-option-value=compact]').click();expect(page.frame_locator('.real-device iframe').locator('#config')).to_contain_text('compact')
 page.get_by_role('button',name='Atom',exact=False).first.click();expect(page.get_by_text('Native mobile',exact=True).last).to_be_visible();expect(page.get_by_text('A secure native preview connection is required; browser',exact=False)).to_have_count(0);expect(page.locator('.real-device iframe')).to_have_count(0);expect(page.get_by_role('button',name='Desktop',exact=True)).to_be_disabled()
 page.get_by_role('button',name='Forge',exact=False).first.click();expect(page.get_by_text('The source has backend routes but no real standalone UI to embed.')).to_be_visible();expect(page.locator('.real-device iframe')).to_have_count(0)
 page.get_by_role('button',name='Orbis',exact=False).first.click();expect(page.get_by_text('Actual app confirmed this view')).to_be_visible();expect(page.frame_locator('.real-device iframe').locator('#config')).to_contain_text('rail')
 page.get_by_role('button',name='Presets',exact=True).click();page.screenshot(path='/tmp/studio-control-center-desktop.png',full_page=True)
 for w in [1440,1024,820,390,320]:
  page.set_viewport_size({'width':w,'height':900});page.wait_for_timeout(100)
  assert not page.evaluate('document.documentElement.scrollWidth>innerWidth'),f'viewport overflow {w}'
  if w<=700:
   page.get_by_role('button',name='Inspector',exact=True).click();expect(page.locator('.ui-inspector')).to_be_visible();assert not page.evaluate('document.documentElement.scrollWidth>innerWidth'),f'inspector overflow {w}'
   page.get_by_role('button',name='Preview',exact=True).click();expect(page.locator('.ui-canvas')).to_be_visible()
 page.screenshot(path='/tmp/studio-control-center-mobile.png',full_page=True)
 assert not errors,errors
 print('PASS: 8 preset controls, undo, receipt, publication simulation, focus canvas, per-product capability isolation, disconnected native/backend, 5 responsive widths. Transport fixture only; no real data or cloud writes.')
 print('Blocked unexpected external URLs:',len(external))
 browser.close()
