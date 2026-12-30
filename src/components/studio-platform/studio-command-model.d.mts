export function matchStudioCommands<T extends {label:string;description:string;group:string;keywords?:string}>(commands:readonly T[],query:string):T[];
