import {toolbarCapacity,toolbarGlyphs} from './contextual-icons.mjs?v=1';
import {chromeChoices,createAppChrome} from './app-chrome.mjs?v=1';
import {rankDiscovery,normalizeDiscovery} from "./discovery.mjs?v=desktop-workflow-1";
import {iconLabel,ensureIconPacks,iconCatalog,searchIcons} from './icons.mjs?v=editor-five-1';
import {iconPreview} from './icon-picker.mjs?v=desktop-workflow-1';
import { object, identityText, items, descendants, zonePadding, objectColors, MAX_ZONE_PADDING } from './core.mjs?v=editor-five-1';
import { attachmentKey } from './attachments.mjs?v=editor-five-1';
import { MAX_WAYPOINTS } from './waypoints.mjs?v=editor-five-1';
import {themes,diagramTheme} from './themes.mjs?v=editor-five-1';
import {svgElement} from './scene.mjs?v=editor-five-1';

const $ = id => document.getElementById(id);
import {shapeNames,shapeParts,iconBody} from './node-shapes.mjs?v=editor-five-1';
const sideNames = [['', 'Automatic'], ['north', 'Top'], ['east', 'Right'], ['south', 'Bottom'], ['west', 'Left']];
const alignNames = [['left', 'Left'], ['center-x', 'Horizontal center'], ['right', 'Right'], ['top', 'Top'], ['center-y', 'Vertical center'], ['bottom', 'Bottom']];
const toolNames = [['select', 'Select'], ['pan', 'Pan'], ['node', 'Node'], ['zone', 'Zone'], ['connect', 'Connect']];

// Each surface captures a target, then calls the application's existing operation.
// Menus never infer a canvas point from the position of their DOM element.
export function createEditingControls(api) {
  const rootOverlay = $('editing-overlay'), bar = $('selection-actions'), viewport = $('viewport');
  let overlay=rootOverlay;
  let open = null, barKey = '', touch = null, heldTouch = null, ghostClick = null, blockedClick = false;
  let menuSearch = '', menuSearchTime = 0, desktopKey='';
  const desktopContext=$('desktop-context'), insertButton=$('btn-insert'), commandsButton=$('btn-command-palette');
  const recentKey='diagram-studio:insert-recents:v1';
  let recent=[];
  try{const saved=JSON.parse(localStorage.getItem(recentKey)||'[]');if(Array.isArray(saved))recent=saved.filter(p=>p?.kind==='zone'||p?.kind==='node'&&shapeNames.some(([shape])=>shape===p.shape)&&(!p.icon||/^[A-Za-z][\w-]*:[A-Za-z0-9][\w-]*$/.test(p.icon))).slice(0,6);}catch{/* recents are optional */}
  const shapePreset=(shape)=>({kind:'node',shape,label:shapeNames.find(([id])=>id===shape)?.[1]||'New node'});
  const iconPreset=icon=>({kind:'node',shape:'icon',icon,label:iconLabel(icon).replace(/^aws\s+/i,'').replace(/\b(?:ec2|s3|rds)\b/gi,v=>v.toUpperCase())});
  const awsPresets=['ec2','s3','lambda','dynamodb'].map(name=>iconPreset('logos:aws-'+name));
  const zonePreset={kind:'zone',label:'Zone'};
  const presetId=p=>[p.kind,p.shape,p.icon].join(':');
  const narrow = matchMedia('(max-width: 850px)');
  let desktopSourceVisible=!$('source-panel').hidden,desktopInspectorVisible=true;
  const state = () => api.state();
  const appChrome=createAppChrome(document.documentElement,matchMedia('(prefers-color-scheme: dark)'),()=>localStorage);
  const modifier=navigator.platform.includes('Mac')?'⌘':'Ctrl+';
  const button = (label, action, id) => {
    const b = document.createElement('button');
    b.textContent = label; b.title = label; if (id) b.id = id;
    b.addEventListener('click', action); return b;
  };
  const targetItem = target => object(state().model, target.id);
  function currentTarget() {
    const {model, selection, activeWaypoint} = state(), ids = [...selection];
    if (ids.length > 1) return {kind: 'multiple', ids};
    if (!ids.length) return {kind: 'canvas', ids: []};
    const n = object(model, ids[0]);
    if (!n) return {kind: 'canvas', ids: []};
    if (activeWaypoint) return {kind: 'waypoint', id: n.id, ids, index: activeWaypoint.index};
    return {kind: model.edges.includes(n) ? 'connection' : model.zones.includes(n) ? 'zone' : 'node', id: n.id, ids};
  }
  function rootCount(target) {
    const m = state().model, selected = items(m).filter(n => target.ids.includes(n.id));
    return selected.filter(n => !selected.some(other => other !== n && descendants(m, other.id).has(n.id))).length;
  }
  function reason(command, target) {
    if (state().busy || state().gesture) return 'Wait for the current operation to finish';
    const n = targetItem(target);
    if(command==='delete'&&!target.ids.length)return 'Select something to delete';
    if(command==='object-colors'&&!['node','zone'].includes(target.kind))return 'Select a shape or container';
    if(command==='edit-object-text'&&!['node','zone','connection'].includes(target.kind))return 'Select a single object';
    if(command==='collapse'&&n?.collapsible===false)return 'This container stays expanded';
    if(command==='insert-step'&&(state().review||!n||!state().model.edges.includes(n)||n.source===n.target))return 'Select a connector between two different objects';
    if(command==='copy'&&!target.ids.length)return 'Select diagram objects to copy';
    if(command==='undo'&&!state().history.past.length&&!state().pendingUndo)return 'There are no edits to undo';
    if(command==='redo'&&!state().history.future.length)return 'There are no edits to redo';
    if (command === 'align' && rootCount(target) < 2) return 'Select at least two separate nodes or zones';
    if (command === 'match-size' && !matchable(target)) return 'Select at least two standalone nodes';
    if (command === 'distribute' && rootCount(target) < 3) return 'Select at least three separate nodes or zones';
    if (command === 'reset-route' && !n?.waypoints?.length) return 'This connection has no manual waypoints';
    if (command === 'reset-label' && !n?.labelPosition) return 'This label has automatic placement';
    if (command === 'waypoint' && (n?.waypoints?.length || 0) >= MAX_WAYPOINTS) return `A connection can have at most ${MAX_WAYPOINTS} waypoints`;
    return '';
  }
  function available(b, command, target) {
    const why = reason(command, target); b.disabled = Boolean(why);
    b.title = why || b.getAttribute('aria-label') || b.textContent; b.setAttribute('aria-disabled', String(Boolean(why)));
    if (why) b.setAttribute('aria-description', why); else b.removeAttribute('aria-description');
  }
  function hasZones(target) { return target.ids.some(id => state().model.zones.some(z => z.id === id)); }
  function objectDefinitions(target) {
    const n = targetItem(target), row = (command, label) => ({command, label,submenu:['shape','style','arrows','align','distribute'].includes(command)});
    switch (target.kind) {
      case 'node': return [row('label', 'Edit label'), row('shape', 'Shape'), row('color', 'Color'), row('connect', 'Connect from here'), row('fit-label', 'Fit to label'), {command:'show-description',label:'Show description',checked:Boolean(n?.showDescription)}, ...(n?.container&&n.collapsible!==false?[row('collapse',n.collapsed?'Expand container':'Collapse container')]:[]), row('container', n?.container ? 'Disable container' : 'Enable container'), row('details', 'Details'), row('delete', 'Delete node')];
      case 'connection': return [row('insert-step', target.point?'Insert step here…':'Insert step…'), row('label', 'Edit label'), row('style', 'Line style'), row('arrows', 'Arrows'), row('waypoint', target.point ? 'Add waypoint here' : 'Add waypoint'), row('attachments', 'Attachments'), row('reset-label', 'Reset label position'), row('reset-route', 'Reset route'), row('details', 'Details'), row('delete', 'Delete connection')];
      case 'label': return [row('insert-step', target.point?'Insert step here…':'Insert step…'), row('label', 'Edit label'), row('reset-label', 'Reset label position'), row('connection-actions', 'Connection actions')];
      case 'waypoint': return [row('remove-waypoint', 'Remove waypoint'), row('connection-actions', 'Connection actions')];
      case 'zone': return [row('label', 'Edit label'),{command:'show-description',label:'Show description',checked:Boolean(n?.showDescription)}, ...(n?.collapsible!==false?[row('collapse',n?.collapsed?'Expand zone':'Collapse zone')]:[]),row('fit-zone', 'Fit to contents'), row('padding', 'Padding'), row('color', 'Color'), row('details', 'Details'), row('delete', 'Delete zone')];
      case 'multiple': return [row('align', 'Align'), row('distribute', 'Distribute'), ...(hasZones(target) ? [row('fit-zone', 'Fit selected zones')] : []), row('details', 'Details'), row('delete', 'Delete selection')];
      default: return [row('node', target.point ? 'Add node here' : 'Add node'), row('zone', target.point ? 'Add zone here' : 'Add zone'), row('fit-diagram', 'Fit diagram')];
    }
  }
  function definitions(target){
    const entries=objectDefinitions(target);
    const clipboard=[];if(target.ids.length)clipboard.push({command:'copy',label:'Copy',shortcut:modifier+'C',separated:true});
    clipboard.push({command:target.point?'paste-here':'paste',label:target.point?'Paste here':'Paste',shortcut:modifier+'V',separated:!target.ids.length});
    const index=entries.findIndex(e=>['details','delete'].includes(e.command));entries.splice(index<0?entries.length:index,0,...clipboard);
    return entries;
  }
  function matchable(target){const {model}=state();return target.ids.length>=2&&target.ids.every(id=>model.nodes.some(n=>n.id===id&&!n.container));}
  function desktopActions(target){
    const row=(command,label,submenu=false,popup=submenu?'menu':null)=>({command,label,submenu,popup});
    switch(target.kind){
      case 'node':return [row('shape','Shape',true),row('pick-node-icon','Icon library…',false,'dialog'),row('fill-color','Fill colour…',false,'dialog'),row('text-color','Text colour…',false,'dialog'),row('fit-label','Fit to label')];
      case 'connection':return [row('style','Line',true),row('arrows','Arrows',true),row('route-tools','Route',true)];
      case 'waypoint':return [row('route-tools','Route',true),row('remove-waypoint','Remove point')];
      case 'zone':return [row('fit-zone','Fit to contents'),row('fill-color','Fill colour…',false,'dialog'),row('text-color','Text colour…',false,'dialog'),row('padding','Padding…',false,'dialog')];
      case 'multiple':return [row('align','Align',true),row('distribute','Distribute',true),...(matchable(target)?[row('match-size','Match size',true)]:[]),...(hasZones(target)?[row('fit-zone','Fit zones')]:[])];
      default:return [];
    }
  }
  function rememberPreset(preset){
    recent=[preset,...recent.filter(p=>presetId(p)!==presetId(preset))].slice(0,6);
    try{localStorage.setItem(recentKey,JSON.stringify(recent));}catch{/* private mode may block storage */}
  }
  const defaultShapes=shapeNames.filter(([shape])=>shape!=='icon').map(([shape])=>({
    ...shapePreset(shape), keywords:({rectangle:'box process step',rounded:'soft box process step',diamond:'decision branch conditional',circle:'round start end',cylinder:'database storage',stadium:'pill terminal start end',human:'person user',agent:'robot bot AI'})[shape]||''
  }));
  function searchField(id,label,placeholder) {
    const caption=document.createElement('label');caption.htmlFor=id;caption.className='visually-hidden';caption.textContent=label;
    const field=document.createElement('input');field.id=id;field.type='search';field.placeholder=placeholder;field.autocomplete='off';field.spellcheck=false;field.className='discovery-search';
    overlay.append(caption,field);return field;
  }
  function discoveryStatus() {
    const status=document.createElement('p');status.setAttribute('role','status');status.className='discovery-status';status.hidden=true;return status;
  }
  function setDiscoveryStatus(el,message){el.textContent=message;el.hidden=!message;}
  function navigateDiscovery(event,host,search){
    if(event.altKey||event.ctrlKey||event.metaKey||event.isComposing)return;
    const rows=[...host.querySelectorAll('button:not(:disabled)')];
    const index=rows.indexOf(event.target);
    if(event.key==='Enter'&&event.target===search&&rows.length){event.preventDefault();rows[0].click();return true;}
    if(event.key==='ArrowDown'&&(event.target===search||index>=0)&&rows.length){event.preventDefault();rows[Math.min(rows.length-1,index+1)].focus();return true;}
    if(event.key==='ArrowUp'&&index>=0){event.preventDefault();(rows[index-1]||search).focus();return true;}
  }
  function insertPalette(event,connection=null,menuInvoker=null){
    const invoker=connection?connection.invoker:menuInvoker||insertButton;
    const anchor=connection?.anchor||anchorFor(invoker),target={kind:'global',ids:[]};
    if(!connection&&open?.type==='insert'){dismiss();return;}
    if(narrow.matches||state().review||reason('insert-preset',target)||!beforeAction())return;
    show('insert',target,anchor,invoker,connection?'Connect to a new node':'Insert into diagram');
    const current=open;current.onClose=connection?.onClose;
    const search=searchField('insert-search',connection?'Search node shapes and icons':'Search shapes, zones and icons',connection?'Search node shapes and icons…':'Search shapes, zones and icons…');
    const hint=document.createElement('p');hint.className='insert-hint';hint.textContent=connection?'Choose the new node to connect here. Esc cancels.':'Choose, then click the canvas. Or drag a tile straight onto it.';overlay.append(hint);
    const status=discoveryStatus(),results=document.createElement('div');overlay.append(status,results);
    let queryVersion=0,lastQuery='';
    const choose=p=>{rememberPreset(p);if(connection){dismiss(false);connection.choose(p);}else {dismiss(false);api.execute('insert-preset',target,p);}};
    const addSection=(heading,presets)=>{
      if(!presets.length)return;
      const h=document.createElement('h3');h.textContent=heading;results.append(h);
      const group=document.createElement('div');group.className='insert-tiles';group.setAttribute('role','group');group.setAttribute('aria-label',heading);
      for(const preset of presets){
        const b=button('',()=>choose(preset));
        b.type='button';b.dataset.insertTile=presetId(preset);if(preset.icon)b.dataset.insertIcon=preset.icon;
        b.setAttribute('aria-label',preset.label);b.title=preset.icon||'Insert '+preset.label;
        const label=document.createElement('span');label.textContent=preset.label;
        b.append(preset.icon?iconPreview(preset.icon,23):shapePreview(preset.kind==='zone'?'zone':preset.shape),label);
        if(!connection)b.addEventListener('pointerdown',event=>api.startPaletteDrag(event,preset.kind,preset));
        group.append(b);
      }results.append(group);
    };
    function paintIcons(presets) {
      ensureIconPacks(presets.map(p=>p.icon).filter(Boolean)).then(()=>{
        if(open!==current)return;
        for(const tile of results.querySelectorAll('[data-insert-icon]'))tile.firstElementChild?.replaceWith(iconPreview(tile.dataset.insertIcon,23));
      }).catch(()=>{});
    }
    const browse=button('Browse all icon packs…',()=>{const query=search.value.trim();dismiss(false);api.pickInsertIcon(invoker||viewport,icon=>choose(iconPreset(icon)),query);},'btn-insert-icons');
    browse.setAttribute('aria-haspopup','dialog');overlay.append(browse);
    const shapeOptions=connection?defaultShapes:[...defaultShapes,{...zonePreset,keywords:'boundary group container region swimlane'}];
    function renderSearch(){
      const version=++queryVersion,query=normalizeDiscovery(search.value);lastQuery=search.value;
      results.replaceChildren();
      if(!query){
        const existing=recent.filter(p=>!connection||p.kind==='node');
        setDiscoveryStatus(status,'');addSection('Recent insertions',existing);
        addSection(connection?'Shapes':'Shapes and zones',shapeOptions);addSection('AWS starters',awsPresets);
        paintIcons([...existing,...awsPresets]);position();return;
      }
      const shapes=rankDiscovery(shapeOptions,query);
      addSection(connection?'Matching shapes':'Matching shapes and zones',shapes);
      setDiscoveryStatus(status,'Searching icon packs…');position();
      iconCatalog().then(catalog=>{
        if(open!==current||version!==queryVersion)return;
        const {items,total}=searchIcons(catalog,query,'',0,12);
        const presets=items.map(i=>({...iconPreset(i.reference),label:i.reference.startsWith('logos:aws-')?i.label.replace(/\b(?:ec2|s3|rds)\b/gi,v=>v.toUpperCase()):i.label}));
        addSection('Matching icons',presets);
        setDiscoveryStatus(status,!total&&!shapes.length?'No matches. Try a shape, service or icon name.':total>presets.length?`Showing ${presets.length} of ${total.toLocaleString()} matching icons. Browse all for more.`:'');
        paintIcons(presets);position();
      }).catch(()=>{if(open===current&&version===queryVersion){setDiscoveryStatus(status,'The icon catalogue is unavailable. Shapes still work.');position();}});
    }
    search.addEventListener('input',()=>{if(search.value!==lastQuery)renderSearch();});
    current.discoveryKey=event=>navigateDiscovery(event,results,search);
    renderSearch();search.focus({preventScroll:true});return true;
  }
  function commandPalette(){
    if(open?.type==='commands'){dismiss();return;}
    const target=currentTarget(),anchor=anchorFor(commandsButton);
    if(narrow.matches||reason('',target)||!beforeAction())return;
    show('commands',target,anchor,commandsButton,'Search commands');
    const search=searchField('command-search','Search commands','Try “trace”, “match size” or “PowerPoint”…');
    const status=discoveryStatus(),results=document.createElement('div');results.className='command-results';results.setAttribute('role','group');results.setAttribute('aria-label','Matching commands');overlay.append(status,results);
    function why(entry,t) {
      if(entry.kinds&&!entry.kinds.includes(t.kind))return 'Selection has changed';
      if(entry.command==='match-size'&&t.kind!=='multiple')return 'Select multiple objects';
      if(entry.command==='graph-units'&&!state().graphPaper)return 'Turn on Graph Paper view first';
      return reason(entry.command,t);
    }
    function renderResults(){
      const t=currentTarget(),query=normalizeDiscovery(search.value),review=state().review;
      const matches=rankDiscovery(searchableCommands(t).filter(entry=>!review||entry.safe),query);
      const visible=query?matches:[...matches.filter(entry=>entry.kinds&&!why(entry,t)),...matches.filter(entry=>!entry.kinds)].slice(0,10);
      results.replaceChildren();
      for(const entry of visible){
        const b=button('',()=>{
          const selected=currentTarget();
          if(why(entry,selected)||(state().review&&!entry.safe))return;
          dismiss(false);activate(entry.command,selected,anchor,commandsButton,entry.value);
        });
        b.type='button';b.dataset.command=entry.command;b.disabled=Boolean(why(entry,t));if(b.disabled)b.title=why(entry,t);
        const name=document.createElement('strong'),detail=document.createElement('small');
        name.textContent=entry.label;detail.textContent=why(entry,t)||entry.group;
        b.append(name,detail);results.append(b);
      }
      setDiscoveryStatus(status,visible.length?'':'No matching commands. Try a different search.');
      results.scrollTop=0;position();
    }
    search.addEventListener('input',renderResults);
    const current=open;
    current.discoveryKey=event=>navigateDiscovery(event,results,search);
    renderResults();search.focus({preventScroll:true});
  }
  const desktopToolbar=desktopContext.closest('.toolbar');
  function contextIcon(command){
    const icon=svgElement('svg',{viewBox:'0 0 24 24','aria-hidden':'true'});
    icon.append(svgElement('path',{d:toolbarGlyphs[command]}));
    if(command==='fill-color'||command==='text-color')icon.append(svgElement('rect',{class:'context-swatch',x:3,y:20,width:18,height:3,rx:1}));
    return icon;
  }
  function sizeDesktopActions(){
    const more=$('desktop-selection-more');
    if(!more||desktopContext.hidden||narrow.matches||state().review)return;
    const controls=[...desktopContext.querySelectorAll('[data-desktop-command]')],style=getComputedStyle(desktopContext);
    const bar=desktopToolbar.getBoundingClientRect(),start=desktopContext.getBoundingClientRect().left;
    const room=bar.right-start-(parseFloat(style.paddingLeft)||0)-(parseFloat(style.borderLeftWidth)||0)-1;
    const count=toolbarCapacity(controls.length,room,parseFloat(style.getPropertyValue('--selection-icon-width')),parseFloat(style.columnGap));
    const focused=document.activeElement;
    controls.forEach((b,i)=>{b.hidden=i>=count;});
    more.hidden=count>=controls.length;
    if(controls.includes(focused)&&focused.hidden&&!more.hidden)more.focus({preventScroll:true});
    else if(focused===more&&more.hidden)controls.at(-1)?.focus({preventScroll:true});
    const activeRoot=rootMenu();
    if(activeRoot?.type==='menu'&&activeRoot.invoker===more&&(more.hidden||activeRoot.entries?.length!==controls.length-count))dismiss(!more.hidden);
  }
  function renderDesktop(target){
    const n=targetItem(target),actions=desktopActions(target),key=JSON.stringify([target.kind,target.ids,actions.map(x=>x.command)]);
    desktopContext.hidden=!actions.length;
    if(key!==desktopKey){
      desktopKey=key;desktopContext.replaceChildren();
      actions.forEach(entry=>{
        const b=button('',()=>runDesktop(entry,currentTarget(),b),'desktop-'+entry.command);
        b.type='button';b.className='desktop-command-icon';b.dataset.desktopCommand=entry.command;
        b.append(contextIcon(entry.command));
        b.setAttribute('aria-label',entry.label);
        if(entry.popup){b.setAttribute('aria-haspopup',entry.popup);b.setAttribute('aria-expanded','false');}
        desktopContext.append(b);
      });
      if(actions.length){
        const more=button('',()=>toggleMenu(more,()=>{
          const actionTarget=currentTarget(),availableHere=desktopActions(actionTarget).filter(e=>$('desktop-'+e.command)?.hidden);
          if(availableHere.length)menu(actionTarget,anchorFor(more),more,availableHere,'More selection tools');
        }),'desktop-selection-more');
        more.type='button';more.className='desktop-command-icon';more.append(contextIcon('more'));
        more.setAttribute('aria-label','More selection tools');more.setAttribute('aria-haspopup','menu');more.setAttribute('aria-expanded','false');desktopContext.append(more);
      }
    }
    if(n&&['node','zone'].includes(target.kind)){
      const colors=objectColors(state().model,n);
      for(const [command,color]of [['fill-color',colors.background],['text-color',colors.font]])$('desktop-'+command)?.querySelector('.context-swatch')?.setAttribute('fill',color);
    }
    for(const b of desktopContext.children)available(b,b.dataset.desktopCommand||'',target);
    for(const id of ['btn-insert','btn-review-workspace','btn-review-fit','btn-review-compare','btn-quick-find','btn-quick-trace','btn-quick-theme','btn-quick-present','btn-quick-more','btn-quick-export','btn-command-palette'])$(id).disabled=Boolean(state().busy||state().gesture);
    sizeDesktopActions();
  }
  function runDesktop(entry,target,invoker){
    if(rootMenu()?.invoker===invoker){if(open.type==='edit')beforeAction(true);else dismiss();return;}
    activate(entry.command,target,anchorFor(invoker),invoker);
  }
  function barActions(target) {
    const n=targetItem(target);
    const row = (command, label) => ({command, label});
    switch (target.kind) {
      case 'node': return [row('shape', 'Shape'), row('color', 'Color'), row('connect', 'Connect'), row('fit-label', 'Fit to label')];
      case 'connection': return [row('style', 'Line style'), row('arrows', 'Arrows'), row('waypoint', 'Add waypoint'), row('attachments', 'Attachments')];
      case 'zone': return [...(n?.collapsible!==false?[row('collapse',n?.collapsed?'Expand zone':'Collapse zone')]:[]),row('fit-zone', 'Fit to contents'), row('padding', 'Padding'), row('color', 'Color')];
      case 'multiple': return [row('align', 'Align'), row('distribute', 'Distribute'), ...(hasZones(target) ? [row('fit-zone', 'Fit zones')] : [])];
      case 'waypoint': return [row('remove-waypoint', 'Remove waypoint'), row('connection-actions', 'Connection actions')];
      default: return [];
    }
  }
  function dismiss(restore = true) {
    const old = open;
    for(let panel=open;panel;panel=panel.parentMenu){panel.invoker?.setAttribute('aria-expanded','false');if(panel.element!==rootOverlay)panel.element?.remove();}
    open=null;overlay=rootOverlay;overlay.hidden=true;overlay.replaceChildren();old?.onClose?.();
    if(restore&&old)(old.invoker?.isConnected?old.invoker:viewport).focus({preventScroll:true});
  }
  function inMenus(target){for(let panel=open;panel;panel=panel.parentMenu)if(panel.element?.contains(target)||panel.invoker?.contains(target))return true;return false;}
  function position() {
    if (!open) return;
    if(open.parentMenu){const active=open,panel=overlay;open=active.parentMenu;overlay=open.element;position();open=active;overlay=panel;}
    let {x, y} = open.anchor;
    if(open.parentMenu?.element&&open.invoker?.isConnected){const row=open.invoker.getBoundingClientRect(),parent=open.parentMenu.element.getBoundingClientRect();x=parent.right+4;y=row.top;const width=window.visualViewport?.width||innerWidth;if(x+overlay.offsetWidth>width-8)x=parent.left-overlay.offsetWidth-4;if(narrow.matches){x=parent.left+16;y=row.bottom+4;}}
    if (open.type === 'attachment') {
      const path = state().routes.get(open.target.id), p = open.target.end === 'source' ? path?.[0] : path?.at(-1);
      if (p) {
        const v = state().model.settings.view, b = viewport.getBoundingClientRect(), side = attachmentGroup(open.target)?.side;
        const px = b.left + v.x + p.x * v.scale, py = b.top + v.y + p.y * v.scale;
        x = side === 'west' ? px - overlay.offsetWidth - 14 : side === 'east' ? px + 14 : px - overlay.offsetWidth / 2;
        y = side === 'north' ? py - overlay.offsetHeight - 14 : side === 'south' ? py + 14 : py - 20;
      }
    } else if (!open.parentMenu && open.invoker?.isConnected && open.anchor.element) {
      const b = open.invoker.getBoundingClientRect(); x = b.left; y = b.bottom + 6;
    }
    const visual = window.visualViewport, left = visual?.offsetLeft || 0, top = visual?.offsetTop || 0;
    const width = visual?.width || innerWidth, height = visual?.height || innerHeight;
    overlay.style.maxHeight = `${Math.max(100, height - 16)}px`;
    overlay.style.left = `${Math.max(left + 8, Math.min(x, left + width - overlay.offsetWidth - 8))}px`;
    overlay.style.top = `${Math.max(top + 8, Math.min(y, top + height - overlay.offsetHeight - 8))}px`;
  }
  function show(type, target, anchor, invoker, title) {
    dismiss(false); open = {type, target, anchor, invoker,element:overlay}; overlay.hidden = false;
    overlay.className = `editing-overlay ${type}-popover`; overlay.setAttribute('role', type === 'menu' ? 'menu' : 'dialog');
    overlay.setAttribute('aria-label', title); if (invoker) invoker.setAttribute('aria-expanded', 'true');
    if (type !== 'menu') {const h = document.createElement('h2'); h.textContent = title; overlay.append(h);}
  }
  function anchorFor(invoker) { const b = invoker.getBoundingClientRect(); return {x: b.left, y: b.bottom + 6, element: true}; }
  function menu(target, anchor, invoker, entries = definitions(target), title = 'Actions',parentMenu=null) {
    if (!beforeAction()) return;
    if(parentMenu?.element){overlay=document.createElement('div');overlay.className='editing-overlay menu-popover menu-flyout';overlay.setAttribute('role','menu');overlay.setAttribute('aria-label',title);overlay.id=parentMenu.parentMenu?'editing-flyout-nested':'editing-flyout';document.body.append(overlay);open={type:'menu',target,anchor,invoker,element:overlay};invoker?.setAttribute('aria-expanded','true');}
    else show('menu', target, anchor, invoker, title);
    open.entries=entries;open.title=title;open.parentMenu=parentMenu;menuSearch='';
    for (const entry of entries) {
      const popup=entry.popup||(entry.submenu?'menu':null),hasFlyout=popup==='menu';
      const b = button('', () => {while(open?.parentMenu&&open.element!==host)backMenu(false);activate(entry.command,target,anchor,hasFlyout?b:invoker,entry.value);});
      const host=overlay;
      if(entry.command==='set-shape')b.append(shapePreview(entry.value));
      const label=document.createElement('span');label.className='menu-label';label.textContent=entry.label;b.append(label);b.setAttribute('aria-label',entry.label);
      if(entry.shortcut){const shortcut=document.createElement('span');shortcut.className='menu-shortcut';shortcut.textContent=entry.shortcut;shortcut.setAttribute('aria-hidden','true');b.append(shortcut);}
      if(popup)b.setAttribute('aria-haspopup',popup);
      if(hasFlyout){const chevron=document.createElement('span');chevron.className='menu-chevron';chevron.textContent='›';chevron.setAttribute('aria-hidden','true');b.append(chevron);}
      b.dataset.command = entry.command; b.setAttribute('role', entry.selected ? 'menuitemradio' : 'menuitem');
      if (entry.selected !== undefined) { b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', String(entry.selected)); }
      if (entry.checked !== undefined) {b.setAttribute('role','menuitemcheckbox');b.setAttribute('aria-checked',String(entry.checked));}
      if (entry.command === 'delete') b.classList.add('danger');
      if (entry.separated || ['details', 'delete'].includes(entry.command)) b.classList.add('menu-separated');
      available(b, entry.command, target); overlay.append(b);
      b.addEventListener('pointerenter',()=>{
        if(narrow.matches||open?.invoker===b)return;
        while(open?.parentMenu&&open.element!==host)backMenu(false);
        if(hasFlyout&&!b.disabled)activate(entry.command,target,anchor,b,entry.value);
      });
    }
    position(); overlay.querySelector('button:not(:disabled)')?.focus({preventScroll: true});
  }
  function shapePreview(shape){
    const svg=svgElement('svg',{class:'menu-shape-preview',viewBox:'0 0 32 24','aria-hidden':'true'});
    if(shape==='zone'){
      svg.append(svgElement('rect',{x:2,y:3,width:28,height:18,rx:2,'stroke-dasharray':'3 2'}));svg.append(svgElement('path',{d:'M2 8h28'}));return svg;
    }
    const n={shape:['human','agent'].includes(shape)?'icon':shape,width:28,height:20,iconForm:'none',iconSize:18};
    const g=svgElement('g',{transform:'translate(2,2)'});for(const p of shapeParts(n))g.append(svgElement(p.tag,p.attrs));
    if(n.shape==='icon'){const icon=svgElement('g',{transform:'translate(5,0) scale(.8)',style:'color:currentColor'});icon.innerHTML=iconBody(shape==='agent'?'studio:agent':'studio:human');g.append(icon);}svg.append(g);return svg;
  }
  function parentMenu(command){if(open?.type!=='menu')return null;open.focusCommand=command;return open;}
  function backMenu(focus=true){const parent=open?.parentMenu;if(!parent)return false;open.invoker?.setAttribute('aria-expanded','false');overlay.remove();open=parent;overlay=parent.element;if(focus)overlay.querySelector(`[data-command="${parent.focusCommand}"]`)?.focus({preventScroll:true});return true;}
  function choices(command, values, selected, target, anchor, invoker, title) {
    const parent=parentMenu(command==='arrange'&&title==='Distribute'?'distribute':{ 'set-flow':'flow','set-layout':'layout','set-shape':'shape','set-style':'style','set-arrows':'arrows',arrange:'align'}[command]);
    menu(target, anchor, invoker, values.map(([value, label]) => ({command, value, label, selected: value === selected})), title,parent);
  }
  function activate(command, target, anchor, invoker, value) {
    if (reason(command, target) || !beforeAction()) return;
    const n = targetItem(target);
    if(command==='appearance')return menu(target,anchor,invoker,chromeChoices.map(([value,label])=>({command:'set-appearance',label,value,selected:value===appChrome.mode})),'App appearance',parentMenu('appearance'));
    if(command==='set-appearance'){const focus=rootMenu()?.invoker;appChrome.set(value);dismiss(false);focus?.focus({preventScroll:true});return;}
    if(command==='insert-shapes'){dismiss(false);return insertPalette(null,null,invoker);}
    if(command==='fill-color'||command==='text-color')return edit('color',target,anchor,invoker,command==='fill-color'?'backgroundColor':'fontColor');
    if(command==='object-colors')return edit('color',target,anchor,invoker);
    if(command==='edit-object-text')return edit('label',target,anchor,invoker);
    if(command==='graph-units'){dismiss(false);$('btn-graph-units').click();return;}
    if(command==='review-workspace'){dismiss(false);$('btn-review-workspace').click();return;}
    if (command === 'shape') return choices('set-shape', shapeNames, n.shape, target, anchor, invoker, 'Shape');
    if (command === 'style') return choices('set-style', [['normal', 'Normal'], ['dashed', 'Dashed'], ['thick', 'Thick']], n.style, target, anchor, invoker, 'Line style');
    if (command === 'arrows') return choices('set-arrows', [['forward', 'One arrow'], ['none', 'No arrows'], ['both', 'Two arrows']], n.direction, target, anchor, invoker, 'Arrows');
    if (command === 'insert-step')return splitStep(target,anchor,invoker);
    if (command === 'route-tools') return menu(target,anchor,invoker,[
      ...(target.kind==='waypoint'?[{command:'remove-waypoint',label:'Remove waypoint'}]:[]),
      {command:'insert-step',label:'Insert step…'},{command:'waypoint',label:'Add waypoint'},{command:'attachments',label:'Edit attachments'},{command:'reset-label',label:'Reset label position'},{command:'reset-route',label:'Reset manual waypoints'}
    ],'Connector route',parentMenu('route-tools'));
    if (command === 'match-size' && value===undefined) return menu(target,anchor,invoker,[
      {command:'apply-match-size',label:'Match width and height'}
    ],'Match node size',parentMenu('match-size'));
    if(command==='apply-match-size')command='match-size';
    if (command === 'align') return choices('arrange', alignNames, '', target, anchor, invoker, 'Align');
    if (command === 'distribute') return choices('arrange', [['distribute-x', 'Across'], ['distribute-y', 'Down']], '', target, anchor, invoker, 'Distribute');
    if (['label', 'padding', 'color', 'font'].includes(command)) return edit(command, target, anchor, invoker);
    if (command === 'attachments') return attachments({...target, end: target.end || 'source'}, anchor, invoker);
    if (command === 'connection-actions') return menu({...target, kind: 'connection'}, anchor, invoker);
    if (command === 'flow') return choices('set-flow', ['TD', 'LR', 'BT', 'RL'].map(v => [v, {TD:'Top to bottom', LR:'Left to right', BT:'Bottom to top', RL:'Right to left'}[v]]), state().model.settings.direction, target, anchor, invoker, 'Flow direction');
    if (command === 'layout') return choices('set-layout', [['adaptive', 'Adaptive'], ['hierarchical', 'Hierarchical']], state().model.settings.layout, target, anchor, invoker, 'Layout style');
    if (command === 'theme') return themePicker(target,anchor,invoker);
    if (command === 'export') return menu(target,anchor,invoker,exportEntries(),'Export',parentMenu('export'));
    if (command === 'html-exports') return menu(target,anchor,invoker,htmlExportEntries(),'HTML export',parentMenu('html-exports'));
    if (['preview-pptx','export-html','export-html-review'].includes(command)) invoker=rootMenu()?.invoker||invoker;
    dismiss(false); api.execute(command, {...target,invoker}, value);
    if (command === 'details') {
      api.openProperties(); const panel = document.querySelector('.properties-panel');
      $('btn-mobile-properties').setAttribute('aria-expanded','true');sizeBar();(narrow.matches ? $('btn-close-properties') : panel.querySelector('#property-label,.arrange-buttons button'))?.focus({preventScroll:true});
    } else if (!['connect', 'node', 'zone', 'waypoint', 'open', 'examples', 'source', 'hierarchy', 'find-diagram', 'trace-flow', 'route-audit', 'compare-diagram', 'presentation','preview-pptx','pptx-deck','pick-node-icon'].includes(command)) (invoker?.isConnected ? invoker : viewport).focus({preventScroll: true});
  }
  function splitStep(target,anchor,invoker){
    const edge=targetItem(target);if(!edge||state().review)return;
    const name=id=>identityText(object(state().model,id))||id;
    show('split-step',target,anchor,invoker,'Insert step into connector');
    open.onClose=()=>api.previewSplit(null);
    const source=name(edge.source),targetName=name(edge.target),form=document.createElement('form');form.className='split-step-form';
    const scaffold=document.createElement('p');scaffold.className='small-note';scaffold.textContent=source+'  →  New step  →  '+targetName;
    const field=document.createElement('label');field.textContent='Step name';
    const input=document.createElement('input');input.value='New step';input.name='name';input.maxLength=120;input.required=true;field.append(input);form.append(scaffold,field);
    const options=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent=edge.label||edge.notes||edge.description?'Keep the original label and notes on':'Keep the original connector context on';
    options.append(legend);const side=document.createElement('select');side.name='labelSide';side.setAttribute('aria-label',legend.textContent);
    side.append(new Option('Before the step: '+source,'before'),new Option('After the step: '+targetName,'after'));options.append(side);
    if(edge.label){const original=document.createElement('small');original.className='small-note';original.textContent='Original label: '+edge.label;options.append(original);}
    if(edge.label||edge.notes||edge.description)form.append(options);
    const info=document.createElement('p');info.className='small-note';info.setAttribute('role','status');form.append(info);
    const actions=document.createElement('div');actions.className='popover-actions';
    const accept=document.createElement('button');accept.type='submit';accept.className='primary';accept.textContent='Insert step';
    const cancel=button('Cancel',()=>dismiss());cancel.type='button';actions.append(cancel,accept);form.append(actions);
    overlay.append(form);
    let plan=null;
    function preview(){
      try{
        const label=input.value.trim();if(!label)throw new Error('Name the new step to preview it.');
        plan=api.planSplit(edge.id,target.point,label);api.previewSplit(plan);
        scaffold.textContent=source+'  →  '+label+'  →  '+targetName;
        info.textContent=plan.offset?'Preview uses nearby clear space. Existing objects will not move.':'Preview only. The line style and outer attachment sides are retained.';
      }catch(error){plan=null;api.previewSplit(null);info.textContent=error.message;}
      accept.disabled=!plan;
      position();
    }
    input.addEventListener('input',preview);
    form.addEventListener('submit',event=>{
      event.preventDefault();if(!plan)return;
      const confirmed=plan,keep=side.value;dismiss(false);api.applySplit(confirmed,keep);
    });
    preview();input.focus({preventScroll:true});input.select();
  }
  function themePicker(target,anchor,invoker){
    show('theme',target,anchor,invoker,'Diagram theme');
    const hint=document.createElement('p');hint.className='small-note';hint.textContent='Choose a theme. Custom colors stay unless you choose to replace them.';overlay.append(hint);
    const mode=document.createElement('label');mode.className='theme-replace-option';
    const replace=document.createElement('input');replace.type='checkbox';replace.id='theme-replace-colors';
    mode.append(replace,document.createTextNode('Replace custom colors in this diagram'));overlay.append(mode);
    const cards=document.createElement('div');cards.className='theme-cards';cards.setAttribute('role','group');cards.setAttribute('aria-label','Themes');
    for(const theme of themes){
      const card=button('',()=>{const overwrite=replace.checked;api.execute(overwrite?'replace-theme-colors':'set-theme',target,theme.id);if(overwrite)replace.checked=false;});card.className='theme-card';card.dataset.theme=theme.id;card.setAttribute('aria-label',`${theme.name} · ${theme.description}`);
      const preview=svgElement('svg',{viewBox:'0 0 220 86','aria-hidden':'true','font-family':'system-ui, sans-serif','font-weight':400});
      preview.append(svgElement('rect',{width:220,height:86,fill:'#f8fafc',rx:5}));
      for(let i=0;i<3;i++){
        const x=8+i*70,bg=theme.zones[i%theme.zones.length];
        preview.append(svgElement('rect',{x,y:9,width:64,height:68,rx:3,fill:bg,stroke:theme.zoneBorder,'stroke-dasharray':'2 2'}),svgElement('text',{x:x+32,y:24,fill:theme.zoneText,'font-size':9,'text-anchor':'middle'},['Plan','Build','Check'][i]));
        if(i)preview.append(svgElement('path',{d:`M${x-18},51 H${x+9} m-4,-3 l4,3 -4,3`,stroke:theme.ink,fill:'none','stroke-width':1.5}));
        preview.append(svgElement('rect',{x:x+11,y:36,width:42,height:30,rx:i===1?8:3,fill:theme.node,stroke:theme.ink}),svgElement('text',{x:x+32,y:54,fill:theme.nodeText,'font-size':9,'text-anchor':'middle'},['Idea','Make','Test'][i]));
      }
      const name=document.createElement('strong');name.textContent=theme.name;const description=document.createElement('span');description.textContent=theme.description;card.append(preview,name,description);cards.append(card);
    }
    overlay.append(cards,button('Close',()=>dismiss(),'btn-theme-close'));renderTheme();position();overlay.querySelector(`[data-theme="${diagramTheme(state().model).id}"]`).focus({preventScroll:true});
  }
  function renderTheme(){if(open?.type==='theme')for(const card of overlay.querySelectorAll('[data-theme]')){card.setAttribute('aria-pressed',String(card.dataset.theme===diagramTheme(state().model).id));card.disabled=state().busy||Boolean(state().gesture);}}
  function edit(command, target, anchor, invoker, colorField=null) {
    api.beginDraft(command, target); show('edit', target, anchor, invoker, colorField?(colorField==='backgroundColor'?'Fill colour':'Text colour'):{label:'Edit label', padding:'Padding', color:'Color', font:'Text size'}[command]);
    open.command = command; open.fields = new Map(); open.colorEdits=new Map();
    const n = targetItem(target), values = command === 'padding' ? zonePadding(n) : command === 'color' ? objectColors(state().model, n) : null;
    function input(key, caption, value, type = 'text') {
      const wrap = document.createElement('div'); wrap.className = 'property-field';
      const label = document.createElement('label'), control = document.createElement(type === 'textarea' ? 'textarea' : 'input');
      control.id = `edit-${key}`; if (type !== 'textarea') control.type = type; else control.rows = 3;
      control.value = value; label.htmlFor = control.id; label.textContent = caption; wrap.append(label, control); overlay.append(wrap); open.fields.set(key, control);
      control.addEventListener('input', () => {if(command==='color')open.colorEdits.set(key,'custom');validateDraft();}); return control;
    }
    if (command === 'label') input('label', 'Label', n.label || '', 'textarea');
    if (command === 'font') { const c = input('fontSize', 'Text size (px)', state().model.settings.fontSize || 13, 'number'); c.min = 10; c.max = 48; c.step = 1; }
    if (command === 'padding') {
      overlay.classList.add('padding-popover');
      for (const [side, caption] of [['top', 'Below title'], ['right', 'Right'], ['bottom', 'Bottom'], ['left', 'Left']]) {
        const c = input(`padding-${side}`, `${caption} (diagram units)`, values[side], 'number'); c.min = 0; c.max = MAX_ZONE_PADDING; c.step = 'any';
      }
      const hint = document.createElement('p'); hint.className = 'small-note'; hint.textContent = 'Padding can grow the frame. Use Fit to contents to shrink it.'; overlay.append(hint);
    }
    if (command === 'color') for (const [key, caption, value] of [['backgroundColor', 'Background color', values.background], ['fontColor', 'Text color', values.font]]) {
      if(colorField&&key!==colorField)continue;
      const c = input(key, caption, value); c.maxLength = 7; c.spellcheck = false; c.parentElement.classList.add('color-field');
      const picker = document.createElement('input'); picker.type = 'color'; picker.value = value; picker.setAttribute('aria-label', `${caption} picker`); c.parentElement.append(picker);
      picker.addEventListener('input', () => { c.value = picker.value;open.colorEdits.set(key,'custom'); validateDraft(); });
      c.addEventListener('input', () => { if (/^#[\da-f]{6}$/i.test(c.value.trim())) picker.value = c.value.trim(); });
      const origin=document.createElement('div');origin.className='color-inheritance';const badge=document.createElement('span');badge.className='color-origin';const reset=button('Reset to theme',()=>{open.colorEdits.set(key,null);if(validateDraft())c.focus({preventScroll:true});});reset.dataset.resetColor=key;reset.setAttribute('aria-label',`Reset ${caption.toLowerCase()} to theme`);origin.append(badge,reset);c.parentElement.append(origin);
    }
    const error = document.createElement('p'); error.id = 'edit-error'; error.className = 'edit-error'; error.setAttribute('role', 'alert'); error.hidden = true; overlay.append(error);
    const actions = document.createElement('div'); actions.className = 'popover-actions';
    const apply = button('Apply', () => beforeAction(true), 'btn-edit-apply'); apply.className = 'primary';
    actions.append(button('Cancel', cancelEdit, 'btn-edit-cancel'), apply); overlay.append(actions);
    refreshColorDraft();position(); const first = open.fields.values().next().value; first.focus({preventScroll: true}); if (command === 'label') first.select();
  }
  function refreshColorDraft(){
    if(open?.command!=='color')return;
    const n=targetItem(open.target),colors=objectColors(state().model,n);
    for(const [key,c]of open.fields){
      const custom=n[key]!==undefined,row=c.parentElement;
      row.querySelector('.color-origin').textContent=custom?'Custom':'Theme';row.querySelector('[data-reset-color]').disabled=!custom;
      if(!custom&&open.colorEdits.get(key)!=='custom'){c.value=key==='backgroundColor'?colors.background:colors.font;row.querySelector('[type=color]').value=c.value;}
    }
  }
  function validateDraft() {
    if (open?.type !== 'edit') return true;
    const values = open.command==='color'?Object.fromEntries([...open.colorEdits].map(([key,value])=>[key,value===null?null:open.fields.get(key).value])):Object.fromEntries([...open.fields].map(([key, control]) => [key, control.value]));
    const result = api.previewDraft(values), message = $('edit-error');
    message.hidden = !result.error; message.textContent = result.error || '';
    for (const [key, control] of open.fields) { control.setAttribute('aria-invalid', String(key === result.field)); control.setAttribute('aria-describedby', 'edit-error'); }
    open.invalid = result.field;if(!result.error)refreshColorDraft(); return !result.error;
  }
  function beforeAction(restore = false) {
    if (open?.type !== 'edit') return true;
    if (!validateDraft()) {open.fields.get(open.invalid)?.focus({preventScroll: true}); return false;}
    api.finishDraft(); dismiss(restore); return true;
  }
  function cancelEdit() { if (open?.type === 'edit') api.cancelDraft(); dismiss(); }
  function attachmentGroup(target) {
    const key = attachmentKey(target.id, target.end);
    return [...state().groups.values()].find(g => g.entries.some(e => e.key === key));
  }
  function attachments(target, anchor, invoker) {
    if (!beforeAction()) return;
    show('attachment', target, anchor, invoker, 'Attachment');
    const tabs = document.createElement('div'); tabs.className = 'attachment-tabs'; tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Connection end');
    for (const end of ['source', 'target']) { const b = button(end === 'source' ? 'Source' : 'Target', () => {open.target.end = end; open.endpoint = null; renderAttachment();}); b.dataset.end = end; tabs.append(b); } overlay.append(tabs);
    const summary = document.createElement('p'); summary.className = 'attachment-summary'; overlay.append(summary);
    const wrap = document.createElement('div'); wrap.className = 'property-field'; const caption = document.createElement('label'); caption.htmlFor = 'attachment-side'; caption.textContent = 'Side';
    const select = document.createElement('select'); select.id = 'attachment-side'; for (const [value, label] of sideNames) select.add(new Option(label, value)); wrap.append(caption, select); overlay.append(wrap);
    select.addEventListener('change', () => api.execute('set-side', open.target, select.value));
    const row = document.createElement('div'); row.className = 'attachment-order-buttons';
    for (const delta of [-1, 1]) { const b = button('', () => api.execute('order', open.target, delta), delta === -1 ? 'attachment-earlier' : 'attachment-later'); row.append(b); } overlay.append(row);
    overlay.append(button('Reset side order', () => api.execute('reset-side-order', open.target), 'attachment-reset'));
    const hint = document.createElement('p'); hint.className = 'small-note'; hint.textContent = 'Reset applies to all attachments on this side. Spacing stays automatic.'; overlay.append(hint);
    overlay.append(button('Close', () => dismiss(), 'attachment-close')); renderAttachment(); select.focus({preventScroll: true});
  }
  function renderAttachment() {
    if (open?.type !== 'attachment') return;
    const {target} = open, group = attachmentGroup(target), e = targetItem(target);
    if (!e || !state().selection.has(e.id) || !group || (open.endpoint && open.endpoint !== e[target.end])) {dismiss(); return;}
    open.endpoint = e[target.end];
    const key = attachmentKey(e.id, target.end), index = group.entries.findIndex(entry => entry.key === key), horizontal = ['north', 'south'].includes(group.side);
    overlay.querySelector('h2').textContent = `${target.end === 'source' ? 'Source' : 'Target'} · ${identityText(group.n)||group.n.id}`;
    for (const b of overlay.querySelectorAll('.attachment-tabs button')) b.setAttribute('aria-pressed', String(b.dataset.end === target.end));
    overlay.querySelector('.attachment-summary').textContent = `${sideNames.find(([side]) => side === group.side)?.[1]} side · ${index + 1} of ${group.entries.length} · ${group.manual ? 'Manual order' : 'Automatic order'}`;
    const projected=group.n.id!==e[target.end];$('attachment-side').disabled=projected;
    if(projected)overlay.querySelector('.attachment-summary').textContent='Expand this container to edit its hidden node’s attachment.';
    $('attachment-side').value = e[target.end + 'Side'] || '';
    for (const [id, label, limit, why] of [['attachment-earlier', horizontal ? 'Move left' : 'Move up', index === 0, 'Already first'], ['attachment-later', horizontal ? 'Move right' : 'Move down', index === group.entries.length - 1, 'Already last']]) {
      const b = $(id); b.textContent = label; b.disabled = projected || state().busy || Boolean(state().gesture) || limit; b.title = limit ? why : label;
    }
    $('attachment-reset').disabled = projected || state().busy || Boolean(state().gesture) || !group.manual;
    $('attachment-reset').title = group.manual ? 'Applies to all attachments on this side' : 'This side has automatic order'; position();
  }
  function render() {
    $('btn-theme').textContent=`Theme · ${diagramTheme(state().model).name}`;renderTheme();
    const target = currentTarget(), n = targetItem(target), actions = barActions(target), key = JSON.stringify([target.kind, target.ids, target.index, hasZones(target), n?.collapsible!==false]);
    renderDesktop(target);
    const name = target.kind === 'multiple' ? `${target.ids.length} objects selected` : target.kind === 'canvas' ? 'Select an object to edit it' : target.kind === 'waypoint' ? `Waypoint ${target.index + 1} · ${(n?identityText(n):'Connection')}` : `${{node:'Node', connection:'Connection', zone:'Zone'}[target.kind]} · ${(n?identityText(n)||n.id:'')}`;
    $('selection-name').textContent = name; $('selection-name').title = name; $('selection-name').setAttribute('aria-label', name);
    $('selection-bar').hidden=target.kind==='canvas';
    if (key !== barKey) {
      barKey = key; bar.replaceChildren();
      const compact={'fit-label':'Fit',style:'Line',waypoint:'+ Point',attachments:'Ends','fit-zone':'Fit'};
      for (const {command, label} of actions) {const b = button(compact[command]||label, () => {if(open?.invoker===b){if(open.type==='edit')beforeAction(true);else dismiss();return;}activate(command, currentTarget(), anchorFor(b), b);}, `selection-${command}`);b.setAttribute('aria-label',label);b.title=label; b.dataset.command = command; const popup = ['color','attachments','padding'].includes(command) ? 'dialog' : ['shape','style','arrows','align','distribute','connection-actions'].includes(command) ? 'menu' : null; if(popup){b.setAttribute('aria-haspopup',popup);b.setAttribute('aria-expanded','false');} bar.append(b);}
    }
    for (const b of bar.children) available(b, b.dataset.command, target);
    $('btn-selection-more').disabled = state().busy || Boolean(state().gesture);
    $('btn-tool-menu').textContent = `${toolNames.find(([key]) => key === state().tool)?.[1] || 'Place waypoint'} ▾`;
    for (const id of ['btn-tool-menu', 'btn-project-menu','btn-edit-menu','btn-view-menu', 'btn-diagram-menu','btn-mobile-selection','btn-mobile-properties']) $(id).disabled = state().busy || Boolean(state().gesture);
    const panel=document.querySelector('.properties-panel'),visible=!panel.hidden&&(!narrow.matches||panel.classList.contains('is-open'));
    $('btn-mobile-properties').setAttribute('aria-expanded',String(visible));
    document.body.classList.toggle('inspector-hidden',!narrow.matches&&panel.hidden);
    if (open?.type === 'attachment') renderAttachment();
    if (open?.type === 'menu') for (const b of overlay.querySelectorAll('[data-command]')) available(b, b.dataset.command, open.target);
    sizeBar();
  }
  function sizeBar() {
    for (const b of bar.children) b.hidden = false;
    const room = $('selection-bar').clientWidth - $('btn-selection-more').offsetWidth - 4;
    if(room<=0)return;
    let used = 0;
    for (const b of bar.children) {used+=b.offsetWidth+4;b.hidden=used>room;}
  }
  function contextTarget(event) {
    const el = event.target, part = el.closest('[data-reconnect],[data-waypoint],.edge-label'), hit = el.closest('[data-object-id]');
    const id = part?.dataset.reconnect || part?.dataset.waypoint || hit?.dataset.objectId;
    const point = api.diagramPoint(event);
    if (!id || !object(state().model, id)) return {kind: 'canvas', ids: [], point};
    if (!state().selection.has(id)) api.select(id);
    let target = currentTarget();
    if (target.ids.length === 1 && part) {
      if (part.dataset.reconnect) {api.select(id);target = {...currentTarget(), kind: 'attachment', end: part.dataset.end};}
      else if (part.dataset.waypoint) { api.activateWaypoint(id, Number(part.dataset.waypointIndex)); target = currentTarget(); }
      else {api.activateLabel(id);target = {...currentTarget(), kind: 'label'};}
    }
    return {...target, point};
  }
  function context(event) {
    if (state().review||state().busy || !beforeAction()) return;
    api.cancelGesture(); const target = contextTarget(event), anchor = {x: event.clientX, y: event.clientY};
    if (target.kind === 'attachment') attachments(target, anchor, null); else menu(target, anchor, null);
  }
  $('btn-selection-more').addEventListener('click', event => toggleMenu(event.currentTarget,()=>menu(currentTarget(), anchorFor(event.currentTarget), event.currentTarget)));
  $('btn-mobile-selection').addEventListener('click', event => toggleMenu(event.currentTarget,()=>menu(currentTarget(),anchorFor(event.currentTarget),event.currentTarget)));
  $('btn-mobile-properties').addEventListener('click',event=>{if(!beforeAction())return;api.execute('toggle-properties',currentTarget());const panel=document.querySelector('.properties-panel');if(!panel.hidden&&(!narrow.matches||panel.classList.contains('is-open')))(narrow.matches?$('btn-close-properties'):panel.querySelector('#property-label')||panel)?.focus({preventScroll:true});});
  $('btn-tool-menu').addEventListener('click', event => toggleMenu(event.currentTarget,()=>menu({kind:'global', ids:[]}, anchorFor(event.currentTarget), event.currentTarget, toolNames.map(([value, label]) => ({command:'tool', value, label, selected: value === state().tool})), 'Tools')));
  const themeEntry=()=>({command:'theme',label:`Diagram theme · ${diagramTheme(state().model).name}`});
  const layoutEntries=()=>[{command:'flow',label:'Flow direction',submenu:true},{command:'layout',label:'Layout style',submenu:true},{command:'auto-layout',label:'Auto layout'}];
  const globals={
    'btn-project-menu':()=>[
      {command:'new',label:'New diagram'},{command:'open',label:'Open…'},{command:'open-github',label:'Open from GitHub…'},{command:'recent',label:'Recent files…'},{command:'examples',label:'Examples…'},
      {command:'save',label:'Save project',shortcut:modifier+'S',separated:true},{command:'save-as',label:'Save as…'},{command:'download-copy',label:'Download a copy'},{command:'autosave',label:'Autosave',checked:state().files.autosave},
      ...(state().files.hasRecovery?[{command:'recovery',label:'Browser recovery…'}]:[]),{command:'export',label:'Export',submenu:true,separated:true},{command:'drawing-skill',label:'Copy Drawing Skill…'}
    ],
    'btn-edit-menu':()=>[
      {command:'undo',label:'Undo',shortcut:modifier+'Z'},{command:'redo',label:'Redo',shortcut:modifier+'Shift+Z'},{command:'copy',label:'Copy',shortcut:modifier+'C',separated:true},{command:'paste',label:'Paste',shortcut:modifier+'V'},
      {command:'delete',label:'Delete'},{command:'find-diagram',label:'Find in diagram…',shortcut:'Ctrl/⌘+Shift+F',separated:true}
    ],
    'btn-view-menu':()=>[
      {command:'fit-diagram',label:'Fit diagram'},{command:'graph-paper',label:'Graph Paper view',checked:state().graphPaper},
      ...(state().graphPaper?[{command:'graph-units',label:'Graph Paper units…'}]:[]),
      {command:'hierarchy',label:'Hierarchy',checked:!$('source-panel').hidden&&!$('hierarchy-content').hidden,separated:true},{command:'source',label:'Mermaid source',checked:!$('source-panel').hidden&&!$('source-content').hidden},
      {command:'toggle-properties',label:'Properties',checked:!document.querySelector('.properties-panel').hidden&&(!narrow.matches||document.querySelector('.properties-panel').classList.contains('is-open'))},
      ...(!narrow.matches?[{command:'review-workspace',label:'Review workspace',separated:true}]:[]),
      {command:'presentation',label:'Presentation Mode',separated:narrow.matches},{command:'trace-flow',label:'Trace a flow…'},{command:'route-audit',label:'Check route readability'},{command:'compare-diagram',label:'What changed? Compare…'},
      {command:'appearance',label:'App appearance',submenu:true,separated:true}
    ],
    'btn-insert-menu':()=>[{command:'insert-shapes',label:'Shapes and icons…'},{command:'tool',value:'node',label:'Rectangle',shortcut:'N'},{command:'tool',value:'connect',label:'Connector',shortcut:'C'},{command:'tool',value:'zone',label:'Container',shortcut:'Z'}],
    'btn-format-menu':()=>[{command:'edit-object-text',label:'Edit label…',popup:'dialog'},{command:'object-colors',label:'Fill and text colour…',popup:'dialog'}, {command:'font',label:'Diagram text size…',separated:true,popup:'dialog'},themeEntry()],
    'btn-diagram-menu':()=>narrow.matches?[themeEntry(),...layoutEntries(),{command:'font',label:'Text size'}]:[
      {command:'align',label:'Align',submenu:true},{command:'distribute',label:'Distribute',submenu:true},{command:'match-size',label:'Match size',submenu:true},...layoutEntries().map((e,i)=>i===0?{...e,separated:true}:e)
    ]
  };
  const exportEntries=()=>[
    {command:'preview-pptx',label:'PowerPoint…'},
    {command:'html-exports',label:'HTML',submenu:true},
    {command:'export-pdf',label:'PDF (one page)'},
    {command:'export-svg',label:'SVG image',separated:true},
    {command:'export-png',label:'PNG image'},
    {command:'export-jpeg',label:'JPEG image (high quality)'},
    {command:'export-drawio',label:'Editable draw.io',separated:true},
    {command:'export-mermaid',label:'Mermaid source'},
    {command:'export-mermaid-portable',label:'Portable Mermaid'}
  ];
  const htmlExportEntries=()=>[
    {command:'export-html',label:'View-only page'},
    {command:'export-html-review',label:'Page with links and details'}
  ];
  // Search and menus use the same actions; only discovery wording and Review
  // availability live here. Review keeps its explicit non-editing allowlist.
  const reviewSearch=new Set(['find-diagram','compare-diagram','trace-flow','graph-paper','route-audit',
    'fit-diagram','presentation','export','appearance','graph-units',...exportEntries().map(e=>e.command),...htmlExportEntries().map(e=>e.command)]);
  const commandAliases={
    open:'local file load import browse json zip mmd', 'open-github':'import git repo URL',
    'save-as':'save project as rename file', 'download-copy':'backup project json',
    examples:'gallery templates AWS Kanban', 'drawing-skill':'agent prompt portable example',
    'find-diagram':'search locate object node connection', 'compare-diagram':'diff baseline changes revision git',
    'trace-flow':'path dependency follow route upstream downstream', 'graph-paper':'blueprint x-ray inspect geometry wireframe',
    'graph-units':'scale metres meters measurements ruler floor plan', 'route-audit':'connector warnings border inspect zone issues',
    'fit-diagram':'zoom frame all', presentation:'full screen slideshow present',
    'preview-pptx':'native pptx preview slide deck multiple tabs legibility selection traced flow editable shapes exact picture speaker notes node details',
    'export-drawio':'diagrams.net drawio editable shapes connectors', 'export-pdf':'print A4 document share',
    'html-exports':'offline web page snapshot view-only rich review full context project json links notes metadata stakeholder share',
    'export-html':'html offline snapshot static', 'export-html-review':'rich html metadata notes links offline',
    'export-svg':'vector image', 'export-png':'raster image', 'export-jpeg':'jpg jpeg raster image',
    'export-mermaid':'mmd code text', 'export-mermaid-portable':'mmd code interoperable',
    source:'mmd code text', theme:'colors colours styling design', appearance:'dark light follow system chrome',
    'auto-layout':'rearrange organise diagram', 'format-painter':'copy appearance brush colours styling',
    'fit-label':'node resize text', 'pick-node-icon':'change node icon picture glyph',
    'fill-color':'fill background color colour paint', 'text-color':'text font color colour foreground',
    'object-colors':'fill text color colour background foreground', font:'font size typography',
    'fit-zone':'container size resize bounds', align:'line up arrange objects', distribute:'space evenly arrange objects',
    'match-size':'node width height same equal', 'insert-step':'split add between nodes connection',
    'route-tools':'connector waypoints connection path attachments', style:'stroke connector line style dashed',
    arrows:'connector direction arrowheads', shape:'change shape rectangle diamond',
  };
  function searchableCommands(target) {
    const result=new Map(),add=(group,entry,extra={})=>{
      const {command,value}=entry,key=command+':'+(value??'');
      result.set(key,{...entry,...extra,group,keywords:commandAliases[command]||'',safe:reviewSearch.has(command)});
    };
    for(const [id,group] of [['btn-project-menu','File'],['btn-edit-menu','Edit'],['btn-view-menu','View'],['btn-insert-menu','Insert'],['btn-format-menu','Format'],['btn-diagram-menu','Arrange']])
      for(const entry of globals[id]())add(group,entry);
    if(!state().graphPaper)add('View',{command:'graph-units',label:'Graph Paper units…'});
    for(const entry of [...exportEntries(),...htmlExportEntries()]){
      const label={'html-exports':'Export HTML…','export-html':'Export HTML: View-only page','export-html-review':'Export HTML: Page with links and details',
        'preview-pptx':'Export PowerPoint…','export-mermaid':'Export Mermaid source'}[entry.command]||'Export '+entry.label;
      add('Export',entry,{label});
    }
    for(const entry of desktopActions(target))if(!result.has(entry.command+':')){
      const label={style:'Line style',arrows:'Arrows', 'route-tools':'Edit connector route','fit-zone':target.kind==='zone'?'Fit zone to contents':'Fit zones'}[entry.command]||entry.label;
      add('Selection',entry,{label,kinds:[target.kind]});
    }
    if(target.kind==='node')add('Selection',{command:'format-painter',label:'Format Painter'},{kinds:['node']});
    if(['connection','waypoint','label'].includes(target.kind))
      add('Selection',{command:'insert-step',label:'Insert step into connector'},{kinds:[target.kind]});
    if(target.kind==='label')add('Selection',{command:'route-tools',label:'Edit connector route'},{kinds:['label']});
    const entries=[...result.values()];
    return [...entries.filter(e=>e.kinds),...entries.filter(e=>!e.kinds)];
  }
  function rootMenu(){let panel=open;while(panel?.parentMenu)panel=panel.parentMenu;return panel;}
  function toggleMenu(invoker,show){if(rootMenu()?.invoker===invoker&&open.type==='menu'){dismiss();return;}show();}
  function globalMenu(invoker){invoker.focus({preventScroll:true});const name=invoker.id==='btn-diagram-menu'?(narrow.matches?'Diagram':'Arrange'):invoker.textContent;menu(currentTarget(),anchorFor(invoker),invoker,globals[invoker.id](),name);}
  for(const id of Object.keys(globals)){
    const invoker=$(id);invoker.addEventListener('click',()=>toggleMenu(invoker,()=>globalMenu(invoker)));
    invoker.tabIndex=id==='btn-project-menu'?0:-1;invoker.addEventListener('focus',()=>{for(const other of Object.keys(globals))$(other).tabIndex=other===id?0:-1;});
    invoker.addEventListener('pointerenter',()=>{if(!narrow.matches&&open?.type==='menu'&&rootMenu()?.invoker?.closest('.app-menus')&&rootMenu().invoker!==invoker)globalMenu(invoker);});
    invoker.addEventListener('keydown',event=>{
      if(['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();event.stopPropagation();const buttons=[...document.querySelectorAll('.app-menus>button')].filter(b=>b.getClientRects().length),i=buttons.indexOf(invoker);buttons[(i+(event.key==='ArrowRight'?1:buttons.length-1))%buttons.length].focus();}
      if(event.key==='ArrowDown'){event.preventDefault();event.stopPropagation();globalMenu(invoker);}
    });
  }
  insertButton.addEventListener('click',insertPalette);
  commandsButton.addEventListener('click',commandPalette);
  for(const [id,command] of [['btn-quick-find','find-diagram'],['btn-review-fit','fit-diagram'],['btn-review-compare','compare-diagram'],['btn-quick-trace','trace-flow'],['btn-quick-theme','theme'],['btn-quick-present','presentation'],['btn-quick-export','export']]){
    const invoker=$(id);invoker.addEventListener('click',()=>runDesktop({command},{kind:'global',ids:[]},invoker));
  }
  $('btn-quick-more').addEventListener('click',event=>{
    const invoker=event.currentTarget;
    toggleMenu(invoker,()=>menu({kind:'global',ids:[]},anchorFor(invoker),invoker,[
      {command:'find-diagram',label:'Find in diagram'},{command:'trace-flow',label:'Trace a flow'},{command:'route-audit',label:'Check route readability'},{command:'compare-diagram',label:'What changed? Compare…'},{command:'theme',label:'Theme…'},{command:'presentation',label:'Presentation Mode'},
      {command:'fit-diagram',label:'Fit diagram',separated:true},{command:'flow',label:'Flow direction',submenu:true},
      {command:'auto-layout',label:'Auto layout'},{command:'source',label:'Mermaid source'}
    ],'More diagram tools'));
  });
  $('btn-theme').addEventListener('click',event=>activate('theme',{kind:'global',ids:[]},anchorFor(event.currentTarget),event.currentTarget));
  function closeProperties(){if(!beforeAction())return;api.closeProperties();$(narrow.matches?'btn-mobile-properties':'btn-toggle-right').focus({preventScroll:true});}
  $('btn-close-properties').addEventListener('click',closeProperties);
  viewport.addEventListener('contextmenu', event => { if (state().review||event.target.closest('.zoom-toolbar,.trace-panel,.route-audit-panel')) return; event.preventDefault(); context(event); });
  document.addEventListener('pointerdown', event => {
    blockedClick = false;
    if (!open || inMenus(event.target)) return;
    if (!beforeAction()) {blockedClick = true; event.preventDefault(); event.stopImmediatePropagation(); return;}
    dismiss(false);
  }, true);
  document.addEventListener('click', event => {if(blockedClick){blockedClick=false;event.preventDefault();event.stopImmediatePropagation();}},true);
  document.addEventListener('keydown', event => {
    if ($('present-dialog').open) return;
    if(!narrow.matches&&(event.metaKey||event.ctrlKey)&&!event.altKey&&!event.shiftKey&&event.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')&&!commandsButton.disabled){
      event.preventDefault();event.stopImmediatePropagation();commandPalette();return;
    }
    if(!open&&narrow.matches&&event.key==='Escape'&&document.querySelector('.properties-panel').classList.contains('is-open')){event.preventDefault();event.stopImmediatePropagation();closeProperties();return;}
    if (open) {
      if (event.key === 'Escape') {event.preventDefault(); event.stopImmediatePropagation(); if (open.type === 'edit') cancelEdit(); else if(open.type!=='menu'||!backMenu())dismiss(); return;}
      if (overlay.contains(event.target)) {
        if(open.discoveryKey?.(event)){event.stopImmediatePropagation();return;}
        // Menu navigation must never reach the canvas's nudge/tool shortcuts.
        event.stopPropagation();
        if(open.type==='menu'&&event.key==='ArrowLeft'&&open.parentMenu){event.preventDefault();backMenu();return;}
        if(open.type==='menu'&&event.key==='ArrowRight'&&event.target.getAttribute('aria-haspopup')==='menu'){event.preventDefault();event.target.click();return;}
        if(open.type==='menu'&&['ArrowLeft','ArrowRight'].includes(event.key)&&rootMenu()?.invoker?.closest('.app-menus')){event.preventDefault();const buttons=[...document.querySelectorAll('.app-menus>button')],i=buttons.indexOf(rootMenu().invoker);globalMenu(buttons[(i+(event.key==='ArrowRight'?1:buttons.length-1))%buttons.length]);return;}
        if (open.type === 'menu' && ['ArrowDown','ArrowUp','Home','End'].includes(event.key)) {
          event.preventDefault(); const buttons = [...overlay.querySelectorAll('button:not(:disabled)')], index = buttons.indexOf(document.activeElement);
          buttons[event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : buttons.length - 1)) % buttons.length]?.focus();
        }
        if (event.key === 'Tab') {
          if(open.type==='menu'){
            event.preventDefault();const from=rootMenu()?.invoker||viewport,fields=[...document.querySelectorAll('button,input,select,textarea,[tabindex="0"]')].filter(el=>!el.disabled&&el.tabIndex>=0&&!inMenus(el)&&el.getClientRects().length),i=fields.indexOf(from),next=fields[(i+(event.shiftKey?fields.length-1:1))%fields.length];dismiss(false);(next||viewport).focus({preventScroll:true});return;
          }
          const fields = [...overlay.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea,select:not(:disabled)')], index = fields.indexOf(document.activeElement);
          if ((event.shiftKey && index === 0) || (!event.shiftKey && index === fields.length - 1)) {event.preventDefault(); fields[event.shiftKey ? fields.length - 1 : 0]?.focus();}
        }
        if(open.type==='menu'&&event.key.length===1&&!event.metaKey&&!event.ctrlKey&&!event.altKey){
          const now=performance.now();menuSearch=now-menuSearchTime<650?menuSearch+event.key.toLowerCase():event.key.toLowerCase();menuSearchTime=now;
          const buttons=[...overlay.querySelectorAll('button:not(:disabled)')],start=buttons.indexOf(document.activeElement),ordered=[...buttons.slice(start+1),...buttons.slice(0,start+1)];
          const match=ordered.find(b=>(b.getAttribute('aria-label')||b.textContent).toLowerCase().startsWith(menuSearch));if(match){event.preventDefault();match.focus();}
        }
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
          event.preventDefault();event.stopImmediatePropagation();
          if(beforeAction()){dismiss(false);api.execute('save',currentTarget());}
          return;
        }
        event.stopPropagation(); return;
      }
    }
    if (!state().review && event.target.closest('#viewport') && ((event.shiftKey && event.key === 'F10') || event.key === 'ContextMenu')) {
      event.preventDefault(); event.stopImmediatePropagation(); const target = currentTarget();
      if (target.kind === 'canvas') target.point = api.diagramPoint({clientX: viewport.getBoundingClientRect().left + viewport.clientWidth / 2, clientY: viewport.getBoundingClientRect().top + viewport.clientHeight / 2});
      menu(target, {x: viewport.getBoundingClientRect().left + 20, y: viewport.getBoundingClientRect().top + 40}, null); return;
    }
    const pin = event.target.closest('[data-reconnect]');
    if (pin && ['Enter', ' '].includes(event.key)) {event.preventDefault(); event.stopImmediatePropagation(); attachments({kind:'connection', id:pin.dataset.reconnect, ids:[pin.dataset.reconnect], end:pin.dataset.end}, {x:0,y:0}, null);}
  }, true);
  // Delay touch selection until release or a drag. This prevents placement tools
  // from creating an object before a long-press can open its menu.
  function clearTouch() {if (touch) clearTimeout(touch.timer); touch = null;}
  viewport.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || event.target.closest('.zoom-toolbar') || state().busy) return;
    if (!event.isPrimary) {clearTouch(); heldTouch = event.pointerId; api.cancelGesture(); event.stopImmediatePropagation(); return;}
    ghostClick = null; heldTouch = null;
    event.stopImmediatePropagation(); viewport.setPointerCapture(event.pointerId);
    touch = {event, x:event.clientX, y:event.clientY, threshold:event.target.closest('[data-reconnect]')?4:3, timer:setTimeout(() => {const original = touch?.event; if (!original) return; clearTouch(); heldTouch = original.pointerId; ghostClick = {x:original.clientX,y:original.clientY,time:performance.now()}; context(original);}, 500)};
  }, true);
  viewport.addEventListener('pointermove', event => {
    if (heldTouch !== null && event.pointerType === 'touch') {event.stopImmediatePropagation(); return;}
    if (!touch || touch.event.pointerId !== event.pointerId) return;
    if (Math.hypot(event.clientX - touch.x, event.clientY - touch.y) >= touch.threshold) {const original = touch.event; clearTouch(); api.beginPointer(original);}
    else event.stopImmediatePropagation();
  }, true);
  viewport.addEventListener('pointerup', event => {
    if (heldTouch !== null && event.pointerType === 'touch') {event.stopImmediatePropagation(); heldTouch = null; if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId); return;}
    if (touch?.event.pointerId === event.pointerId) {const original = touch.event; clearTouch(); api.beginPointer(original);}
  }, true);
  viewport.addEventListener('pointercancel', () => {clearTouch(); heldTouch = null;}, true);
  viewport.addEventListener('lostpointercapture', clearTouch, true);
  viewport.addEventListener('click', event => {if (ghostClick && performance.now() - ghostClick.time < 800 && Math.hypot(event.clientX - ghostClick.x, event.clientY - ghostClick.y) < 12) {event.preventDefault(); event.stopImmediatePropagation();} ghostClick = null;}, true);
  window.addEventListener('blur', () => {clearTouch(); heldTouch = null;});
  new ResizeObserver(() => {sizeBar(); position();}).observe($('selection-bar'));
  new ResizeObserver(sizeDesktopActions).observe(desktopToolbar);
  window.addEventListener('resize', position); window.visualViewport?.addEventListener('resize', position);
  narrow.addEventListener('change', () => {
    const panel=document.querySelector('.properties-panel');panel.classList.remove('is-open');
    if(narrow.matches){desktopSourceVisible=!$('source-panel').hidden;desktopInspectorVisible=!panel.hidden;panel.hidden=false;$('source-panel').hidden=true;}
    else{panel.hidden=!desktopInspectorVisible;$('source-panel').hidden=!desktopSourceVisible;}
    api.onPanelChange();render();position();sizeBar();
  });
  if(narrow.matches){$('source-panel').hidden=true;api.onPanelChange();}
  return {render, beforeAction, position,dismiss,rememberPreset,openConnectedInsert(connection){return insertPalette(null,connection);}, viewChanged() {if (open?.type === 'menu') dismiss(false); else position();}, openAttachment(id, end) {api.select(id);attachments({kind:'connection', id, ids:[id], end}, {x:0,y:0}, null);}, editLabel(id) {edit('label', {kind:'node', id, ids:[id]}, {x:innerWidth / 2 - 140, y:innerHeight / 2 - 100}, null);}};
}
