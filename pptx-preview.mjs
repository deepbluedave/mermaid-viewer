import {measureEditableSlide} from './pptx-shapes.mjs?v=pptx-spacing-1';
import {fitSlide} from './pptx-export.mjs?v=tab-deck-1';
import {traceVisibleObjects} from './trace-flow.mjs?v=editor-five-1';

import {collectSpeakerNotes} from './pptx-notes.mjs?v=tab-deck-1';

const slideWidth=12192000,slideHeight=6858000,recommendedPt=18;
export function scopedExportIds(model, scope, selected, trace) {
  if(scope==='all')return null;
  const objects=[...model.nodes,...model.zones],byId=new Map(objects.map(n=>[n.id,n]));
  if(scope==='trace'){
    if(!trace?.found)return new Set();
    return new Set([...traceVisibleObjects(model,trace.nodeIds).projected,...trace.edgeIds]);
  }
  const direct=new Set([...selected].filter(id=>byId.has(id)));
  const ids=new Set(direct);
  for(const n of objects)for(let parent=byId.get(n.parentId);parent;parent=byId.get(parent.parentId))if(direct.has(parent.id)){ids.add(n.id);break;}
  const internal=model.edges.filter(e=>ids.has(e.source)&&ids.has(e.target));
  for(const e of internal)ids.add(e.id);
  for(const e of model.edges)if(selected.has(e.id)){
    ids.add(e.id);ids.add(e.source);ids.add(e.target);
  }
  return ids;
}

export function createPptxPreview({dialog,read,renderDiagram,generate,download,report,openDeck}) {
  const choose=dialog.querySelector('#pptx-scope'), slide=dialog.querySelector('#pptx-slide'),
    img=slide.querySelector('img'), metric=dialog.querySelector('#pptx-legibility'), downloadButton=dialog.querySelector('#pptx-save'),
    stats=dialog.querySelector('#pptx-stats'),format=dialog.querySelector('#pptx-format'),
    includeNotes=dialog.querySelector('#pptx-include-notes'),notesCount=dialog.querySelector('#pptx-note-count');
  let snapshot=null,current=null,url=null,version=0,initialFocus=null;
  function clearUrl(){img.removeAttribute('src');img.hidden=true;if(url)URL.revokeObjectURL(url);url=null;}
  function message(text,state=''){metric.textContent=text;metric.dataset.state=state;}
  function updateControls(){
    downloadButton.textContent=format.value==='editable'?'Download editable PowerPoint':'Download PowerPoint picture';
    includeNotes.disabled=!current?.notes.length;
    notesCount.textContent=current?.notes.length?`${current.notes.length} visible ${current.notes.length===1?'node':'nodes'}; notes may include details not shown on the slide.`:'No visible nodes in this scope.';
  }
  async function update(){
    const token=++version,scope=choose.value;
    clearUrl();current=null;downloadButton.disabled=true;stats.textContent='';updateControls();
    message('Preparing the slide preview…');
    try{
      const ids=scopedExportIds(snapshot.model,scope,snapshot.selected,snapshot.trace);
      if(ids&&!ids.size){message('There are no objects in this scope.','warning');return;}
      const svg=await renderDiagram(snapshot,ids);
      if(token!==version||!dialog.open)return;
      const metrics=measureEditableSlide(svg),fit=fitSlide(svg.width,svg.height);
      img.style.cssText=`left:${100*fit.x/slideWidth}%;top:${100*fit.y/slideHeight}%;width:${100*fit.cx/slideWidth}%;height:${100*fit.cy/slideHeight}%`;
      url=URL.createObjectURL(new Blob([svg.text],{type:'image/svg+xml'}));img.src=url;img.hidden=false;
      const {minPt,maxPt,smallCount,labelCount}=metrics;
      const showPt=n=>n.toFixed(2).replace(/\.?0+$/,'');
      stats.textContent=labelCount?`${showPt(minPt)}${minPt===maxPt?'':'–'+showPt(maxPt)} pt label text · ${labelCount} ${labelCount===1?'label':'labels'}`:'No text labels in this scope';
      if(smallCount){
        const advice=scope==='all'?'Try a selection or traced flow to show fewer details at a larger size.':'This detail view may suit close reading. For a room, use a tighter selection or a separate slide.';
        message(`${smallCount} of ${labelCount} labels are below the ${recommendedPt} pt room-reading guide. ${advice}`,'warning');
      }
      else if(labelCount)message(`All label text is at least ${recommendedPt} pt in the exported file. Check legibility at the distance people will view it.`,'good');
      else message('This scope exports graphics without text.');
      current={svg,scope,notes:collectSpeakerNotes(snapshot.model,ids)};updateControls();downloadButton.disabled=false;
    }catch(e){if(token===version)message(e.message||'Could not prepare the preview.','warning');}
  }
  choose.addEventListener('change',update);
  format.addEventListener('change',updateControls);
  dialog.querySelector('#pptx-close').addEventListener('click',()=>dialog.close());
  dialog.querySelector('#pptx-open-deck').addEventListener('click',()=>{
    const from=initialFocus,preferences={scope:choose.value,format:format.value,notes:includeNotes.checked};
    ++version;dialog.close();
    openDeck(from,preferences);
  });
  dialog.addEventListener('close',()=>{if(dialog.open)return;++version;clearUrl();snapshot=null;current=null;if(!dialog.ownerDocument.querySelector('dialog[open]'))initialFocus?.focus?.();});
  downloadButton.addEventListener('click',async()=>{
    if(!current||!snapshot)return;
    const job=current,doc=snapshot,generation=version,kind=format.value,speakerNotes=includeNotes.checked&&job.notes.length?job.notes:null;
    downloadButton.disabled=true;
    try{
      const file=await generate(job.svg,{format:kind,title:doc.title,speakerNotes});
      if(version!==generation||!dialog.open)return;
      const suffix=job.scope==='all'?'':job.scope==='trace'?'-trace':'-selection';
      download(file,`${doc.title}${suffix}${kind==='editable'?'-editable':''}${speakerNotes?'-with-notes':''}.pptx`);
      report(speakerNotes?'PowerPoint exported with speaker notes.':kind==='editable'?'PowerPoint exported as editable shapes.':'PowerPoint exported as one widescreen slide.');dialog.close();
    }catch(e){if(version===generation){message(e.message||'Could not export the slide.','warning');downloadButton.disabled=false;}}
  });
  return {open(invoker,preferences={}){
    if(dialog.open)return;
    snapshot=read();initialFocus=invoker?.isConnected?invoker:null;
    choose.querySelector('[value="selection"]').disabled=!snapshot.selected.size;
    choose.querySelector('[value="trace"]').disabled=!snapshot.trace?.found;
    choose.value=[...choose.options].some(o=>o.value===preferences.scope&&!o.disabled)?preferences.scope:'all';
    format.value=preferences.format==='picture'?'picture':'editable';includeNotes.checked=Boolean(preferences.notes);
    dialog.showModal();choose.focus();update();
  },isOpen:()=>dialog.open};
}
