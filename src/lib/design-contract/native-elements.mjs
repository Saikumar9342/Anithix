// Bounded native slot registry. Layout only; no route, visibility, arbitrary code or authorization fields.
export const ELEMENT_WEIGHTS=Object.freeze([20,25,30,31,33,34,35,39,40,42,44,45,47,50,53,55,56,58,60,65,70,75,80]);
export const ELEMENT_HEIGHTS=Object.freeze([80,90,100,108,110,125,150,157,175]);
const defaults={"workspace":{"order":["projects","content","resume","appearance","inquiries"],"weights":[56,44,31,39,30],"heights":[108,90]},"story":{"order":["about","hero","expertise"],"weights":[42,58],"heights":[100,100]},"work":{"order":["skills","projects"],"weights":[44,56],"heights":[110]},"profile":{"order":["domain","premium"],"weights":[53,47],"heights":[157]},"metrics":{"order":["projects","messages","visits"],"weights":[33,33,33],"heights":[100]}};
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const freezeGroup=g=>Object.freeze({order:Object.freeze([...g.order]),weights:Object.freeze([...g.weights]),heights:Object.freeze([...g.heights])});
export const NATIVE_ELEMENT_DEFAULTS=Object.freeze(Object.fromEntries(Object.entries(defaults).map(([k,g])=>[k,freezeGroup(g)])));
export function validateNativeElementLayout(layout){
  if(!exact(layout,Object.keys(defaults)))throw Error('Invalid native element groups');
  return Object.freeze(Object.fromEntries(Object.entries(defaults).map(([id,expected])=>{
    const g=layout[id];
    if(!exact(g,['order','weights','heights'])||!Array.isArray(g.order)||g.order.length!==expected.order.length||new Set(g.order).size!==g.order.length||!g.order.every(v=>expected.order.includes(v))||
      !Array.isArray(g.weights)||g.weights.length!==expected.weights.length||!g.weights.every(v=>Number.isInteger(v)&&ELEMENT_WEIGHTS.includes(v))||
      !Array.isArray(g.heights)||g.heights.length!==expected.heights.length||!g.heights.every(v=>Number.isInteger(v)&&ELEMENT_HEIGHTS.includes(v)))throw Error('Invalid native element placement: '+id);
    return [id,freezeGroup(g)];
  })));
}
export function nativeElementGroup(product,id){return (product.elementLayout?validateNativeElementLayout(product.elementLayout):NATIVE_ELEMENT_DEFAULTS)[id];}
