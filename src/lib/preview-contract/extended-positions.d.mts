import type {ExtendedPositionField} from '../ui-contract/ui-consumer.mjs';
export type ExtendedPositionLayer={readonly field:ExtendedPositionField;readonly label:string;readonly max:16|24;readonly axis:'inline'|'block';readonly scope:string;readonly page:null|'dashboard'|'posts'|'calendar'};
export const EXTENDED_POSITION_LAYERS:Readonly<Record<'shell-quick-find'|'shell-new-draft'|'desk-actions'|'actions'|'calendar-toolbar',ExtendedPositionLayer>>;
export function extendedPositionForLayer(page:string,id:string|null):ExtendedPositionLayer|null;
