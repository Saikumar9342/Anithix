/** Search only commands the currently verified Studio workspace actually exposes. */
export function matchStudioCommands(commands,query){
 const terms=String(query??'').toLocaleLowerCase().normalize('NFKD').trim().split(/\s+/).filter(Boolean);
 if(!terms.length)return [...commands];
 return commands.filter(item=>{const haystack=[item.label,item.description,item.group,item.keywords??''].join(' ').toLocaleLowerCase().normalize('NFKD');return terms.every(term=>haystack.includes(term))});
}
