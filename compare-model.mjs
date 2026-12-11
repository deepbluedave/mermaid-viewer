import {validateModel,identityText} from './core.mjs?v=label-icons-1';

const cap=1048576;
export function readCompareProject(json){
 if(typeof json!=='string'||!json.trim())throw new Error('Choose a non-empty Studio JSON project.');
 if(json.length>cap||new TextEncoder().encode(json).length>cap)throw new Error('Choose a Studio JSON project up to 1 MiB.');
 let value;try{value=JSON.parse(json);}catch{throw new Error('The baseline isn’t valid JSON. Choose a Studio project file.');}
 return validateModel(value);
}
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
const stable=value=>JSON.stringify(canonical(value));
const groups={
 content:['label','parentId','container'],
 flow:['source','target','direction'],
 metadata:['description','notes','attributes','link'],
 appearance:['shape','icon','iconForm','iconPosition','iconSize','labelIcon','backgroundColor','fontColor','borderColor','borderStyle','borderWidth','color','labelBackgroundColor','style','textFormat','showDescription','collapsible','collapsed','theme','fontSize','overrideCustomColors'],
 routing:['authoredPath','routing','sourceSide','targetSide','waypoints','attachmentOrder','labelPosition'],
 layout:['x','y','width','height','manualSize','containerSize','padding','layout','grid','guides','order']
};
const groupOf=key=>Object.keys(groups).find(g=>groups[g].includes(key))||'other';
const rows=model=>['nodes','zones','edges'].flatMap(key=>model[key].map(n=>[key,n]));
const kindName=key=>({nodes:'node',zones:'zone',edges:'connection',settings:'diagram settings'})[key];
const name=(n,model)=>{if(!n)return '';if(!n.source)return identityText(n)||n.id||'Diagram settings';const l=n.label?.trim();if(l)return l;const catalogue=[...model.nodes,...model.zones];return [n.source,n.target].map(id=>identityText(catalogue.find(x=>x.id===id))||id).join(' → ');};
function normalized(key,value){
 if(value===undefined){
  if(key==='collapsible')return true;
  if(['container','showDescription','collapsed'].includes(key))return false;
  if(['sourceSide','targetSide'].includes(key))return null;
  if(['waypoints','attributes'].includes(key))return [];
  if(key==='attachmentOrder')return {};
  if(['description','notes'].includes(key))return '';
  if(key==='textFormat')return 'plain';
 }
 if(key==='attributes'&&Array.isArray(value))return [...value].sort((a,b)=>String(a.name).localeCompare(String(b.name)));
 return value;
}
// Array order by itself isn't a change: adding an item must not imply every later
// item moved. Layer order, if it becomes visible in the schema, is explicit.
function fields(before,after){
 const keys=new Set([...Object.keys(before),...Object.keys(after)]);keys.delete('id');keys.delete('view');keys.delete('order');
 return [...keys].sort().flatMap(key=>{
  const old=normalized(key,before[key]),next=normalized(key,after[key]);
  return stable(old)===stable(next)?[]:[{field:key,category:groupOf(key),before:old??null,after:next??null}];
 });
}
function keyof(kind,id){return kind+':'+id;}
export function compareDiagrams(current,baseline){
 const now=validateModel(current),then=validateModel(baseline);
 const make=model=>new Map(rows(model).map(([kind,n])=>[keyof(kind,n.id),[kind,n]]));
 const left=make(then),right=make(now),records=[];
 let matched=0;
 const order={added:0,removed:1,changed:2};
 for(const key of new Set([...left.keys(),...right.keys()])){
  const [kind,before]=left.get(key)||[],[nowKind,after]=right.get(key)||[],type=kindName(nowKind||kind);
  if(before&&after)matched++;
  const operation=!before?'added':!after?'removed':'changed';
  const changes=operation==='changed'?fields(before,after):[];
  if(operation==='changed'&&!changes.length)continue;
  records.push({id:(after||before).id,kind:type,operation,label:after?name(after,now):name(before,then),previousLabel:before?name(before,then):null,categories:[...new Set(changes.map(c=>c.category))],fields:changes});
 }
 const settings=fields(then.settings,now.settings);
 if(settings.length)records.push({id:null,kind:'diagram settings',operation:'changed',label:'Diagram settings',previousLabel:null,categories:[...new Set(settings.map(c=>c.category))],fields:settings});
 records.sort((a,b)=>order[a.operation]-order[b.operation]||a.kind.localeCompare(b.kind,'en')||a.label.localeCompare(b.label,'en')||String(a.id).localeCompare(String(b.id),'en'));
 const counts={added:0,removed:0,changed:0,layoutOnly:0};for(const record of records){
  if(record.operation==='changed'&&record.categories.every(g=>g==='layout'))counts.layoutOnly++;else counts[record.operation]++;
 }
 return {matchBasis:'Exact object ID and type; renames and equivalent objects are not inferred.',matched,baselineObjects:left.size,currentObjects:right.size,counts,records};
}
