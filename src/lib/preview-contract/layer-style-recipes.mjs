import {CONTROL_REGISTRY} from './control-registry.mjs';
import {LAYER_PAGES} from './page-layers.mjs';
import {UI_ENUMS} from '../ui-contract/ui-consumer.mjs';

const recipes=Object.freeze({
 motion:Object.freeze({field:'motion',label:'Interaction motion',scope:'Shared motion across Orbis. The operating system and product brand can enforce reduced motion.'}),
 inputStyle:Object.freeze({field:'inputStyle',label:'Shared field appearance',scope:'Applies to managed text fields, text areas, select and date-picker controls; not file or native selection inputs.'}),
 buttonStyle:Object.freeze({field:'buttonStyle',label:'Shared primary actions',scope:'Applies to primary action buttons; icon-only and secondary buttons retain their own roles.'}),
 radius:Object.freeze({field:'radius',label:'Shared corners',scope:'Applies to supported buttons, fields and surfaces throughout the app.'}),
 tableStyle:Object.freeze({field:'tableStyle',label:'Shared data display',scope:'Applies to supported record lists, calendar and table rows.'}),
 navigation:Object.freeze({field:'navigation',label:'Shared navigation',scope:'Changes the application navigation layout. Mobile keeps its responsive navigation.'})
});
const byId=new Map(CONTROL_REGISTRY.map(c=>['control-'+c.id,c]));
/** Only source-registry IDs and documented product recipes are related. Never infer arbitrary CSS from the DOM. */
export function layerStyleRecipes(page,id){
 if(typeof page!=='string'||typeof id!=='string'||!Object.hasOwn(LAYER_PAGES,page)||!LAYER_PAGES[page].layers.some(l=>l.id===id))return [];
 const control=byId.get(id),family=control?.family;
 let fields=['motion'];
 if(family==='button')fields.push('buttonStyle','radius');
 if(['input','textarea','select','date-picker'].includes(family))fields.push('inputStyle','radius');
 if(family==='table'||(page==='calendar'&&['calendar','month-grid','month-list'].includes(id)))fields.push('tableStyle');
 if(family==='navigation-link'||id==='shell-navigation'||id.startsWith('shell-nav-'))fields.push('navigation');
 return Object.freeze(fields.map(field=>recipes[field]));
}
export function layerStylePatch(page,id,field,value,capabilities){
 if(!layerStyleRecipes(page,id).some(recipe=>recipe.field===field)||!Object.hasOwn(UI_ENUMS,field)||typeof value!=='string'||!UI_ENUMS[field].includes(value)||!Array.isArray(capabilities?.[field])||!capabilities[field].includes(value))return null;
 return {[field]:value};
}
