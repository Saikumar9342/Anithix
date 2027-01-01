import {accessibleOnColor,contrastRatio} from '../brand-contract/brand-consumer.mjs';
import {validatePublicSnapshot} from '../brand-cloud-contract';
import {validateDesignSnapshot} from './design-consumer.mjs';
import {ATOM_NATIVE_SPECIMEN_APPEARANCE} from './atom-native-appearance';

/** Only the native Atom publication. No generalized design-store activation. */
export function atomAppearanceMinimumRevision(flag:string|undefined,value:string|undefined):number|null {
 if(flag!=='1'||typeof value!=='string'||!/^\d{1,16}$/.test(value))return null;
 const minimum=Number(value);return Number.isSafeInteger(minimum)&&minimum>=4?minimum:null;
}
export function composeAtomNativeAppearance(raw:unknown,minimum:number){
 if(!Number.isSafeInteger(minimum)||minimum<4)throw Error('Atom identity publication not activated');
 const brand=validatePublicSnapshot(raw);
 if(brand.revision<minimum)throw Error('Approved native Atom brand revision not yet published');
 const atom=brand.products.atom;
 // This is the native profile's brand identity, not the retired résumé editor.
 if(atom.iconKey!=='atom'||atom.displayName!=='Atom'||!atom.iconPng)throw Error('Unexpected Atom native identity');
 const base=ATOM_NATIVE_SPECIMEN_APPEARANCE.tokens;
 const on=(suggested:string,fill:string)=>contrastRatio(suggested,fill)>=4.5?suggested:accessibleOnColor(fill);
 return validateDesignSnapshot({schemaVersion:1,revision:brand.revision,publishedAt:brand.publishedAt,
  products:{atom:{preset:'native',tokens:{...base,primary:atom.primaryColor,primaryForeground:on(base.primaryForeground,atom.primaryColor),accent:atom.accentColor,accentForeground:on(base.accentForeground,atom.accentColor),fontFamily:atom.headingFont,motion:atom.motion}}}});
}
