import {LAYER_PAGES} from './page-layers.mjs';
/** Only documented mounted controls or action groups can edit fixed desktop spacing tokens. */
const metadata=(field,label,max,axis,scope,page=null)=>Object.freeze({field,label,max,axis,scope,page});
export const EXTENDED_POSITION_LAYERS=Object.freeze({
 'shell-quick-find':metadata('quickFindOffset','Quick find gap',16,'inline','Adds extra inline-start gap to the desktop Quick find control.'),
 'shell-new-draft':metadata('newDraftOffset','New draft gap',16,'inline','Adds extra inline-start gap to the desktop New draft control.'),
 'desk-actions':metadata('deskActionsOffset','Desk actions spacing',24,'block','Adds spacing above the shared review and new-draft action group.','dashboard'),
 actions:metadata('postsActionsOffset','Post actions spacing',24,'block','Adds spacing above the shared refresh, view and draft action group.','posts'),
 'calendar-toolbar':metadata('calendarToolbarOffset','Calendar toolbar spacing',24,'block','Adds spacing above the shared month controls.','calendar')
});
export function extendedPositionForLayer(page,id){
 if(typeof page!=='string'||typeof id!=='string'||!Object.hasOwn(LAYER_PAGES,page)||!Object.hasOwn(EXTENDED_POSITION_LAYERS,id)||!LAYER_PAGES[page].layers.some(layer=>layer.id===id))return null;
 const item=EXTENDED_POSITION_LAYERS[id];
 return item.page===null||item.page===page?item:null;
}
