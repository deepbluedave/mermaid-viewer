import {createImagineIconLibrary,imagineIconFields} from './imagine-icons.mjs?v=agent-page-1';
import {DRAWING_FORMAT,makeRevisionContext} from './drawing-skill.mjs?v=canvas-text-1';
import {sidePoint,usableAuthoredPath} from './routing.mjs?v=authored-fold-1';
import {imaginedGuide} from './imagined-diagram.mjs?v=canvas-text-1';
const $=id=>document.getElementById('imagine-'+id);

export function imagineExample(id='intro'){
  if(id==='icons'){
    const file=imagineExample();
    file.title='Agent reviews a document';
    const [agent,doc]=file.diagram.nodes;
    Object.assign(agent,{label:'Review agent',height:108,...imagineIconFields('studio:agent')});
    Object.assign(doc,{label:'Case document',height:108,...imagineIconFields('lucide:file-text')});
    for(const e of file.diagram.connections)delete e.points;
    return file;
  }
  if(id==='technical'){
    const file=imagineExample('clear_corridor');
    const gateway=file.diagram.nodes.find(n=>n.id==='Gateway');
    gateway.description='Validates the delegated identity before it can request account records.';
    gateway.notes='Hypothetical design. Verify token lifetime and revocation with the identity team.';
    gateway.attributes=[{name:'Access',value:'Read only'},{name:'Trust boundary',value:'Issuer'},{name:'Evidence status',value:'Illustrative'}];
    file.diagram.connections.find(e=>e.id==='Read').notes='The issuer still enforces authorization for each request.';
    return file;
  }
  if(id!=='intro'){
    const {title,diagram}=imaginedGuide(id).examples[0];
    return {format:DRAWING_FORMAT,version:1,title,diagram};
  }
  return {format:DRAWING_FORMAT,version:1,title:'Request intake',diagram:{
    zones:[{id:'Ops',label:'Operations',x:0,y:0,width:520,height:220}],
    nodes:[{id:'Request',label:'Request',x:40,y:86,width:150,height:60,parentId:'Ops',shape:'rectangle'},
      {id:'Review',label:'Review',x:315,y:86,width:150,height:60,parentId:'Ops',shape:'rectangle'}],
    connections:[{id:'Send',source:'Request',target:'Review',sourceSide:'east',targetSide:'west',points:[{x:190,y:116},{x:315,y:116}]}]
  }};
}

// Keep the example short enough to be read directly in a browser accessibility snapshot.
export function formatImagineJSON(file){
  const {format,version,title,revision,diagram}=file;
  const head=[`"format": ${JSON.stringify(format)}`,`"version": ${version}`,`"title": ${JSON.stringify(title)}`];
  if(revision)head.push(`"revision": ${JSON.stringify(revision)}`);
  const list=name=>`    "${name}": [${diagram[name].length?'\n'+diagram[name].map(obj=>'      '+JSON.stringify(obj)).join(',\n')+'\n    ':''}]`;
  return '{\n  '+head.join(',\n  ')+',\n  "diagram": {\n'+['zones','nodes','connections'].map(list).join(',\n')+'\n  }\n}';
}


// In the browser form, endpoints can be derived from named side midpoints.
// The canonical format still carries exact points; no auto-layout changes it.
export function expandImagineShortcuts(file){
  const d=file?.diagram;
  if(!Array.isArray(d?.connections)||!Array.isArray(d.zones)||!Array.isArray(d.nodes))return file;
  const objects=new Map([...d.zones,...d.nodes].filter(o=>o&&typeof o==='object').map(o=>[o.id,o]));
  function points(edge,index){
    if(!edge||typeof edge!=='object')return edge;
    const at='diagram.connections['+index+']';
    if(Object.hasOwn(edge,'points')){
      if(Object.hasOwn(edge,'bends'))throw new Error(at+': use points or bends, not both.');
      return edge;
    }
    const {bends=[],...rest}=edge;
    const a=objects.get(edge.source),b=objects.get(edge.target),sides=['north','east','south','west'];
    const bounds=o=>o&&['x','y','width','height'].every(k=>Number.isFinite(o[k]));
    if(!bounds(a)||!bounds(b))throw new Error(at+': source and target must name existing boxes with geometry.');
    if(!sides.includes(edge.sourceSide)||!sides.includes(edge.targetSide))throw new Error(at+': specify sourceSide and targetSide.');
    if(!Array.isArray(bends)||bends.length>30||bends.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)))throw new Error(at+': bends must have 0–30 {x,y} points.');
    const start=sidePoint(a,edge.sourceSide),end=sidePoint(b,edge.targetSide);
    const endpoints=[start,...bends,end];
    const valid=path=>usableAuthoredPath({...edge,routing:'orthogonal',authoredPath:path},objects)&&
      path.slice(1).every((p,i)=>(p.x===path[i].x)!==(p.y===path[i].y));
    if(!valid(endpoints)){
      const horiz=side=>side==='east'||side==='west',xy=p=>'('+p.x+', '+p.y+')';
      const turn=horiz(edge.sourceSide)?{x:end.x,y:start.y}:{x:start.x,y:end.y};
      const hint=horiz(edge.sourceSide)!==horiz(edge.targetSide)&&valid([start,turn,end])?
        ' A geometrically valid one-bend option is '+xy(turn)+' if that corridor is clear.':'';
      throw new Error(at+' ('+String(edge.id||'?')+'): side midpoints do not form an orthogonal path with those bends. '+
        'Actual source '+edge.sourceSide+' '+xy(start)+'; target '+edge.targetSide+' '+xy(end)+
        '. Align the boxes, add bends, or supply exact points.'+hint);
    }
    return {...rest,points:endpoints};
  }
  return {...file,diagram:{...d,connections:d.connections.map(points)}};
}

export function createImagineEntry(api){
  const dialog=$('dialog'),input=$('json'),res=$('status'),context=$('context'),msg=$('context-status'),replacement=$('replace');
  const library=createImagineIconLibrary(dialog);
  let busy=false,revision=null,returnFocus=null;
  const options=['labels','notes','links','attributes'];
  function clearContext(){
    revision=null; context.hidden=true; context.textContent='';$('copy').hidden=true; replacement.checked=false;$('replace-row').hidden=true;
    msg.textContent=''; $('draw').textContent='Draw diagram';
  }
  function showExample(){
    const id=$('example-choice').value,file=imagineExample(id);
    // First show the easiest valid submission. The routed examples illustrate exact paths.
    if(id==='intro')for(const edge of file.diagram.connections)delete edge.points;
    $('example').textContent=formatImagineJSON(file);
  }
  $('example-choice').addEventListener('change',showExample);
  $('use-example').addEventListener('click',()=>{input.value=$('example').textContent;input.removeAttribute('aria-invalid');input.focus();res.textContent='Example loaded. Choose Draw diagram to open it or edit the JSON first.';});
  for(const key of options)$(key).addEventListener('change',clearContext);
  $('read').addEventListener('click',()=>{
    clearContext();
    try{
      const before=api.revision(),{portable,mapping}=makeRevisionContext(api.model(),Object.fromEntries(options.map(key=>[key,$(key).checked])));
      api.remember(portable.revision,mapping);revision={token:portable.revision,before,mapping};
      context.textContent=formatImagineJSON(portable);context.hidden=false;$('copy').hidden=false;
      $('replace-row').hidden=!api.canReplace();
      msg.textContent='Current layout JSON shown. Paste the complete revision above; it will open beside this tab by default.';
    }catch(e){msg.textContent=e.message;}
  });
  $('copy').addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(context.textContent);msg.textContent='Current layout JSON copied.';}
    catch{context.focus();msg.textContent='Clipboard unavailable. You can select the JSON above and copy it directly.';}
  });
  replacement.addEventListener('change',()=>{$('draw').textContent=replacement.checked?'Replace current diagram':'Draw diagram';});
  input.addEventListener('input',()=>input.removeAttribute('aria-invalid'));
  $('form').addEventListener('submit',async event=>{
    event.preventDefault();if(busy)return;
    busy=true; $('draw').disabled=true;res.textContent='Checking the diagram…';
    try{
      if(replacement.checked)await api.replace(input.value,revision);
      else await api.draw(input.value);
      dialog.close();
    }catch(e){res.textContent=e.message;input.setAttribute('aria-invalid','true');input.focus();}
    finally{busy=false;$('draw').disabled=false;}
  });
  $('close').addEventListener('click',()=>{if(!busy)dialog.close();});
  dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
  dialog.addEventListener('close',()=>{library.reset();clearContext();if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});returnFocus=null;});
  return {isOpen:()=>dialog.open,show(invoker){
    if(dialog.open)return;
    clearContext();returnFocus=invoker;input.value='';input.removeAttribute('aria-invalid');res.textContent='';$('draw').textContent='Draw diagram';
    $('revision').open=false;for(const key of options)$(key).checked=false;
    $('example-choice').value='intro';showExample();dialog.showModal();input.focus({preventScroll:true});
  }};
}
