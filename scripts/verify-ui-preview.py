"""Run only against a locally started preview build. No live requests or real data."""
import os, json
from playwright.sync_api import sync_playwright, expect
base=os.environ.get('UI_PREVIEW_URL','http://127.0.0.1:4190')
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM_PATH'),args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':1536,'height':1000})
 blocked=[]
 def local_only(route):
  if route.request.url.startswith(base+'/'): route.continue_()
  else: blocked.append(route.request.url.split('?')[0]);route.abort()
 page.route('**/*',local_only)
 errors=[]
 page.on('pageerror',lambda err:errors.append(str(err)))
 print('load',page.goto(base+'/admin/ui',wait_until='networkidle').status)
 expect(page.get_by_role('heading',name='UI studio.')).to_be_visible()
 expect(page.get_by_text('Local simulation only.',exact=False)).to_be_visible()
 for label,value in [('Navigation','mega'),('Spacing density','compact'),('Corners','rounded'),('Content layout','list-first'),('Motion','reduced'),('Cards','elevated'),('Buttons','outline'),('Inputs','filled'),('Tabs','segmented'),('Status chips','solid'),('Modal','sheet'),('Table rows','striped'),('Loading','spinner')]:
  if page.locator('.ui-property-tabs').count():
   category = 'Structure' if label in ('Navigation','Spacing density','Content layout') else 'Surfaces' if label in ('Corners','Cards','Modal') else 'Controls' if label in ('Buttons','Inputs','Tabs','Status chips') else 'Feedback'
   page.locator('.ui-property-tabs').get_by_role('button',name=category,exact=True).click()
  page.locator('.ui-inspector').get_by_label(label,exact=False).first.select_option(value)
 sample=page.locator('.ui-sample')
 for attr,value in [('navigation','mega'),('density','compact'),('radius','rounded'),('layout','list-first'),('motion','reduced'),('card-style','elevated'),('button-style','outline'),('input-style','filled'),('tab-style','segmented'),('chip-style','solid'),('modal-style','sheet'),('table-style','striped'),('loading-style','spinner')]: expect(sample).to_have_attribute('data-'+attr,value)
 page.get_by_role('button',name='Menu',exact=True).click()
 expect(page.get_by_role('navigation',name='Preview expanded menu')).to_be_visible()
 page.get_by_role('navigation',name='Preview expanded menu').get_by_role('button',name='Insights').click()
 expect(page.get_by_text('Insights / Preview')).to_be_visible()
 page.get_by_role('button',name='New',exact=True).click()
 expect(page.get_by_role('dialog',name='Sample dialog')).to_be_visible()
 page.keyboard.press('Escape')
 expect(page.get_by_role('dialog',name='Sample dialog')).to_have_count(0)
 page.get_by_role('button',name='Demo loading state').click()
 expect(page.locator('.ui-spinner')).to_be_visible()
 expect(page.locator('.ui-spinner')).to_have_count(0,timeout=4000)
 page.get_by_role('button',name='Toggle empty-state example').click()
 expect(page.get_by_text('No sample results')).to_be_visible()
 page.get_by_role('button',name='Clear filters').click()
 page.get_by_role('button',name='Save draft',exact=True).click()
 page.get_by_role('button',name='Review & publish').click()
 page.get_by_role('button',name='Confirm',exact=True).click()
 expect(page.get_by_text('Simulation revision 1 created.')).to_be_visible()
 page.get_by_role('button',name='Published',exact=True).click()
 expect(sample).to_have_attribute('data-navigation','mega')
 page.get_by_role('button',name='Draft',exact=True).click()
 page.get_by_role('button',name='Reset all',exact=True).click()
 expect(sample).to_have_attribute('data-navigation','sidebar')
 page.get_by_role('button',name='Restore as draft').click()
 expect(sample).to_have_attribute('data-navigation','mega')
 # Unsupported apps are separate local previews, cannot become live configuration.
 page.get_by_role('button',name='Atom Simulation').click()
 expect(page.get_by_text('Preview only · not connected')).to_be_visible()
 if page.locator('.ui-property-tabs').count():
  page.locator('.ui-property-tabs').get_by_role('button',name='Structure',exact=True).click()
 page.locator('.ui-inspector').get_by_label('Navigation',exact=False).first.select_option('top')
 expect(sample).to_have_attribute('data-navigation','top')
 page.get_by_role('button',name='Orbis Simulation').click()
 expect(sample).to_have_attribute('data-navigation','mega')
 for w,device in [(1536,'Desktop'),(820,'Tablet'),(390,'Mobile'),(320,'Mobile')]:
  page.set_viewport_size({'width':w,'height':960})
  page.get_by_role('button',name=device,exact=True).click()
  page.wait_for_timeout(350)
  overflow=page.evaluate('document.documentElement.scrollWidth > innerWidth')
  print('viewport',w,'overflow',overflow)
  assert not overflow, f'page overflow {w}'
 page.screenshot(path='ui-preview-mobile.png',full_page=True)
 page.set_viewport_size({'width':1536,'height':1000})
 page.get_by_role('button',name='Desktop',exact=True).click()
 page.screenshot(path='ui-preview-desktop.png',full_page=True)
 assert page.request.get(base+'/api/ui/v1').status==503
 assert page.request.get(base+'/api/brand/v1').status==503
 assert not errors, errors
 print('External requests blocked',len(blocked))
 print('UI browser workflow passed: 13 controls, preview menu/dialog/loading/empty, simulation revision/restore, product isolation, 4 viewports, default API fallbacks, no page errors')
 browser.close()
