import {compareDiagrams,readCompareProject} from './compare-model.mjs?v=node-links-1-collapse-option-1';
import {parseGitHubLink,readGitHubDiagram} from './github-import.mjs?v=editor-five-1';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const svg=(tag,attrs={})=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e;};
const labels={content:'Content & structure',flow:'Flow',metadata:'Metadata',appearance:'Appearance',routing:'Routing',layout:'Layout',other:'Other settings'};
const names={parentId:'Container',direction:'Arrow direction',source:'Source',target:'Target',x:'X position',y:'Y position',labelPosition:'Manual label position',sourceSide:'Source attachment',targetSide:'Target attachment',attachmentOrder:'Attachment order'};
const human=key=>names[key]||key.replace(/([A-Z])/g,' $1').replace(/^./,x=>x.toUpperCase());
const value=v=>v===null?'Not set':typeof v==='string'?v||'Empty':typeof v==='boolean'?(v?'Yes':'No'):JSON.stringify(v,null,2);
const changeLabel={added:'Added',removed:'Removed',changed:'Changed',layout:'Layout only'};
const layoutOnly=r=>r.operation==='changed'&&r.categories.every(c=>c==='layout');
const key=r=>r.kind+':'+(r.id??'');
const listObjects=m=>[...m.zones,...m.nodes];
function drawMap(host,m,other,state,focusKey,accessibleLabel){
 const all=[...listObjects(m),...listObjects(other)];
 const left=Math.min(0,...all.map(n=>n.x)),top=Math.min(0,...all.map(n=>n.y));
 const right=Math.max(left+100,...all.map(n=>n.x+n.width)),bottom=Math.max(top+100,...all.map(n=>n.y+n.height));
 const pad=Math.max(12,Math.max(right-left,bottom-top)*.025);
 const graphic=svg('svg',{viewBox:[left-pad,top-pad,right-left+2*pad,bottom-top+2*pad].join(' '),role:'img','aria-label':accessibleLabel});
 const ids=new Map(listObjects(m).map(o=>[o.id,o]));
 const status=(id,kind)=>state.get(kind+':'+id)||'same';
 const make=(tag,attrs,id,kind)=>{const item=svg(tag,{...attrs,'data-change':status(id,kind),'data-focus':String(focusKey===kind+':'+id)});graphic.append(item);};
 for(const n of m.zones)make('rect',{x:n.x,y:n.y,width:n.width,height:n.height,rx:5,class:'cmp-zone'},n.id,'zone');
 for(const e of m.edges){
  const a=ids.get(e.source),b=ids.get(e.target),pts=e.authoredPath||[{x:a.x+a.width/2,y:a.y+a.height/2},...(e.waypoints||[]),{x:b.x+b.width/2,y:b.y+b.height/2}];
  make('polyline',{points:pts.map(p=>p.x+','+p.y).join(' '),class:'cmp-edge'},e.id,'connection');
 }
 for(const n of m.nodes)make('rect',{x:n.x,y:n.y,width:n.width,height:n.height,rx:4,class:'cmp-node'},n.id,'node');
 host.replaceChildren(graphic);
}
export function createCompareDialog({dialog,getCurrent,getOpenTabs=()=>[]}){
 const form=dialog.querySelector('form'),file=dialog.querySelector('#compare-file'),url=dialog.querySelector('#compare-github'),submit=dialog.querySelector('#compare-fetch');
 const tabs=dialog.querySelector('#compare-tabs'),tabSelect=dialog.querySelector('#compare-tab'),tabRun=dialog.querySelector('#compare-tab-run');
 let openTabs=[];
 const status=dialog.querySelector('#compare-message'),output=dialog.querySelector('#compare-output'),filters=dialog.querySelector('#compare-filters'),details=dialog.querySelector('#compare-details');
 const beforeMap=dialog.querySelector('#compare-map-before'),afterMap=dialog.querySelector('#compare-map-after'),rows=dialog.querySelector('#compare-rows');
 let run=0,abort=null,restore=null,baseline=null,current=null,result=null,source='',chosen='all',focused=null;
 function stop(){run++;abort?.abort();abort=null;submit.disabled=false;}
 function clear(){stop();openTabs=[];tabs.hidden=true;tabSelect.replaceChildren();tabRun.disabled=true;file.value='';url.value='';output.hidden=true;status.textContent='';baseline=current=result=null;chosen='all';focused=null;rows.replaceChildren();filters.replaceChildren();details.replaceChildren();}
 function pending(text){status.textContent=text;submit.disabled=true;output.hidden=true;}
 function announce(text,error=false){status.textContent=text;status.dataset.error=String(error);submit.disabled=false;}
 function showDetails(record){
  focused=key(record);
  for(const b of rows.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.key===focused));
  details.replaceChildren(el('h3',record.label),el('p',record.kind+(record.id?' · '+record.id:''),'cmp-muted'));
  if(!record.fields.length)details.append(el('p',record.operation==='added'?'This object exists only in the current diagram.':'This object exists only in the baseline.'));
  for(const f of record.fields){
   const card=el('div',undefined,'cmp-field');
   card.append(el('h4',human(f.field)+' · '+(labels[f.category]||f.category)));
   const columns=el('div',undefined,'cmp-field-values');
   for(const [caption,v] of [['Baseline',f.before],['Current',f.after]]){const box=el('div');box.append(el('strong',caption),el('pre',value(v)));columns.append(box);}
   card.append(columns);details.append(card);
  }
  maps();
 }
 function maps(){
  const changes=new Map(result.records.map(r=>[key(r),layoutOnly(r)?'layout':r.operation]));
  drawMap(beforeMap,baseline,current,changes,focused,'Baseline diagram location map');
  drawMap(afterMap,current,baseline,changes,focused,'Current diagram location map');
 }
 function renderRows(){
  const list=result.records.filter(r=>chosen==='all'||(chosen==='layout-only'?layoutOnly(r):chosen.startsWith('op:')?r.operation===chosen.slice(3)&&!layoutOnly(r):r.categories.includes(chosen)));
  rows.replaceChildren();
  if(!list.length)rows.append(el('p','Nothing to show in this filter.','cmp-muted'));
  for(const row of list){
   const btn=el('button',undefined,'cmp-result');btn.type='button';btn.dataset.key=key(row);btn.setAttribute('aria-pressed','false');
   const operation=layoutOnly(row)?'layout':row.operation,badge=el('span',changeLabel[operation],'cmp-badge');badge.dataset.change=operation;
   const caption=el('span');caption.append(el('strong',row.label),el('small',[row.kind,row.id,...row.categories.map(c=>labels[c]||c)].filter(Boolean).join(' · ')));
   btn.append(badge,caption);btn.addEventListener('click',()=>showDetails(row));rows.append(btn);
  }
  if(list.length)showDetails(list.find(r=>key(r)===focused)||list[0]);
  else{focused=null;details.replaceChildren(el('p','Select a change to inspect its details.','cmp-muted'));maps();}
 }
 function render(){
  const c=result.counts;
  dialog.querySelector('#compare-baseline-name').textContent=source;
  dialog.querySelector('#compare-summary').textContent=[c.added+' added',c.removed+' removed',c.changed+' changed',c.layoutOnly+' layout only'].join(' · ');
  const warning=dialog.querySelector('#compare-caution');
  warning.textContent=!result.matched&&result.currentObjects&&result.baselineObjects
   ?'No common object IDs and types. These may be different diagrams. Added and removed only mean presence in each file.'
   :result.matched<Math.min(result.baselineObjects,result.currentObjects)/2
    ?'Fewer than half of the objects in the smaller project match. Review the baseline before interpreting the changes.'
    :'Objects match by exact ID and type. A changed ID appears as a removal and an addition. Camera changes are ignored.';
  filters.replaceChildren();
  for(const [id,label] of [['all','All'],['op:added','Added'],['op:removed','Removed'],['op:changed','Changed'],['layout-only','Layout only'],['flow','Flow'],['metadata','Metadata'],['routing','Routing'],['appearance','Appearance']]){
   const b=el('button',label);b.type='button';b.dataset.filter=id;b.setAttribute('aria-pressed',String(id===chosen));
   b.addEventListener('click',()=>{chosen=id;for(const btn of filters.querySelectorAll('button'))btn.setAttribute('aria-pressed',String(btn.dataset.filter===chosen));renderRows();});filters.append(b);
  }
  output.hidden=false;renderRows();announce(result.records.length?'Comparison ready. The working diagram is unchanged.':'No differences found. The working diagram is unchanged.');
 }
 async function runComparison(label,getBaseline){
  stop();const token=run;const task=new AbortController();abort=task;chosen='all';focused=null;pending('Reading baseline…');
  try{
   const text=await getBaseline(task.signal);
   if(run!==token||!dialog.open)return;
   baseline=text.model??readCompareProject(typeof text==='string'?text:text.source);current=getCurrent();result=compareDiagrams(current,baseline);source=text.name?label+' · '+text.name:label;render();
  }catch(e){if(run===token&&dialog.open)announce(e.message||'Could not compare this project.',true);}
  finally{if(run===token){abort=null;submit.disabled=false;}}
 }
 function renderTabOptions(){
  openTabs=getOpenTabs();
  tabs.hidden=!openTabs.length;
  const placeholder=el('option','Choose a diagram tab…');placeholder.value='';
  tabSelect.replaceChildren(placeholder);
  openTabs.forEach((tab,i)=>{const option=el('option',tab.label);option.value=String(i);tabSelect.append(option);});
  tabRun.disabled=true;
 }
 function compareTab(){
  if(tabSelect.value==='')return;
  const baselineTab=openTabs[Number(tabSelect.value)];if(!baselineTab)return;
  file.value='';url.value='';
  runComparison(baselineTab.label,()=>({model:JSON.parse(baselineTab.text)}));
 }
 tabSelect.addEventListener('change',()=>{tabRun.disabled=tabSelect.value==='';});
 tabRun.addEventListener('click',compareTab);
 function resetTabChoice(){tabSelect.value='';tabRun.disabled=true;}
 file.addEventListener('change',()=>{
  const selected=file.files?.[0];if(!selected)return;resetTabChoice();
  runComparison(selected.name,()=>{if(selected.size>1048576)throw new Error('Choose a Studio JSON project up to 1 MiB.');return selected.text();});
 });
 form.addEventListener('submit',e=>{
  e.preventDefault();
  const link=url.value.trim();resetTabChoice();
  runComparison('GitHub baseline',async signal=>{
   const parsed=parseGitHubLink(link);
   if(parsed.kind!=='file'||parsed.format!=='json')throw new Error('Paste a public GitHub link to a Studio .json file at a branch, tag or commit.');
   const found=await readGitHubDiagram(link,{signal});
   return {source:found.source,name:parsed.owner+'/'+parsed.repo+' · '+parsed.ref+' · '+found.path};
  });
 });
 dialog.querySelector('#compare-close').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{clear();if(restore?.isConnected&&restore.getClientRects().length)restore.focus({preventScroll:true});restore=null;});
 return {open(invoker){if(dialog.open)return;clear();renderTabOptions();restore=invoker;dialog.showModal();(openTabs.length?tabSelect:file).focus({preventScroll:true});},isOpen:()=>dialog.open};
}
