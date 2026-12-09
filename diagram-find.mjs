// Attributes are project-only, small and structured. The list shape avoids
// dynamic property names and retains the order the author set in Properties.
export const MAX_ATTRIBUTES=32, MAX_ATTRIBUTE_NAME=64, MAX_ATTRIBUTE_VALUE=1000;
const normalize=text=>text.normalize('NFKC').toLowerCase().normalize('NFKC');
export function validateNodeAttributes(attributes){
  if(!Array.isArray(attributes)||attributes.length>MAX_ATTRIBUTES)throw new Error('Use at most 32 node attributes.');
  const names=new Set();
  for(const row of attributes){
    if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).length!==2||
       !Object.hasOwn(row,'name')||!Object.hasOwn(row,'value')||
       typeof row.name!=='string'||!row.name||row.name.trim()!==row.name||
       row.name.length>MAX_ATTRIBUTE_NAME||/[\u0000-\u001f\u007f:]/.test(row.name)||
       typeof row.value!=='string'||row.value.length>MAX_ATTRIBUTE_VALUE)
      throw new Error('Enter an attribute name (1–64 characters, no colon) and a value (up to 1,000 characters).');
    const name=normalize(row.name);if(names.has(name))throw new Error('Attribute names must be unique (ignoring case).');names.add(name);
  }
  return attributes;
}
export function findInDiagram(model,query,{limit=50}={}){
  if(typeof query!=='string'||query.length>256)throw new Error('Enter up to 256 characters to find.');
  if(!Number.isInteger(limit)||limit<1||limit>100)throw new Error('Choose a result limit between 1 and 100.');
  const term=normalize(query.trim()),separator=term.indexOf(':'),key=separator>0?term.slice(0,separator).trim():'',value=key?term.slice(separator+1).trim():'',matches=[];
  if(!term)return{matches,total:0};
  let total=0;
  for(const [kind,objects]of[['node',model.nodes],['zone',model.zones],['edge',model.edges]])for(const item of objects){
    const fields=[];
    for(const field of ['label','description','notes'])if(normalize(item[field]||'').includes(term))fields.push(field);
    for(const attribute of item.attributes||[]){
      if(normalize(`${attribute.name}: ${attribute.value}`).includes(term)||key&&normalize(attribute.name)===key&&normalize(attribute.value).includes(value)){
        if(!fields.includes('attributes'))fields.push('attributes');
        break;
      }
    }
    if(fields.length){total++;if(matches.length<limit)matches.push({id:item.id,kind,label:(item.label||item.id).slice(0,256),fields});}
  }
  return{matches,total};
}
// Temporary view of just the relevant ancestry, not a change to the project.
export function findRevealModel(model,id){
  const objects=new Map([...model.nodes,...model.zones].map(n=>[n.id,n])),edge=model.edges.find(e=>e.id===id),opening=new Set();
  for(const start of edge?[edge.source,edge.target]:[id]){
    let node=objects.get(start);
    while(node?.parentId){node=objects.get(node.parentId);if(node?.collapsed)opening.add(node.id);}
  }
  if(!opening.size)return model;
  const reveal=n=>opening.has(n.id)?{...n,collapsed:false}:n;
  return{...model,nodes:model.nodes.map(reveal),zones:model.zones.map(reveal)};
}
