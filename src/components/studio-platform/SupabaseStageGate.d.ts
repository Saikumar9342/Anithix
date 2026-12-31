import type {ReactNode} from 'react';
export function StageGate(props:{role:'studio'|'orbis';origin?:string;url?:string;publishable?:string;children:(value:{token:()=>Promise<string>;session:{user:{id:string}};sessionKey:string;theme:string;onDenied:()=>void})=>ReactNode}):ReactNode;
