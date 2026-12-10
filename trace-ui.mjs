import {identityText} from './core.mjs?v=editor-five-1';
import {traceFlow, traceVisibleObjects, traceWitness} from './trace-flow.mjs?v=architecture-review-1';

const shortZone = text => String(text||'').replace(/\bavailability zone\b/gi,'AZ');
const heading = n => simple(identityText(n).split(/\n/,1)[0])||n.id;
const simple = text => String(text||'').replace(/\s+/g,' ').trim();
const terms = text => simple(text).toLowerCase().normalize('NFKD').replace(/\p{Diacritic}/gu,'').replace(/\bavailability zone\b/g,'az').replace(/[^\p{Letter}\p{Number}]+/gu,' ').trim().split(/\s+/).filter(Boolean);

export function createTracePanel({panel, world, read, returnFocus}) {
  const fields = ['source','target'].map(id=>({
    id,select:panel.querySelector('#trace-'+id),search:panel.querySelector('#trace-'+id+'-search')
  }));
  const source=fields[0].select,target=fields[1].select;
  const summary=panel.querySelector('#trace-summary'),narrative=panel.querySelector('#trace-narrative');
  const picker=panel.querySelector('#trace-pick'),hint=panel.querySelector('#trace-pick-hint');
  const viewport=panel.parentElement;
  let identity, optionKey='', showing=false, picking=null, current=null;
  let objects=[], lookup=new Map();
  function setText(el,text){if(el.textContent!==text)el.textContent=text;}
  function breadcrumb(n){
    const parents=[];
    for(let p=lookup.get(n.parentId);p;p=lookup.get(p.parentId))parents.unshift(simple(identityText(p))||p.id);
    return parents;
  }
  function display(n){return simple(identityText(n))||n.id;}
  function named(n){
    const label=heading(n),peers=objects.filter(other=>heading(other)===label);
    if(peers.length<2)return label;
    const parent=breadcrumb(n).at(-1),ambiguous=peers.filter(other=>breadcrumb(other).at(-1)===parent).length>1;
    return label+' ('+((parent?shortZone(parent):'')+(ambiguous?(parent?' · ':'')+n.id:'' )||n.id)+')';
  }
  function entry(n) {
    const label=display(n), parents=breadcrumb(n);
    const caption=parents.length?[...parents].reverse().map(shortZone).join(' / ')+' › '+label+' ('+n.id+')':label===n.id?n.id:label+' ('+n.id+')';
    const nearest=parents.at(-1);
    const shortCaption=nearest?shortZone(nearest)+' › '+label+' ('+n.id+')':caption;
    return {id:n.id,caption,shortCaption,index:terms([label,n.id,...parents].join(' '))};
  }
  function matches(field) {
    const q=terms(field.search.value);
    return objects.map(entry).filter(o=>q.every(token=>o.index.some(word=>token.length===1?word===token:word.includes(token))));
  }
  function updateOptions(field) {
    const found = matches(field), previous=field.select.value;
    const retained=previous&&!found.some(o=>o.id===previous)&&lookup.get(previous);
    const options=retained?[entry(retained),...found]:found;
    field.select.replaceChildren(new Option(found.length?'Choose an object…':'No matching objects',''),...options.map(o=>{const option=new Option(o.shortCaption,o.id);option.title=o.caption;return option;}));
    field.select.value = options.some(o=>o.id===previous)?previous:'';
    return found;
  }
  function setPicking(value) {
    picking=value;
    viewport.dataset.tracePick=picking||'';
    picker.setAttribute('aria-pressed',String(Boolean(picking)));
    setText(picker,picking?'Cancel canvas pick':'Pick on canvas');
    hint.hidden=!picking;
    setText(hint,picking==='source'?'Click the starting node or zone. Drag to pan.':picking==='target'?'Click the destination. Drag to pan.':'');
  }
  function render() {
    const scene=world.querySelector('#diagram-scene'),{model,documentId}=read();
    if(documentId!==identity){
      if(identity!==undefined){
        source.value='';target.value='';
        for(const f of fields)f.search.value='';
        setPicking(null);optionKey='';
      }
      identity=documentId;
    }
    current=null;
    if(panel.hidden){if(!showing)return;showing=false;}else showing=true;
    objects=[...model.nodes,...model.zones];lookup=new Map(objects.map(o=>[o.id,o]));
    if(!panel.hidden){
      const next=JSON.stringify(objects.map(n=>[n.id,identityText(n),n.parentId]));
      if(optionKey!==next){optionKey=next;for(const f of fields)updateOptions(f);}
    }
    let result;
    if(panel.hidden||!source.value||!target.value)setText(summary,'Choose a source and target to highlight their flow.');
    else if(source.value===target.value)setText(summary,'Choose two different objects.');
    else{
      result=traceFlow(model,source.value,target.value);
      if(!result.found)setText(summary,'No route follows the arrows from source to target.');
    }
    const objectEls=[...(scene?.querySelectorAll('[data-object-id]')??[])];
    const nodeMap=result?.found?traceVisibleObjects(model,result.nodeIds):null, edgeIds=new Set(result?.edgeIds);
    let route='';
    if(nodeMap){
      const visibleEdges=new Set(objectEls.filter(el=>el.dataset.kind==='edge').map(el=>el.dataset.objectId));
      const hidden=result.edgeIds.some(id=>!visibleEdges.has(id))||result.nodeIds.some(id=>nodeMap.endpoints.get(id)!==id);
      const count=result.edgeIds.length, witness=traceWitness(model,source.value,target.value);
      setText(summary,count+(count===1?' connection':' connections')+' in the flow.'+(hidden?' Part of it is inside a collapsed container.':''));
      const limit=10, parts=witness.length>limit?[...witness.slice(0,5),null,...witness.slice(-4)]:witness;
      if(parts.length)route='One route: '+parts.map(id=>id===null?'…':named(lookup.get(id))).join(' → ');
      current={...result,sourceId:source.value,targetId:target.value};
    }
    setText(narrative,route);narrative.hidden=!route;
    const awaiting=picking==='target'&&source.value?traceVisibleObjects(model,[source.value]).projected:null;
    for(const el of objectEls){
      const id=el.dataset.objectId;
      if(el.matches('.diagram-node,.diagram-zone')){
        if(picking&&!el.hasAttribute('tabindex')){
          el.setAttribute('tabindex','0');el.setAttribute('data-trace-temporary-focus','');el.setAttribute('role','graphics-symbol');
        }else if(!picking&&el.hasAttribute('data-trace-temporary-focus')){
          el.removeAttribute('tabindex');el.removeAttribute('data-trace-temporary-focus');el.removeAttribute('role');
        }
      }
      const active=nodeMap?(el.dataset.kind==='edge'?edgeIds.has(id):nodeMap.projected.has(id)):false;
      el.classList.toggle('trace-active',active);
      el.classList.toggle('trace-dimmed',Boolean(nodeMap&&!active));
      const from=Boolean(nodeMap&&el.dataset.kind!=='edge'&&nodeMap.endpoints.get(source.value)===id);
      const to=Boolean(nodeMap&&el.dataset.kind!=='edge'&&nodeMap.endpoints.get(target.value)===id);
      el.classList.toggle('trace-endpoint',from||to);
      el.classList.toggle('trace-start',from);
      el.classList.toggle('trace-finish',to);
      el.classList.toggle('trace-awaiting',Boolean(el.dataset.kind!=='edge'&&awaiting?.has(id)));
    }
  }
  function close(focus=true){setPicking(null);panel.hidden=true;render();if(focus!==false)returnFocus();}
  function open(){
    panel.hidden=false;render();
    const {selection}=read(),[selected]=selection;
    if(!source.value&&selection.size===1&&lookup.has(selected)){
      fields[0].search.value='';updateOptions(fields[0]);source.value=selected;render();
    }
    (source.value?fields[1].search:fields[0].search).focus({preventScroll:true});
  }
  function pickObject(id){
    if(!picking||!lookup.has(id))return false;
    if(picking==='target'&&source.value===id){setText(hint,'Choose a different destination node or zone.');return true;}
    const f=fields.find(field=>field.id===picking);
    f.search.value='';updateOptions(f);f.select.value=id;
    if(picking==='source'){
      fields[1].search.value='';updateOptions(fields[1]);target.value='';
      setPicking('target');
    }else{
      setPicking(null);picker.focus({preventScroll:true});
    }
    render();return true;
  }
  picker.addEventListener('click',()=>{
    setPicking(picking?null:'source');render();
    if(picking)viewport.focus({preventScroll:true});
  });
  for(const f of fields){
    f.search.addEventListener('input',()=>updateOptions(f));
    f.search.addEventListener('keydown',event=>{
      if(event.key!=='Enter')return;
      event.preventDefault();
      const [first]=matches(f);if(!first)return;
      f.select.value=first.id;setPicking(null);render();
      (f.id==='source'?fields[1].search:f.select).focus({preventScroll:true});
    });
    f.select.addEventListener('change',()=>{setPicking(null);render();});
  }
  function cancelPicking(focus=true){
    if(!picking)return false;
    setPicking(null);render();if(focus)picker.focus({preventScroll:true});return true;
  }
  panel.querySelector('#trace-close').addEventListener('click',close);
  panel.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    event.preventDefault();event.stopPropagation();
    if(!cancelPicking())close();
  });
  return {open,close,render,picking:()=>Boolean(picking),pickObject,cancelPicking,result:()=>current};
}
