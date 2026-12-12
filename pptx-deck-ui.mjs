import {MAX_DECK_SLIDES} from './pptx-export.mjs?v=tab-deck-1';

export function createPptxDeck({dialog,read,generate,download,report}){
  const list=dialog.querySelector('#deck-tabs'),all=dialog.querySelector('#deck-all');
  const save=dialog.querySelector('#deck-save'),close=dialog.querySelector('#deck-close'),back=dialog.querySelector('#deck-back');
  const status=dialog.querySelector('#deck-status'),format=dialog.querySelector('#deck-format');
  const notes=dialog.querySelector('#deck-notes'),name=dialog.querySelector('#deck-name');
  let tabs=[],selected=new Set(),working=false,invoker=null,returnToPreview=null,run=0;
  const picked=()=>tabs.filter(t=>selected.has(t.id));
  function el(tag,text){const e=document.createElement(tag);if(text)e.textContent=text;return e;}
  function shift(tab,dir){
    const group=picked(),target=group[group.indexOf(tab)+dir];
    if(!target)return;
    const i=tabs.indexOf(tab),j=tabs.indexOf(target);
    [tabs[i],tabs[j]]=[tabs[j],tabs[i]];render();
    const button=[...list.querySelectorAll('button')].find(b=>b.dataset.id===tab.id&&b.dataset.dir===String(dir));
    const other=[...list.querySelectorAll('button')].find(b=>b.dataset.id===tab.id&&!b.disabled);
    (button?.disabled?other||list.querySelector('input:checked'):button)?.focus();
  }
  function render(){
    const group=picked();
    save.disabled=working||!group.length;
    all.disabled=working||!tabs.some(t=>!t.empty);
    const eligible=tabs.filter(t=>!t.empty);
    const available=eligible.slice(0,MAX_DECK_SLIDES);
    all.textContent=available.every(t=>selected.has(t.id))&&group.length?'Clear selection':eligible.length>MAX_DECK_SLIDES?'Select first 16':'Select all';
    status.textContent=eligible.length?group.length+' of '+eligible.length+' diagrams selected.':'Open a non-empty diagram to export a deck.';
    list.replaceChildren(...tabs.map(tab=>{
      const row=el('li');row.className='deck-tab-row';
      const title=el('label'),box=el('input'),words=el('span'),titleLine=el('strong',tab.title);
      const i=group.indexOf(tab);
      const details=el('small',tab.empty?'Empty tab':[
        i>=0?'Slide '+(i+1):'Not included',tab.active?'Current tab':'',
        tab.draft?'Unapplied source not included':tab.dirty?'Includes unsaved canvas edits':''
      ].filter(Boolean).join(' · '));
      box.type='checkbox';box.checked=selected.has(tab.id);box.disabled=working||tab.empty;box.setAttribute('aria-label','Include '+tab.title);
      box.addEventListener('change',()=>{
        if(box.checked&&selected.size>=MAX_DECK_SLIDES){box.checked=false;status.textContent='Choose up to 16 diagrams.';return;}
        if(box.checked)selected.add(tab.id);else selected.delete(tab.id);
        render();
        [...list.querySelectorAll('input')].find(e=>e.dataset.id===tab.id)?.focus();
      });
      box.dataset.id=tab.id;
      words.append(titleLine,details);title.append(box,words);row.append(title);
      for(const [dir,arrow,word] of [[-1,'↑','up'],[1,'↓','down']]){
        const b=el('button',arrow);b.type='button';b.disabled=working||i<0||!group[i+dir];
        b.dataset.dir=dir;b.dataset.id=tab.id;b.title='Move '+tab.title+' '+word;b.setAttribute('aria-label',b.title);
        b.addEventListener('click',()=>shift(tab,dir));row.append(b);
      }
      return row;
    }));
  }
  all.addEventListener('click',()=>{
    const top=tabs.filter(t=>!t.empty).slice(0,MAX_DECK_SLIDES);
    selected=top.every(t=>selected.has(t.id))?new Set():new Set(top.map(t=>t.id));render();
  });
  close.addEventListener('click',()=>dialog.close());
  back.addEventListener('click',()=>{
    if(!returnToPreview)return;
    const reopen=returnToPreview,settings={format:format.value,notes:notes.checked};
    ++run;dialog.close();
    reopen(settings);
  });
  dialog.addEventListener('close',()=>{if(dialog.open)return;++run;working=false;tabs=[];selected.clear();returnToPreview=null;if(invoker?.isConnected&&!dialog.ownerDocument.querySelector('dialog[open]'))invoker.focus();});
  function safeName(){
    const base=name.value.replace(/\.pptx$/i,'').replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').trim();
    return (base||'Diagram review').slice(0,120)+'.pptx';
  }
  save.addEventListener('click',async()=>{
    if(working||!picked().length)return;
    working=true;const token=++run,slides=picked(),filename=safeName();
    const settings={format:format.value,notes:notes.checked};format.disabled=notes.disabled=name.disabled=true;render();
    try{
      const file=await generate(slides,settings,{
        active:()=>dialog.open&&token===run,
        progress:(i)=>{if(dialog.open&&token===run)status.textContent='Preparing slide '+i+' of '+slides.length+'…';}
      });
      if(token!==run||!dialog.open)return;
      download(file,filename);report('PowerPoint deck exported with '+slides.length+' '+(slides.length===1?'slide.':'slides.'));dialog.close();
    }catch(e){if(token===run&&dialog.open){working=false;format.disabled=notes.disabled=name.disabled=false;render();status.textContent=e.message||'Could not create the PowerPoint deck.';}}
  });
  return {
    open(from,preferences={},onBack=null){
      if(dialog.open)return;
      invoker=from;tabs=read();selected=new Set(tabs.filter(t=>t.active&&!t.empty).map(t=>t.id));working=false;
      returnToPreview=onBack;back.hidden=!onBack;
      name.disabled=format.disabled=notes.disabled=false;name.value='Diagram review';format.value=preferences.format==='picture'?'picture':'editable';notes.checked=Boolean(preferences.notes);
      render();dialog.showModal();name.focus();
    },
    isOpen:()=>dialog.open
  };
}
