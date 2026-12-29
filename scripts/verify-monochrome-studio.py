"""Monochrome regression fixture: run against PREVIEW build with external requests blocked."""
from playwright.sync_api import sync_playwright,expect
from urllib.parse import urlparse
import json, pathlib, os
APP=os.environ.get('STUDIO_PREVIEW_ORIGIN','http://127.0.0.1:4267')
def allow(r):
 if urlparse(r.request.url).netloc==urlparse(APP).netloc:r.continue_()
 else:r.abort()
def no_overflow(page,w,stage):
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),f'{w}: {stage} overflow'
with sync_playwright() as p:
 for width in [1536,390,320]:
  browser=p.chromium.launch(executable_path=os.environ.get('STUDIO_CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote','--single-process'])
  page=browser.new_page(viewport={'width':width,'height':950},reduced_motion='reduce',accept_downloads=True)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.route('**/*',allow)
  page.goto(APP+'/admin/ui');tabs=page.get_by_role('tablist',name='Studio workspace')
  expect(tabs.get_by_role('tab',name='Canvas')).to_have_attribute('aria-selected','true')
  page.get_by_role('combobox',name='Workspace product').select_option('graviton')
  no_overflow(page,width,'canvas')
  tabs.get_by_role('tab',name='Identity').click()
  identity=page.locator('#workspace-panel-identity')
  expect(identity).to_be_visible()
  sig=identity.get_by_role('region',name='Signature app icon')
  expect(sig).to_be_visible(); sig.get_by_role('button',name='Use in draft').click()
  expect(sig.get_by_role('status')).to_contain_text('Signature icon placed in draft')
  sig.get_by_role('button',name='Preview motion').click()
  expect(sig.get_by_text('Loading animation preview')).to_be_visible()
  assert page.locator('.signature-motion .anx-loader__visual').evaluate("(el)=>getComputedStyle(el,'::after').animationName")=='none'
  no_overflow(page,width,'identity')
  tabs.get_by_role('tab',name='Projects').click()
  root=page.get_by_role('region',name='Project workshop');expect(root).to_be_visible()
  expect(root.get_by_text('Existing product',exact=True)).to_be_visible()
  root.get_by_role('button',name='Services & environment').click()
  integ=root.get_by_role('region',name='Project integrations and configuration');expect(integ).to_be_visible()
  integ.get_by_label('Variable name').fill('VITE_API_KEY')
  integ.get_by_role('button',name='Add public variable').click()
  expect(integ.get_by_role('status')).to_contain_text('Not saved')
  integ.get_by_label('Variable name').fill('VITE_FEATURE_ENABLED')
  integ.get_by_label('Public value').select_option('true')
  integ.get_by_role('button',name='Add public variable').click()
  expect(integ.get_by_text('VITE_FEATURE_ENABLED',exact=True)).to_be_visible()
  root.get_by_role('button',name='New project',exact=True).click()
  root.get_by_label('Project name').fill('QA Demo')
  root.get_by_label('Project slug').fill('qa-demo')
  root.get_by_label('Deployment origin').fill('https://demo.example.com/')
  root.get_by_role('button',name='Create draft').click()
  expect(root.get_by_role('status')).to_contain_text('valid project name')
  root.get_by_label('Deployment origin').fill('https://demo.example.com')
  root.get_by_role('button',name='Create draft').click()
  expect(root.get_by_role('heading',name='QA Demo')).to_be_visible()
  root.locator('.pw-setting-row').filter(has_text='Navigation').locator('select').select_option('mega')
  root.locator('.pw-setting-row').filter(has_text='Icon Style').locator('select').select_option('duotone')
  root.get_by_role('button',name='Configure services').click()
  expect(integ).to_be_visible()
  integ.get_by_label('Reference name').fill('DATABASE_URL')
  integ.get_by_role('button',name='Add reference (no value)').click()
  expect(integ.get_by_text('DATABASE_URL',exact=True).last).to_be_visible()
  integ.get_by_label('Provider').select_option('supabase')
  integ.get_by_label('Service identifier').fill('main-db')
  integ.get_by_label('Display label').fill('Main database')
  integ.get_by_label('Canonical HTTPS origin (optional)').fill('https://demo.supabase.co')
  integ.get_by_role('button',name='Add service metadata').click()
  expect(integ.get_by_text('Configured · health unverified')).to_be_visible()
  no_overflow(page,width,'integrations')
  if width==1536:(page.evaluate('window.scrollTo(0,0)'),page.screenshot(path='/tmp/studio-mono-projects-desktop.png'))
  root.get_by_role('button',name='Connection setup').click()
  expect(root.get_by_text('Secure runtime connection required')).to_be_visible()
  assert page.locator('#workspace-panel-projects iframe').count()==0
  with page.expect_download() as out:root.get_by_role('button',name='Export project JSON').first.click()
  data=json.load(open(out.value.path()))
  assert data['project']['id']=='qa-demo' and data['project']['suggested']['navigation']=='mega' and data['project']['suggested']['iconStyle']=='duotone'
  assert data['configuration']['integrations'][0]['provider']=='supabase'
  assert data['configuration']['environments'][0]['secretReferences'][0]['name']=='DATABASE_URL'
  assert 'secretValue' not in json.dumps(data) and 'healthy' not in json.dumps(data)
  tabs.get_by_role('tab',name='Components').click()
  lab=page.get_by_role('region',name='Component Lab');expect(lab).to_be_visible()
  lab.get_by_role('combobox',name='Choose design bundle').select_option('creator')
  apply=lab.get_by_role('button',name='Apply local bundle');download=lab.get_by_role('button',name='Bundle JSON')
  a=apply.bounding_box();b=download.bounding_box();assert a and b
  assert a['x']>=0 and b['x']>=0 and a['x']+a['width']<=width+1 and b['x']+b['width']<=width+1,(width,a,b)
  assert a['x']+a['width']<=b['x']+1 or b['x']+b['width']<=a['x']+1 or a['y']+a['height']<=b['y']+1 or b['y']+b['height']<=a['y']+1,(width,a,b)
  apply.click();expect(lab.get_by_text('Expressive creator · 0 overrides',exact=True)).to_be_visible()
  with page.expect_download() as out:download.click()
  exported=json.load(open(out.value.path()));assert exported['kind']=='anithix-component-bundle' and len(exported['recipes'])==15
  chrome=page.locator('.workspace-titlebar,.clab-bundle-bar,.clab-catalog,.clab-inspector,.clab-canvas').evaluate_all('els=>els.map(el=>({name:el.className,background:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color}))')
  import re
  for entry in chrome:
   for prop in ('background','color'):
    vals=re.findall(r'[0-9]+(?:\.[0-9]+)?',entry[prop])
    if len(vals)>=3:assert max(map(float,vals[:3]))-min(map(float,vals[:3]))<=1,(width,entry)
  no_overflow(page,width,'components')
  if width!=1536:page.evaluate('window.scrollTo(0,0)');page.screenshot(path=f'/tmp/studio-mono-lab-{width}.png')
  if width==1536:(page.evaluate('window.scrollTo(0,0)'),page.screenshot(path='/tmp/studio-mono-components-desktop.png'))
  tabs.get_by_role('tab',name='Projects').click()
  expect(root.get_by_role('heading',name='QA Demo')).to_be_visible()
  assert not errors,errors
  no_overflow(page,width,'connection')
  if width!=1536:page.screenshot(path=f'/tmp/studio-mono-projects-{width}.png',full_page=True)
  print(f'PASS {width}px: signature draft, reduced motion, existing config, invalid public key, project wizard, validated options, service metadata, secret reference, JSON download, connection gate, retained draft, non-overlapping bundle apply/export and monochrome chrome, no overflow/errors',flush=True)
  browser.close()
