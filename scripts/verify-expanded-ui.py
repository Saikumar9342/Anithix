"""Local synthetic Studio simulation only. Does not sign in or call real Firebase."""
import os
from playwright.sync_api import sync_playwright,expect
base=os.environ.get('UI_PREVIEW_URL','http://127.0.0.1:4204')
families=[
 ('Structure','Navigation','navigation',['sidebar','top','main','mega','rail','dock','split','compact']),
 ('Surfaces','Cards','card-style',['outlined','filled','elevated','flat','accent','inset','glass','framed']),
 ('Controls','Buttons','button-style',['solid','outline','soft','ghost','tonal','pill','raised','split-border']),
 ('Controls','Tabs','tab-style',['underline','pill','segmented','bordered','solid','line-top','vertical','raised']),
 ('Controls','Inputs','input-style',['outlined','filled','underline','soft','inset','strong','pill','minimal']),
 ('Controls','Status chips','chip-style',['solid','outline','soft','dot','mono','pill','square','strong'])]
selectors={'card-style':'.ui-metrics .ui-card','button-style':'.ui-sample-heading .ui-sample-button','tab-style':'.ui-sample-tabs button[aria-pressed=true]','input-style':'.ui-input','chip-style':'.ui-chip'}
props=['backgroundColor','backgroundImage','color','borderTopColor','borderTopWidth','borderTopStyle','borderBottomColor','borderBottomWidth','borderLeftColor','borderLeftWidth','borderRightWidth','borderRadius','boxShadow','transform','fontWeight','paddingLeft','display']
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM_PATH'),args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1536,'height':1000},reduced_motion='reduce')
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
 assert page.goto(base+'/admin/ui',wait_until='networkidle').status==200
 sample=page.locator('.ui-sample')
 for category,label,attr,variants in families:
  page.locator('.ui-property-tabs').get_by_role('button',name=category,exact=True).click()
  select=page.locator('.ui-inspector').get_by_label(label,exact=True)
  assert select.locator('option').count()==9,(label,select.locator('option').count())
  signatures=[]
  for option in variants:
   select.select_option(option)
   expect(sample).to_have_attribute('data-'+attr,option)
   if attr=='navigation':
    if option in ['sidebar','rail','compact','split']:
     expect(page.get_by_role('navigation',name='Preview sidebar')).to_be_visible()
    if option in ['top','split']:
     expect(page.get_by_role('navigation',name='Preview top menu')).to_be_visible()
    if option=='dock':
     expect(page.get_by_role('navigation',name='Preview dock')).to_be_visible()
    if option in ['main','mega']:
     page.get_by_role('button',name='Menu',exact=True).click()
     expect(page.get_by_role('navigation',name='Preview expanded menu')).to_be_visible()
     page.get_by_role('navigation',name='Preview expanded menu').get_by_role('button',name='Insights').click()
   else:
    target=sample.locator(selectors[attr]).first
    expect(target).to_be_visible()
    signature=target.evaluate("(e,props)=>[...props.map(p=>getComputedStyle(e)[p]),getComputedStyle(e,'::before').content,getComputedStyle(e.parentElement).backgroundColor,getComputedStyle(e.parentElement).borderBottomWidth]",props)
    signatures.append(tuple(signature))
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(label,option)
  if signatures:
   assert len(set(signatures))==8,(label,len(set(signatures)),signatures)
  print('PASS desktop',label,'8/8', 'unique rendered styles' if signatures else 'working layouts')
 page.screenshot(path='expanded-studio-desktop.png',full_page=True)
 # Mobile native menu retained and property controls available without scrolling past the canvas.
 page.set_viewport_size({'width':390,'height':844})
 page.get_by_role('button',name='Mobile',exact=True).click()
 page.locator('.ui-mobile-pane-switch').get_by_role('button',name='Properties',exact=True).click()
 expect(page.locator('.ui-inspector')).to_be_visible()
 expect(page.locator('.ui-canvas')).to_be_hidden()
 for category,label,attr,variants in families:
  page.locator('.ui-property-tabs').get_by_role('button',name=category,exact=True).click()
  select=page.locator('.ui-inspector').get_by_label(label,exact=True)
  for option in variants:
   select.select_option(option)
   expect(sample).to_have_attribute('data-'+attr,option)
  print('PASS mobile properties',label,'8/8')
 page.screenshot(path='expanded-studio-mobile-properties.png',full_page=True)
 page.locator('.ui-mobile-pane-switch').get_by_role('button',name='Preview',exact=True).click()
 expect(page.locator('.ui-canvas')).to_be_visible()
 expect(page.locator('.ui-inspector')).to_be_hidden()
 page.get_by_role('button',name='Toggle preview navigation').click()
 expect(page.get_by_role('navigation',name='Preview expanded menu')).to_be_visible()
 page.get_by_role('navigation',name='Preview expanded menu').get_by_role('button',name='Library').click()
 expect(page.get_by_text('Library / Preview')).to_be_visible()
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
 page.screenshot(path='expanded-studio-mobile-preview.png',full_page=True)
 page.set_viewport_size({'width':320,'height':844})
 page.locator('.ui-mobile-pane-switch').get_by_role('button',name='Properties',exact=True).click()
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
 page.set_viewport_size({'width':1536,'height':1000})
 page.get_by_role('button',name='Save draft',exact=True).click()
 page.get_by_role('button',name='Review & publish').click()
 page.get_by_role('button',name='Confirm',exact=True).click()
 expect(page.get_by_text('Simulation revision 1 created.')).to_be_visible()
 page.get_by_role('button',name='Published',exact=True).click()
 expect(sample).to_have_attribute('data-navigation','compact')
 assert page.request.get(base+'/api/ui/v1').status==503
 assert not errors,errors
 print('PASS 96 variant selections, mobile pane/actions, local-only expanded publication simulator; no external writes/page errors')
 b.close()
