import {createGraphRulers,validGraphUnits} from './graph-units.mjs?v=1';
import {nodeContext,mountNodeContext,installNodeContextStyle} from './node-context.mjs?v=node-context-1';
import {MAX_NODE_LINK_LENGTH,validateNodeLink} from './node-links.mjs';
import {auditRoutes} from './route-audit.mjs?v=architecture-1';
import {createRouteAuditPanel} from './route-audit-ui.mjs?v=architecture-1';
import {createPptxPreview} from './pptx-preview.mjs?v=pptx-spacing-1';
import {createPptxDeck} from './pptx-deck-ui.mjs?v=grouped-export-1';
import {createCompareDialog} from './compare-ui.mjs?v=label-icons-1';
import {planConnectorSplit,applyConnectorSplit} from './connector-split.mjs?v=imagined-1';
import {createPresentationView} from './presentation-view.mjs?v=node-context-1';
import {copyAppearance} from './format-painter.mjs?v=editor-five-1';
import {createFindDialog,renderNodeAttributes} from './find-ui.mjs?v=desktop-workflow-1';
import {findRevealModel} from './diagram-find.mjs?v=editor-five-1';
import {registerWebMCP} from './webmcp.mjs?v=markdown-guard-1';
import {createExampleGallery} from './examples-ui.mjs?v=desktop-workflow-1';
import {shapeNames,chooseShape} from './node-shapes.mjs?v=editor-five-1';
import {ensureIconPacks,modelIconReferences as shapeIconReferences,needsIconPack,iconLabel} from './icons.mjs?v=editor-five-1';
import {createIconPicker,iconPreview} from './icon-picker.mjs?v=desktop-workflow-1';
import {presentationModel} from './presentation.mjs?v=authored-fold-1';
import {supportsLabelIcon, isCollapsible, setContainerCollapsible, emptyModel, copy, items, object, identityText, shapes, textWidth, resizeNode, moveSelection, movableIds, expandZones, reparent, deleteSelection, nextId, arrange, toMermaid, validateModel, History, depth,ensureNodeSpacing,ensureLabelFit,dropSelection,dropParents,diagramFontSize,objectColors,containerTitleBox,containers,isContainer,containingParent,setNodeContainer,descendants,zonePadding,MAX_ZONE_PADDING,fitZonesToContents } from './core.mjs?v=graph-units-1';
import {resizeObject,resizeNodeTo,alignmentGuides,matchNodeSizes} from './editing.mjs?v=manual-placement-1';
import { initializeMermaid, importMermaid, layoutModel, mergeSource } from './mermaid-adapter.mjs?v=label-icons-1';
import { AvoidLib } from './vendor/libavoid/dist/index.js';
import { DiagramRouter, sidePoint, releaseEditedAuthoredPaths } from './routing.mjs?v=authored-fold-1';
import { createScene, svgElement, exportSvg } from './scene.mjs?v=zone-caption-fit-1';
import {waypointConflicts,waypointInsertionIndex,translateWaypoints,MAX_WAYPOINTS} from './waypoints.mjs?v=editor-five-1';
import {layoutEdgeLabels,manualLabelPosition} from './labels.mjs?v=zone-caption-fit-1';
import {attachmentKey,reorderAttachment,resetAttachmentOrder,pruneAttachmentOrders} from './attachments.mjs?v=editor-five-1';
import {createEditingControls} from './controls.mjs?v=desktop-command-sync-1';
import {themes,diagramTheme} from './themes.mjs?v=editor-five-1';
import {createProjectFiles} from './file-ui.mjs?v=markdown-guard-1';
import {createDrawingSkillUI} from './drawing-skill-ui.mjs?v=markdown-guard-1';
import {newSessionId} from './files.mjs?v=editor-five-1';
import {copyFragment,readFragment,pasteFragment,fragmentBounds} from './clipboard.mjs?v=imagined-1';
import {createTracePanel} from './trace-ui.mjs?v=architecture-review-1';
const $=id=>document.getElementById(id);
$('export-format').add(new Option('HTML (view-only)','html'));
$('export-format').add(new Option('HTML (with links and full context)','html-review'));
const canvas=$('canvas'),world=$('world'),viewport=$('viewport'),editor=$('editor'),properties=$('properties');
const presentDialog=$('present-dialog'),panelMedia=matchMedia('(max-width:850px)');
const presentView=createPresentationView({dialog:presentDialog,canvas:$('present-canvas'),world:$('present-world'),context:id=>nodeContext(model.nodes.find(n=>n.id===id))});
const leftPanel=$('source-panel'),rightPanel=$('properties-panel');
let leftMode='hierarchy',reviewWorkspace=null,graphPaper=false;
const reviewCommands=new Set(['graph-paper','compare-diagram','route-audit','fit-diagram','find-diagram','trace-flow','presentation','copy','preview-pptx','pptx-deck','export-svg','export-png','export-jpeg','export-pdf','export-html','export-html-review','export-drawio','export-pptx','export-pptx-editable','export-mermaid','export-mermaid-portable']);
let model=emptyModel(),selection=new Set(),tool='select',gesture=null,busy=true,sourceDirty=false,spaceHeld=false,router=null,routes=new Map(),frame=null,dirty=false;
installNodeContextStyle(document);
const contextPreview=mountNodeContext(canvas,document.body,id=>nodeContext(model.nodes.find(n=>n.id===id)),'context-card',viewport);
let pendingPropertyEdit=null,pendingFontSize=null;
let editingControls=null,controlEdit=null,propertyHost=properties;
let files=null,documentId=newSessionId(),lastPaste='',pasteCount=0;
const iconPicker=createIconPicker();
let iconLoadTask=null;
const modelIconReferences=m=>[...shapeIconReferences(m),...m.nodes.filter(n=>supportsLabelIcon(n)&&n.labelIcon).map(n=>n.labelIcon)];
let propertiesNeedRefresh=false;
let diagramRevision=0,revisionSnapshot='',webmcpRegistration=null;
function currentRevision(){const state=copy(model);delete state.settings.view;const key=documentId+JSON.stringify(state);if(key!==revisionSnapshot){revisionSnapshot=key;diagramRevision++;}return diagramRevision;}
let drawnView='';
let connectSource=null,hoverId=null,dropTarget=null,connectedPreview=null;
let paletteStart=null,blockedPaletteClick=null,insertionPreset=null;
let activeWaypoint=null,waypointEdge=null;
let activeLabel=null;
let collapsedZones=new Set();
let inspectedId=null;
let findPreviewRouter=null;
function clearFindPreview(){
  $('find-scene-preview')?.remove();world.style.removeProperty('visibility');
  findPreviewRouter?.dispose();findPreviewRouter=null;
}
function previewFindResult(id,dialog){
  clearFindPreview();
  const revealed=findRevealModel(model,id),item=object(presentationModel(revealed),id);
  if(!item||!router)return false;
  findPreviewRouter=new DiagramRouter(AvoidLib.getInstance());
  const previewRoutes=findPreviewRouter.route(revealed);
  const scene=createScene(revealed,previewRoutes,new Set([id]),{controls:false});scene.id='find-preview-scene';
  const frame=svgElement('g',{id:'find-scene-preview','aria-hidden':'true'});frame.append(scene);
  const bounds=model.edges.includes(object(model,id))?previewRoutes.get(id):[{x:item.x,y:item.y},{x:item.x+item.width,y:item.y+item.height}];
  if(!bounds?.length){clearFindPreview();throw new Error('The result has no visible bounds.');}
  const x1=Math.min(...bounds.map(p=>p.x)),x2=Math.max(...bounds.map(p=>p.x)),y1=Math.min(...bounds.map(p=>p.y)),y2=Math.max(...bounds.map(p=>p.y));
  const viewRect=viewport.getBoundingClientRect(),panelRect=dialog.getBoundingClientRect();
  const narrow=matchMedia('(max-width: 700px)').matches;
  const usableLeft=narrow?0:Math.max(0,Math.min(viewRect.width*.45,panelRect.right-viewRect.left));
  const usableTop=narrow?Math.max(0,Math.min(viewRect.height*.68,panelRect.bottom-viewRect.top)):0;
  const width=Math.max(50,viewRect.width-usableLeft),height=Math.max(50,viewRect.height-usableTop);
  const scale=Math.max(.02,Math.min(1.35,Math.max(.8,model.settings.view.scale),(width-24)/Math.max(1,x2-x1),(height-24)/Math.max(1,y2-y1)));
  frame.setAttribute('transform',`translate(${usableLeft+width/2-(x1+x2)/2*scale},${usableTop+height/2-(y1+y2)/2*scale}) scale(${scale})`);
  world.style.visibility='hidden';canvas.append(frame);
  return revealed!==model;
}
const compareDialog=createCompareDialog({dialog:$('compare-dialog'),getCurrent:()=>copy(model),getOpenTabs:()=>files.comparisonTabs()});
const findDialog=createFindDialog({getModel:()=>model,preview:previewFindResult,clearPreview:clearFindPreview,selectInEditor:selectAndReveal,isReview:()=>Boolean(reviewWorkspace)});
function openFind(invoker){
  if(busy||gesture||files?.dialogOpen()||iconPicker.isOpen()||(editingControls&&!editingControls.beforeAction()))return;
  flushPropertyEdit();findDialog.open(invoker);
}

let panelsSuspended=false,hierarchyNeedsRefresh=false;
let history=new History();
let painter=null;
function painterSource(){const id=selection.size===1?[...selection][0]:null;return model.nodes.find(node=>node.id===id);}
function cancelPainter(){painter=null;}
function armPainter(continuous){
  const source=painter?.documentId===documentId?model.nodes.find(n=>n.id===painter.sourceId):painterSource();
  if(busy||gesture||!source||(editingControls&&!editingControls.beforeAction()))return;
  if(!continuous&&painter?.continuous){
    cancelPainter();safeDraw({reroute:false});status('Format Painter off.');return;
  }
  setTool('select');
  if(tool!=='select')return;
  painter={sourceId:source.id,documentId,continuous};
  updateControls();
  status(continuous?'Format Painter locked. Choose target nodes; Escape stops.':'Choose a node to paint. Escape cancels.');
}
function paintTarget(id){
  if(!painter||!model.nodes.some(n=>n.id===id)||painter.sourceId===id)return;
  flushPropertyEdit();
  try{
    const next=copyAppearance(model,painter.sourceId,[id]),before=copy(model);
    if(next.affected.length){router.route(next.model);model=next.model;}
    if(!painter.continuous)cancelPainter();
    const message=next.shapeSkipped.length?'Kept the target shape so its content and layout still fit.':next.affected.length?'Appearance copied.':'The target already has this appearance.';
    const feedback=painter?message+' Choose another node or press Escape.':message;
    commit(before,feedback);
    status(feedback);
    viewport.focus({preventScroll:true});
  }catch(e){error(e);}
}
$('btn-format-painter').addEventListener('click',event=>{if(event.detail<2)armPainter(event.shiftKey);});
$('btn-format-painter').addEventListener('dblclick',event=>{event.preventDefault();armPainter(true);});

let traceInvoker=null;
const tracePanel=createTracePanel({panel:$('trace-panel'),world,read:()=>({model,selection,documentId}),returnFocus:()=>(traceInvoker?.isConnected&&traceInvoker.getClientRects().length?traceInvoker:$('btn-view-menu')).focus({preventScroll:true})});
let routeAuditCache=null;
function getRouteAudit(){
  if(routeAuditCache?.routes===routes&&routeAuditCache.revision===diagramRevision)return routeAuditCache.result;
  const scene=world.querySelector('#diagram-scene');
  const ids=kind=>new Set([...scene?.querySelectorAll('[data-kind="'+kind+'"][data-object-id]')??[]].map(x=>x.dataset.objectId));
  const result=auditRoutes(model,routes,{visibleEdgeIds:ids('edge'),visibleZoneIds:ids('zone'),limit:100});
  routeAuditCache={routes,revision:diagramRevision,result};return result;
}
const routeAudit=createRouteAuditPanel({host:$('route-audit-panel'),world,read:()=>({model,documentId,gesture,report:getRouteAudit()}),
 fallbackFocus:()=>reviewWorkspace?$('btn-command-palette'):$('btn-view-menu'),
 focusSegment([a,b]){
   const v=model.settings.view,x=(a.x+b.x)/2,y=(a.y+b.y)/2,px=x*v.scale+v.x,py=y*v.scale+v.y;
   const guard=Math.max(24,viewport.clientWidth-Math.min(355,viewport.clientWidth*.35));
   if(px<24||px>guard||py<40||py>viewport.clientHeight-42){v.x=guard/2-x*v.scale;v.y=viewport.clientHeight/2-y*v.scale;updateView();}
 }
});

const graphUnitsDialog=$('graph-units-dialog'),graphUnitName=$('graph-unit-name'),graphUnitAmount=$('graph-unit-amount'),graphUnitsButton=$('btn-graph-units');
const renderGraphRulers=createGraphRulers({viewport,host:$('graph-unit-rulers'),summary:$('graph-units-summary')});
const syncUnitInput=()=>{graphUnitAmount.disabled=!graphUnitName.value;};
graphUnitsButton.addEventListener('click',()=>{
  const setting=model.settings.graphUnits;
  graphUnitName.value=setting?.unit||'';
  graphUnitAmount.value=setting?.unitsPer??100;
  syncUnitInput();
  graphUnitsDialog.showModal();
});
graphUnitName.addEventListener('change',syncUnitInput);
$('graph-units-cancel').addEventListener('click',()=>graphUnitsDialog.close());
$('graph-units-form').addEventListener('submit',event=>{
  event.preventDefault();
  const unit=graphUnitName.value,unitsPer=Number(graphUnitAmount.value);
  graphUnitsDialog.close();
  changeAppearance(unit?'Graph Paper scale set.':'Graph Paper units off.',()=>{
    if(unit)model.settings.graphUnits={unit,unitsPer};
    else delete model.settings.graphUnits;
  });
});
const graphInspector=viewport.querySelector('[data-graph-inspector]');
let inspected=null;
function clearGraphInspector(){
  inspected?.previousElementSibling?.classList.remove('is-inspected');
  inspected=null;graphInspector.hidden=true;
}
function inspectGraphItem(target){
  const item=graphPaper&&!gesture&&target.closest?.('.graph-shared-hit,[data-label-placement]');
  if(item===inspected)return;
  clearGraphInspector();if(!item)return;
  inspected=item;
  if(item.matches('.graph-shared-hit')){
    item.previousElementSibling?.classList.add('is-inspected');
    graphInspector.textContent=`Shared line · ${item.dataset.sharedCount} connectors\n${item.dataset.sharedDescription}`;
  }else graphInspector.textContent=item.dataset.labelPlacement;
  graphInspector.hidden=false;
}
canvas.addEventListener('pointermove',e=>inspectGraphItem(e.target));
canvas.addEventListener('pointerleave',clearGraphInspector);
canvas.addEventListener('focusin',e=>inspectGraphItem(e.target));
canvas.addEventListener('focusout',clearGraphInspector);
function setGraphPaper(enabled){
  graphPaper=enabled;viewport.toggleAttribute('data-graph-paper',enabled);
  safeDraw({inspect:false,reroute:false});
  status(enabled?'Graph Paper view on. The diagram is unchanged.':'Graph Paper view off.');
}
function error(err) { $('error-message').textContent=err.message||String(err);$('error-banner').hidden=false;status('Action could not be completed.'); }
function status(message) { $('status').textContent=message; }
function loading(value,message='Updating diagram…') {busy=value;$('loading').hidden=!value;$('loading').textContent=message;document.querySelectorAll('button,select,input,textarea').forEach(b=>b.disabled=value);if(!value)updateControls();}
function syncSource(force=false) {if(force||!sourceDirty){editor.value=toMermaid(model);sourceDirty=false;} $('source-state').textContent=sourceDirty?'Unapplied draft':'In sync';$('btn-discard').disabled=!sourceDirty;}
function updateView() {
  const v=model.settings.view;world.setAttribute('transform',`translate(${v.x},${v.y}) scale(${v.scale})`);$('zoom-text').textContent=`${Math.round(v.scale*100)}%`;
  const unit=20*v.scale,major=Math.max(1,2**Math.ceil(Math.log2(10/unit)));
  const graphUnits=graphPaper&&validGraphUnits(model.settings.graphUnits)?model.settings.graphUnits:null;
  viewport.toggleAttribute('data-graph-units',Boolean(graphUnits));
  const spacing=renderGraphRulers(graphUnits,v,selectedObject())??unit*major;
  viewport.style.backgroundSize=`${spacing}px ${spacing}px`;
  viewport.style.backgroundPosition=graphPaper?`${v.x}px ${v.y}px`:`${v.x-spacing/2}px ${v.y-spacing/2}px`;
  for(const handle of world.querySelectorAll('[data-resize]')){const n=object(model,handle.dataset.resize),side=handle.dataset.handle,size=8/v.scale;if(!n)continue;const x=side.includes('e')?1:side.includes('w')?0:.5,y=side.includes('s')?1:side.includes('n')?0:.5;handle.setAttribute('x',n.x+n.width*x-size/2);handle.setAttribute('y',n.y+n.height*y-size/2);handle.setAttribute('width',size);handle.setAttribute('height',size);}
  for(const handle of world.querySelectorAll('.waypoint-handle'))handle.setAttribute('r',7/v.scale);
  for(const handle of world.querySelectorAll('.route-segment-handle')){handle.querySelector('circle').setAttribute('r',6/v.scale);handle.querySelector('path').setAttribute('d',`M${-3/v.scale},0 H${3/v.scale} M0,${-3/v.scale} V${3/v.scale}`);}
  for(const handle of world.querySelectorAll('[data-reconnect]'))handle.setAttribute('r',6/v.scale);
  for(const handle of world.querySelectorAll('[data-connect-create]'))positionQuickConnect(handle,v);
  world.querySelector('.connected-preview-marker')?.setAttribute('r',7/v.scale);
  contextPreview.place();
  const viewKey=`${v.x},${v.y},${v.scale}`;
  if(viewKey!==drawnView){drawnView=viewKey;editingControls?.viewChanged();files?.changed();}else editingControls?.position();
}
function pendingUndo(){return Boolean(pendingPropertyEdit?.before&&JSON.stringify(pendingPropertyEdit.before)!==JSON.stringify(model));}
function updateControls() {
  if(files)dirty=files.state().dirty;
  $('btn-undo').disabled=busy||!(history.past.length||pendingUndo());$('btn-redo').disabled=busy||!history.future.length;
  $('btn-delete').disabled=busy||!selection.size;$('btn-discard').disabled=busy||!sourceDirty;
  $('btn-delete').title=activeWaypoint?'Delete waypoint':'Delete selected objects';$('btn-delete').setAttribute('aria-label',$('btn-delete').title);
  $('direction').value=model.settings.direction;$('layout-mode').value=model.settings.layout;$('snap-grid').checked=model.settings.grid;
  $('alignment-guides').checked=model.settings.guides!==false;if(pendingFontSize===null)$('font-size').value=diagramFontSize(model);
  $('counts').textContent=`${model.nodes.length} nodes · ${model.edges.length} edges · ${model.zones.length} zones`;
  const selected=selectedObject(),geometry=properties.querySelector('.geometry');if(selected&&geometry)geometry.textContent=`Position ${Math.round(selected.x)}, ${Math.round(selected.y)} · Size ${Math.round(selected.width)} × ${Math.round(selected.height)}`;
  if(selected&&!model.edges.includes(selected))for(const dimension of ['width','height']){const input=$(`property-${dimension}`);if(input&&!(pendingPropertyEdit?.id===selected.id&&pendingPropertyEdit.field===dimension))input.value=Math.round(selected[dimension]);}
  if(controlEdit&&selected){
    if(controlEdit.command==='label'&&$('property-label'))$('property-label').value=selected.label;
    if(controlEdit.command==='padding')for(const [side,value]of Object.entries(zonePadding(selected))){const input=$(`property-padding-${side}`);if(input)input.value=value;}
  }
  if(selected&&!model.edges.includes(selected)){
    const colors=objectColors(model,selected);
    for(const row of properties.querySelectorAll('[data-color-field]')){
      const key=row.dataset.colorField,value=key==='backgroundColor'?colors.background:colors.font;
      if(pendingPropertyEdit?.field!==key){row.querySelector('[type=text]').value=value;row.querySelector('[type=color]').value=value;}
      row.querySelector('.color-origin').textContent=selected[key]===undefined?'Theme':'Custom';
      row.querySelector('[data-reset-color]').disabled=busy||selected[key]===undefined;row.querySelector('[data-reset-color]').hidden=selected[key]===undefined;
    }
  }
  if(selection.size>1){const selected=items(model).filter(n=>selection.has(n.id)),roots=selected.filter(n=>!selected.some(other=>other.id!==n.id&&descendants(model,other.id).has(n.id)));for(const b of properties.querySelectorAll('[data-arrange-minimum]'))b.disabled=busy||roots.length<Number(b.dataset.arrangeMinimum);}
  document.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===tool)));
  viewport.dataset.tool=tool;
  if(painter&&(painter.documentId!==documentId||!model.nodes.some(n=>n.id===painter.sourceId)))cancelPainter();
  const brush=$('btn-format-painter');
  brush.disabled=busy||(!painter&&!painterSource());
  brush.setAttribute('aria-pressed',String(Boolean(painter)));
  brush.dataset.locked=String(painter?.continuous===true);
  viewport.classList.toggle('is-format-painting',Boolean(painter));
  if(selected&&model.edges.includes(selected))for(const panel of properties.querySelectorAll('.attachment-order')){
    const end=panel.dataset.attachmentEnd,key=attachmentKey(selected.id,end),group=[...router.groups.values()].find(g=>g.entries.some(e=>e.key===key));if(!group)continue;
    const index=group.entries.findIndex(e=>e.key===key),buttons=panel.querySelectorAll('.attachment-order-buttons button');
    buttons[0].disabled=busy||Boolean(gesture)||group.n.id!==selected[end]||index===0;buttons[1].disabled=busy||Boolean(gesture)||group.n.id!==selected[end]||index===group.entries.length-1;
    panel.querySelector(`#btn-reset-${end}-attachment-order`).disabled=busy||Boolean(gesture)||group.n.id!==selected[end]||!group.manual;
  }
  $('canvas-help').textContent={select:'Drag into or out of containers · Select a connection to edit its route',pan:'Drag to pan · Scroll to zoom · V returns to selection',node:'Click to add a node · Nodes keep a 24-unit gap · Escape cancels',connect:connectSource?'Drag or click a target · Release to connect · Escape cancels':'Drag from any source object to a target · Or click both',zone:'Click to add a zone · Drag nodes and zones into it',waypoint:'Click to place a waypoint · Adding one uses orthogonal routing · Escape cancels'}[tool];
  if(reviewWorkspace)$('canvas-help').textContent='Review workspace · Editing paused · Drag to pan or scroll to zoom';
  else if(tool==='select'&&!panelMedia.matches&&painterSource()&&!painter&&!gesture)$('canvas-help').textContent='Drag the + to connect or add the next node · Enter opens the chooser when the handle has focus';
  else if(painter)$('canvas-help').textContent=painter.continuous?'Format Painter · Choose nodes · Escape stops':'Format Painter · Choose a node · Escape cancels';
  graphUnitsButton.parentElement.hidden=!graphPaper;graphUnitsButton.disabled=busy||!!gesture||!!reviewWorkspace;
  if(graphPaper)$('canvas-help').textContent='Graph Paper · Hatched headers · Dotted label boxes are Studio-placed · Hover over a shared line';
  editingControls?.render();files?.render();
}
function draw({inspect=true,reroute=true}={}) {
  if(inspect)flushPropertyEdit();
  if(!router)return;
  const references=modelIconReferences(model);
  if(!iconLoadTask&&references.some(needsIconPack))iconLoadTask=ensureIconPacks(references).then(()=>{iconLoadTask=null;safeDraw({inspect:false,reroute:false});if(!pendingPropertyEdit&&!controlEdit&&!iconPicker.isOpen())renderProperties();}).catch(e=>{iconLoadTask=null;error(e);});
  if(activeWaypoint&&(!selection.has(activeWaypoint.edgeId)||selection.size!==1||!object(model,activeWaypoint.edgeId)?.waypoints?.[activeWaypoint.index]))activeWaypoint=null;
  if(activeLabel&&(!selection.has(activeLabel)||selection.size!==1||!object(model,activeLabel)?.label))activeLabel=null;
  if(reroute)routes=router.route(model,{freezeOrder:Boolean(gesture&&['move','resize','waypoint'].includes(gesture.type))});
  currentRevision();
  clearGraphInspector();
  world.replaceChildren(createScene(model,routes,selection,{graphPaper,controls:!reviewWorkspace,interactiveLinks:!painter&&(reviewWorkspace||tool==='select'),interactiveContext:!painter&&!gesture&&(reviewWorkspace||tool==='select'),tool,connectSource,hoverId,connectTarget:gesture?.type==='connect'?hoverId:null,dropTarget,activeWaypoint,quickConnect:!reviewWorkspace&&!panelMedia.matches&&!painter&&!gesture}));renderConnectedPreview();renderSplitPreview();tracePanel.render();routeAudit.render();updateView();updateControls();if(inspect&&!panelsSuspended){renderProperties();renderHierarchy();}files?.changed();
}
function safeDraw(options) {try{draw(options)}catch(e){error(e)}}
function commit(before,message,{forceSource=false,inspect=true,reroute=true,keepAuthored=false}={}) {
  if(!keepAuthored&&releaseEditedAuthoredPaths(before,model))reroute=true;
  if(history.record(before,model)){dirty=true;syncSource(forceSource);status(message);}
  safeDraw({inspect,reroute});
}
// Appearance edits do not expand frames or touch routing and manual geometry.
function changeAppearance(message,fn){
  if(reviewWorkspace||busy||gesture||(editingControls&&!editingControls.beforeAction()))return;
  flushPropertyEdit();const before=copy(model);
  try{fn();validateModel(model);commit(before,message,{reroute:false});}
  catch(e){model=before;safeDraw({reroute:false});error(e);}
}
// Manual geometry is not a request to run the automatic layout clearance pass.
const exactPlacement=()=>model.settings.authoredLayout||model.settings.manualPlacement;
function mutate(message,fn,{inspect=true,axis=null,spacing=!exactPlacement(),expandContainers=true}={}) {
  if(reviewWorkspace||busy||gesture)return;
  if(editingControls&&!editingControls.beforeAction())return;
  flushPropertyEdit();
  const before=copy(model),previousSelection=new Set(selection);
  try {fn();if(spacing){const changed=new Set(model.nodes.filter(n=>{const old=before.nodes.find(o=>o.id===n.id);return !old||['x','y','width','height'].some(k=>old[k]!==n[k]);}).map(n=>n.id));ensureNodeSpacing(model,{preferredIds:changed,axis});}if(expandContainers)expandZones(model);translateWaypoints(before,model);releaseEditedAuthoredPaths(before,model);validateModel(model);router.route(model);commit(before,message,{inspect});if(!inspect)renderHierarchy();}
  catch(e){model=before;selection=previousSelection;safeDraw();error(e);}
}
function setTool(value){if(reviewWorkspace)return;if(editingControls&&!editingControls.beforeAction())return;cancelPainter();if(gesture)cancelGesture();flushPropertyEdit();connectSource=null;hoverId=null;activeWaypoint=null;activeLabel=null;waypointEdge=null;insertionPreset=null;tool=value;if(value==='connect')selection.clear();safeDraw({reroute:false});viewport.focus();}
function select(id,extend=false){if(editingControls&&!editingControls.beforeAction())return;flushPropertyEdit();activeWaypoint=null;activeLabel=null;if(extend){selection.has(id)?selection.delete(id):selection.add(id);}else selection=new Set(id?[id]:[]);for(const selected of selection){let parent=object(model,selected)?.parentId;while(parent){collapsedZones.delete(parent);parent=object(model,parent)?.parentId;}}safeDraw({reroute:false});}
function queuePropertyEdit(edit){if(pendingPropertyEdit&&(pendingPropertyEdit.id!==edit.id||(pendingPropertyEdit.field||'label')!==(edit.field||'label')))flushPropertyEdit();pendingPropertyEdit={...pendingPropertyEdit,...edit};}
function flushFontSize(){
  if(pendingFontSize===null||busy||gesture)return;const value=Number(pendingFontSize);pendingFontSize=null;
  if(!Number.isInteger(value)||value<10||value>48){updateControls();error(new Error('Choose a diagram font size between 10 and 48.'));return;}
  if(value!==diagramFontSize(model))mutate('Diagram font size updated.',()=>{model.settings.fontSize=value;for(const n of model.nodes)resizeNode(n,value);});
}
function applyPropertyValue(id,field,value){
  const current=object(model,id);if(['width','height'].includes(field)){const size=Number(value);if(!Number.isFinite(size)||size<=0)throw new Error('Enter a positive size.');const w=current.width,h=current.height;resizeNodeTo(model,id,field==='width'?size:w,field==='height'?size:h,{clearance:false});if(current.width!==w||current.height!==h)model.settings.manualPlacement=true;}
  else if(field.startsWith('padding-')){const size=Number(value);if(!String(value).trim()||!Number.isFinite(size)||size<0||size>MAX_ZONE_PADDING)throw new Error(`Enter padding between 0 and ${MAX_ZONE_PADDING}.`);current.padding={...zonePadding(current),[field.slice(8)]:size};}
  else if(value===null&&['backgroundColor','fontColor','labelIcon'].includes(field))delete current[field];
  else current[field]=value;
  if(field==='labelIcon'&&value!==null)ensureLabelFit({...model,nodes:[current]});
  if(['textFormat','icon','iconForm','iconPosition','iconSize'].includes(field)||field==='label'||field==='showDescription'||field==='description'&&current.showDescription){if(model.nodes.includes(current))resizeNode(current,diagramFontSize(model));if(model.zones.includes(current)&&!current.showDescription)current.width=Math.max(current.width,textWidth(current.label,diagramFontSize(model))+32);}
}
function previewPropertyEdit(edit){
  if(busy||gesture)return;queuePropertyEdit(edit);const pending=pendingPropertyEdit,field=pending.field||'label';if(!pending.before){pending.before=copy(model);pending.dirtyBefore=dirty;}
  if(['backgroundColor','fontColor'].includes(field)&&!/^#[\da-f]{6}$/i.test(pending.value))return;
  const appearance=['backgroundColor','fontColor'].includes(field);
  const last=copy(model);try{applyPropertyValue(pending.id,field,pending.value);if(!exactPlacement()&&(field==='label'||field==='description'&&object(model,pending.id)?.showDescription))ensureNodeSpacing(model,{preferredIds:descendants(model,pending.id)});if(!appearance)expandZones(model);validateModel(model);safeDraw({inspect:false,reroute:!appearance});dirty=JSON.stringify(model)!==JSON.stringify(pending.before)||pending.dirtyBefore;syncSource();updateControls();renderHierarchy();}catch(e){model=last;safeDraw({inspect:false});error(e);}
}
function flushPropertyEdit({font=true}={}){
  if(font)flushFontSize();if(!pendingPropertyEdit||busy||gesture)return;
  const edit=pendingPropertyEdit;pendingPropertyEdit=null;const {id,value,field='label'}=edit,item=object(model,id);if(!item)return;
  const caption={backgroundColor:'Background color',fontColor:'Font color'}[field]||field[0].toUpperCase()+field.slice(1);
  if(edit.before){try{if(item[field]!==value)applyPropertyValue(id,field,value);if(!['backgroundColor','fontColor'].includes(field))expandZones(model);validateModel(model);dirty=edit.dirtyBefore;commit(edit.before,`${caption} updated.`,{inspect:false,reroute:!['backgroundColor','fontColor'].includes(field)});renderHierarchy();}catch(e){model=edit.before;dirty=edit.dirtyBefore;syncSource();safeDraw();error(e);}return;}
  if((item[field]||'')===value)return;if(['backgroundColor','fontColor'].includes(field))changeAppearance(`${caption} updated.`,()=>applyPropertyValue(id,field,value));else mutate(`${caption} updated.`,()=>applyPropertyValue(id,field,value),{inspect:false,spacing:!exactPlacement()&&!['width','height'].includes(field)});
}
// Commit property typing before a canvas/toolbar action can replace its input.
document.addEventListener('pointerdown',event=>{panelsSuspended=true;try{if(!event.target.closest(`#property-${pendingPropertyEdit?.field||'label'}`))flushPropertyEdit({font:event.target.id!=='font-size'});}finally{panelsSuspended=false;}},true);
document.addEventListener('click',()=>{if(hierarchyNeedsRefresh){hierarchyNeedsRefresh=false;renderHierarchy();}if(propertiesNeedRefresh){propertiesNeedRefresh=false;renderProperties();}});
function selectedObject(){return selection.size===1?object(model,[...selection][0]):null;}
function arrangeSelection(command,ids=selection){mutate('Selection arranged; contents moved together.',()=>arrange(model,ids,command),{spacing:false});}
function beginControlDraft(command,target){
  flushPropertyEdit();controlEdit={command,target,before:copy(model),dirtyBefore:dirty,sourceBefore:editor.value,sourceDirtyBefore:sourceDirty};
}
function previewControlDraft(values){
  if(!controlEdit)return {error:'This edit is no longer active.',field:Object.keys(values)[0]};
  for(const [field,value]of Object.entries(values)){
    if(['backgroundColor','fontColor'].includes(field)&&value!==null&&!/^#[\da-f]{6}$/i.test(value.trim()))return{error:'Enter a color such as #38bdf8.',field};
    if(field.startsWith('padding-')&&(!value.trim()||!Number.isFinite(Number(value))||Number(value)<0||Number(value)>MAX_ZONE_PADDING))return{error:`Enter padding between 0 and ${MAX_ZONE_PADDING}.`,field};
    if(field==='fontSize'&&(!value.trim()||!Number.isInteger(Number(value))||Number(value)<10||Number(value)>48))return{error:'Enter a whole text size between 10 and 48.',field};
  }
  const last=model,view={...model.settings.view};model=copy(controlEdit.before);model.settings.view=view;
  try{
    for(const [field,value]of Object.entries(values)){
      if(field==='fontSize'){model.settings.fontSize=Number(value);for(const n of model.nodes)resizeNode(n,Number(value));}
      else applyPropertyValue(controlEdit.target.id,field,field.endsWith('Color')&&value!==null?value.trim():value);
    }
    if(!exactPlacement()&&(controlEdit.command==='label'||controlEdit.command==='font'))ensureNodeSpacing(model,{preferredIds:controlEdit.target.id?descendants(model,controlEdit.target.id):new Set(model.nodes.map(n=>n.id))});
    const appearance=controlEdit.command==='color';
    if(!appearance){expandZones(model);translateWaypoints(controlEdit.before,model);}validateModel(model);
    dirty=JSON.stringify(model)!==JSON.stringify(controlEdit.before)||controlEdit.dirtyBefore;syncSource();safeDraw({inspect:false,reroute:!appearance});return{};
  }catch(e){model=last;safeDraw({inspect:false});return{error:e.message,field:Object.keys(values)[0]};}
}
function finishControlDraft(){
  if(!controlEdit)return;const edit=controlEdit;controlEdit=null;dirty=edit.dirtyBefore;
  commit(edit.before,`${{label:'Label',padding:'Padding',color:'Color',font:'Text size'}[edit.command]} updated.`,{inspect:false,reroute:edit.command!=='color'});
  hierarchyNeedsRefresh=true;propertiesNeedRefresh=true;
}
function cancelControlDraft(){
  if(!controlEdit)return;const edit=controlEdit,view={...model.settings.view};controlEdit=null;model=edit.before;model.settings.view=view;dirty=edit.dirtyBefore;
  sourceDirty=edit.sourceDirtyBefore;editor.value=edit.sourceBefore;syncSource();safeDraw();status('Edit cancelled.');
}
function executeControl(command,target,value){
  if(reviewWorkspace&&!reviewCommands.has(command))return;
  const id=target.id,ids=new Set(target.ids||[]),n=object(model,id);
  switch(command){
    case 'collapse':if(!isCollapsible(model,n))break;mutate(n.collapsed?'Container expanded.':'Container collapsed.',()=>{n.collapsed=!n.collapsed;const visible=new Set([...items(presentationModel(model)),...presentationModel(model).edges].map(o=>o.id));selection=new Set([...selection].filter(id=>visible.has(id)));},{spacing:false,expandContainers:false});break;
    case 'collapsible':mutate(value?'Container can collapse.':'Container will stay expanded.',()=>setContainerCollapsible(model,n,value),{spacing:false,expandContainers:false});break;
    case 'show-description':mutate(n.showDescription?'Label displayed.':'Description displayed.',()=>applyPropertyValue(id,'showDescription',!n.showDescription));break;
    case 'compare-diagram':if(!busy&&!gesture&&!presentDialog.open&&!findDialog.isOpen()&&!files.dialogOpen()&&prepareFileAction())compareDialog.open(target.invoker);break;
    case 'find-diagram':openFind(target.invoker||$('btn-view-menu'));break;
    case 'recent':files.showRecent();break;
    case 'set-shape':mutate('Node shape updated.',()=>{chooseShape(object(model,id),value);resizeNode(object(model,id),diagramFontSize(model));});break;
    case 'set-style':mutate('Line style updated.',()=>object(model,id).style=value);break;
    case 'set-arrows':mutate('Arrow direction updated.',()=>object(model,id).direction=value);break;
    case 'format-painter':armPainter(false);break;
    case 'fit-label':mutate('Node fitted to label.',()=>{delete object(model,id).manualSize;resizeNode(object(model,id),diagramFontSize(model));});break;
    case 'container':mutate(n.container?'Node containment removed; children retained.':'Node containment enabled.',()=>setNodeContainer(model,id,!n.container));break;
    case 'connect':setTool('connect');connectSource=id;selection=new Set([id]);safeDraw({reroute:false});status('Choose the target object. Escape cancels.');break;
    case 'waypoint':if(target.point){mutate('Waypoint added.',()=>{const edge=object(model,id),index=waypointInsertionIndex(routes.get(id),edge.waypoints,target.point);insertWaypoint(edge,target.point,index);activeWaypoint={edgeId:id,index};});}else{setTool('waypoint');waypointEdge=id;status('Click the canvas to place a waypoint.');}break;
    case 'remove-waypoint':mutate('Waypoint removed.',()=>{object(model,id).waypoints.splice(target.index,1);activeWaypoint=null;});break;
    case 'reset-route':mutate('Connection returned to automatic routing. Attachment sides retained.',()=>{delete object(model,id).waypoints;delete object(model,id).authoredPath;activeWaypoint=null;});break;
    case 'reset-label':mutate('Automatic label placement restored.',()=>{delete object(model,id).labelPosition;activeLabel=null;});break;
    case 'fit-zone':mutate('Zones fitted to contents; children kept in place.',()=>fitZonesToContents(model,ids),{spacing:false});break;
    case 'arrange':arrangeSelection(value,ids);break;
    case 'match-size':mutate('Selected nodes matched to the same size.',()=>matchNodeSizes(model,ids),{spacing:false});break;
    case 'insert-preset':setTool(value.kind);insertionPreset=value;status('Click the canvas to place '+value.label+'. Escape cancels.');break;
    case 'pick-node-icon':{
      const token=documentId;
      iconPicker.open({value:n?.icon,returnFocus:target.invoker,onChoose:icon=>{
        if(token!==documentId||!model.nodes.includes(object(model,id)))return;
        mutate('Icon updated.',()=>{const node=object(model,id);chooseShape(node,'icon');node.icon=icon;resizeNode(node,diagramFontSize(model));});
      }});
      break;
    }
    case 'set-side':mutate('Attachment side updated.',()=>object(model,id)[target.end+'Side']=value||null);break;
    case 'order':mutate('Attachment order updated.',()=>reorderAttachment(model,router.groups,id,target.end,value));break;
    case 'reset-side-order':{const key=attachmentKey(id,target.end),g=[...router.groups.values()].find(g=>g.entries.some(e=>e.key===key));if(g)mutate('Automatic order restored for this side.',()=>resetAttachmentOrder(model,g.n.id,g.side));break;}
    case 'delete':mutate('Selection deleted.',()=>{deleteSelection(model,ids);selection=new Set([...selection].filter(id=>object(model,id)));activeWaypoint=null;activeLabel=null;});break;
    case 'node':if(target.point)addNode(target.point);else setTool('node');break;
    case 'zone':if(target.point)addZone(target.point);else setTool('zone');break;
    case 'presentation':openPresentation(target.invoker);break;
    case 'fit-diagram':fit();break;
    case 'graph-paper':setGraphPaper(!graphPaper);break;
    case 'route-audit':if(!$('trace-panel').hidden)tracePanel.close();routeAudit.open(target.invoker);break;
    case 'trace-flow':routeAudit.close(false);traceInvoker=target.invoker;tracePanel.open();break;
    case 'tool':setTool(value);break;
    case 'details':renderProperties();break;
    case 'new':files.newDiagram();break;
    case 'open':files.open();break;
    case 'open-github':files.showGitHub();break;
    case 'drawing-skill':if(!files.dialogOpen()&&prepareFileAction())drawingSkill.show(target.invoker||$('btn-project-menu'));break;
    case 'examples':showExamples($('btn-examples'));break;
    case 'save':saveProject();break;
    case 'save-as':files.save(true);break;
    case 'download-copy':files.downloadCopy();break;
    case 'autosave':files.toggleAutosave();break;
    case 'recovery':files.showRecovery();break;
    case 'copy':copySelection(target.ids);break;
    case 'paste':case 'paste-here':pasteSelection(target.point);break;
    case 'undo':undo();break;
    case 'redo':undo(true);break;
    case 'preview-pptx': openPptxPreview(target.invoker); break;
    case 'pptx-deck': openPptxDeck(target.invoker); break;
    case 'export-svg':case 'export-png':case 'export-jpeg':case 'export-pdf':case 'export-html':case 'export-html-review':case 'export-drawio':case 'export-pptx':case 'export-pptx-editable':case 'export-mermaid':case 'export-mermaid-portable':$('export-format').value=command.slice(7);exportDiagram();break;
    case 'source':case 'hierarchy':showPanel(command);break;
    case 'toggle-properties':setPropertiesOpen(!propertiesOpen());break;
    case 'set-flow':mutate('Flow direction set. Use Auto layout to rearrange.',()=>model.settings.direction=value);break;
    case 'set-theme':case 'replace-theme-colors':{
      const theme=themes.find(t=>t.id===value);if(!theme)break;
      const replace=command==='replace-theme-colors';
      const colors=replace?[...items(model),...model.edges].flatMap(object=>
        ['backgroundColor','borderColor','color','fontColor','labelBackgroundColor'].filter(key=>object[key]!==undefined).map(key=>[object.id,key])):[];
      if(theme.id===diagramTheme(model).id&&!colors.length)break;
      changeAppearance(`${theme.name} theme applied. ${replace?'Custom colors replaced. Undo restores them.':'Custom colors retained.'}`,()=>{
        model.settings.theme=theme.id;
        for(const [id,key] of colors)delete object(model,id)[key];
      });break;
    }
    case 'reset-color':if(['backgroundColor','fontColor'].includes(value))changeAppearance('Theme color restored.',()=>delete object(model,id)[value]);break;
    case 'set-layout':mutate('Layout preference set. Use Auto layout to rearrange.',()=>model.settings.layout=value);break;
    case 'auto-layout':$('btn-layout').click();break;
  }
}
function field(label,control){const wrap=document.createElement('div');wrap.className='property-field';if(control.tagName==='SELECT'||['number','checkbox'].includes(control.type))wrap.classList.add('inline-field');const caption=document.createElement('label');const id=label==='Parent'?'property-parent-zone':`property-${label.toLowerCase().replace(/\W/g,'-')}`;control.id=id;control.disabled=busy;caption.htmlFor=id;caption.textContent=label;wrap.append(caption,control);propertyHost.append(wrap);return control;}
function fitTextArea(input){input.style.height='auto';input.style.height=Math.min(input.scrollHeight+2,input.id==='property-notes'?180:120)+'px';}
function fitPropertyText(){if(properties.getClientRects().length)for(const input of properties.querySelectorAll('textarea'))fitTextArea(input);}
function pairFields(...controls){const pair=document.createElement('div');pair.className='property-pair';for(const control of controls)pair.append(control.parentElement);propertyHost.append(pair);}
function propertyGroup(name){const section=document.createElement('section');section.className='property-group';section.dataset.group=name;const heading=document.createElement('h3');heading.textContent=name;section.append(heading);properties.append(section);propertyHost=section;return section;}
function selectControl(label,value,options,onChange){const input=document.createElement('select');for(const [key,text]of options){const option=document.createElement('option');option.value=key;option.textContent=text;input.append(option);}input.value=value||'';field(label,input);input.addEventListener('change',()=>onChange(input.value));return input;}
function appearanceFields(n,id,edge){
  const color=document.createElement('input');color.type='color';color.value=(edge?n.color:n.borderColor)||diagramTheme(model).ink;field(edge?'Line color':'Border color',color);color.addEventListener('change',()=>changeAppearance('Stroke color updated.',()=>n[edge?'color':'borderColor']=color.value));
  if(edge){const text=document.createElement('input');text.type='color';text.value=n.fontColor||diagramTheme(model).zoneText;field('Label color',text);text.addEventListener('change',()=>changeAppearance('Label color updated.',()=>n.fontColor=text.value));const fill=document.createElement('input');fill.type='color';fill.value=n.labelBackgroundColor||diagramTheme(model).node;field('Label fill',fill);fill.addEventListener('change',()=>changeAppearance('Label background updated.',()=>n.labelBackgroundColor=fill.value));}
  const width=document.createElement('input');width.type='number';width.min=.5;width.max=8;width.step=.5;width.value=n.borderWidth||(edge?n.style==='thick'?3:1.5:1.3);field('Line width',width);width.addEventListener('change',()=>changeAppearance('Stroke width updated.',()=>n.borderWidth=Number(width.value)));
  pairFields(color,width);if(!edge)selectControl('Border style',n.borderStyle||(model.zones.includes(n)?'dashed':'solid'),[['solid','Solid'],['dashed','Dashed']],value=>changeAppearance('Border style updated.',()=>n.borderStyle=value));
}
function renderSharedProperties(){
  const selected=[...selection].map(id=>object(model,id)).filter(Boolean);
  if(selected.length<2)return;
  const ids=selected.map(o=>o.id),isEdge=o=>model.edges.includes(o),theme=diagramTheme(model);
  const shapesOnly=selected.every(o=>!isEdge(o)),edgesOnly=selected.every(isEdge);
  const shared=read=>{const v=read(selected[0]);return selected.every(o=>Object.is(read(o),v))?v:undefined;};
  const setAll=(name,key,value)=>changeAppearance(`${name} updated for ${ids.length} items.`,()=>{
    for(const id of ids){const o=object(model,id),field=key(o);if(value===null)delete o[field];else o[field]=value;}
  });
  const keyOf=key=>()=>key;
  const enumField=(name,key,read,options)=>{
    const v=shared(read),input=selectControl(name,v,v===undefined?[['','Mixed'],...options]:options,value=>{if(value)setAll(name,keyOf(key),value);});
    if(v===undefined)input.options[0].disabled=true;
  };
  const colorField=(name,key,read)=>{
    const v=shared(o=>read(o).toLowerCase()),inheritance=shared(o=>o[key(o)]===undefined);
    const input=document.createElement('input');input.type='text';input.maxLength=7;input.spellcheck=false;input.value=v??'';input.placeholder=v===undefined?'Mixed':'#rrggbb';field(name,input);
    const host=input.parentElement;host.classList.add('color-field');
    const picker=document.createElement('input');picker.type='color';picker.value=v??'#64748b';picker.disabled=busy;picker.setAttribute('aria-label',name+' picker');host.append(picker);
    const row=document.createElement('div');row.className='color-inheritance';
    const badge=document.createElement('span');badge.className='color-origin';badge.textContent=v===undefined||inheritance===undefined?'Mixed':inheritance?'Theme':'Custom';
    row.append(badge);
    if(selected.some(o=>o[key(o)]!==undefined)){
      const reset=document.createElement('button');reset.type='button';reset.textContent='Reset to theme';reset.disabled=busy;reset.setAttribute('aria-label','Reset '+name.toLowerCase()+' to theme');
      reset.addEventListener('click',()=>setAll(name,key,null));row.append(reset);
    }
    host.append(row);
    input.addEventListener('input',()=>input.setCustomValidity(''));
    input.addEventListener('change',()=>{const value=input.value.trim();if(!value&&v===undefined)return;if(!/^#[\da-f]{6}$/i.test(value)){input.setCustomValidity('Enter a six-digit hex color such as #38bdf8.');input.reportValidity();return;}setAll(name,key,value.toLowerCase());});
    input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();input.blur();}});
    picker.addEventListener('change',()=>setAll(name,key,picker.value));
  };

  if(shapesOnly){
    propertyGroup('Context');
    const v=shared(o=>Boolean(o.showDescription)),toggle=document.createElement('input');
    toggle.type='checkbox';toggle.checked=v===true;toggle.indeterminate=v===undefined;field('Show description',toggle);
    toggle.addEventListener('change',()=>mutate('Description display updated for selected items.',()=>{for(const id of ids)applyPropertyValue(id,'showDescription',toggle.checked);}));
  }
  propertyGroup('Appearance');
  if(shapesOnly)colorField('Fill color',keyOf('backgroundColor'),o=>objectColors(model,o).background);
  if(edgesOnly)colorField('Label fill',keyOf('labelBackgroundColor'),o=>o.labelBackgroundColor||theme.node);
  colorField(edgesOnly?'Label color':'Text color',keyOf('fontColor'),o=>isEdge(o)?o.fontColor||theme.zoneText:objectColors(model,o).font);
  colorField(shapesOnly?'Border color':edgesOnly?'Line color':'Stroke color',o=>isEdge(o)?'color':'borderColor',o=>isEdge(o)?o.color||theme.ink:o.borderColor||(model.zones.includes(o)?theme.zoneBorder:theme.ink));

  const width=shared(o=>o.borderWidth||(isEdge(o)?o.style==='thick'?3:1.5:model.zones.includes(o)?1:1.3));
  const input=document.createElement('input');input.type='number';input.min=.5;input.max=8;input.step='any';input.value=width??'';if(width===undefined)input.placeholder='Mixed';field('Line width',input);
  input.addEventListener('input',()=>input.setCustomValidity(''));
  input.addEventListener('change',()=>{if(!input.value&&width===undefined)return;if(!input.value||!input.checkValidity()){if(!input.value)input.setCustomValidity('Enter a line width from 0.5 to 8.');input.reportValidity();return;}setAll('Line width',keyOf('borderWidth'),Number(input.value));});
  if(shapesOnly)enumField('Border style','borderStyle',o=>o.borderStyle||(model.zones.includes(o)?'dashed':'solid'),[['solid','Solid'],['dashed','Dashed']]);
  if(edgesOnly){
    enumField('Arrows','direction',o=>o.direction,[['forward','One arrow'],['none','No arrows'],['both','Two arrows']]);
    enumField('Line style','style',o=>o.style,[['normal','Normal'],['dashed','Dashed'],['thick','Thick']]);
  }
  propertyHost=properties;
}
function renderNodeLink(n){
  const input=document.createElement('input');input.type='text';input.inputMode='url';input.autocomplete='off';input.spellcheck=false;input.maxLength=MAX_NODE_LINK_LENGTH;input.placeholder='https://example.com/…';input.value=n.link||'';
  field('Link',input);
  const hint=document.createElement('p');hint.className='small-note';hint.id='property-link-hint';hint.textContent='The ↗ on this node opens the link in a new tab. Leave blank to remove.';input.setAttribute('aria-describedby',hint.id);input.parentElement.append(hint);
  input.addEventListener('input',()=>input.setCustomValidity(''));
  input.addEventListener('change',()=>{
    const value=input.value.trim();
    try{if(value)validateNodeLink(value);}catch(e){input.setCustomValidity(e.message);input.reportValidity();return;}
    if(value===(n.link||''))return;
    changeAppearance(value?'Node link updated.':'Node link removed.',()=>{if(value)n.link=value;else delete n.link;});
  });
  input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();input.blur();}});
}
function renderProperties(){
  propertiesNeedRefresh=false;
  propertyHost=properties;
  const focused=properties.contains(document.activeElement)?document.activeElement:null,focusState=focused?{id:focused.id,start:focused.selectionStart,end:focused.selectionEnd}:null;
  const previousId=inspectedId;
  const currentId=selectedObject()?.id||null;if(currentId!==inspectedId){properties.closest('.properties-panel').scrollTop=0;inspectedId=currentId;}
  properties.replaceChildren();$('selection-count').textContent=selection.size?`${selection.size} selected`:'No selection';
  if(!selection.size){const p=document.createElement('p');p.className='empty-properties';p.textContent='Select a node, edge, or zone to edit its properties.';properties.append(p);return;}
  if(selection.size>1){
    renderSharedProperties();
    const selected=items(model).filter(n=>selection.has(n.id));if(!selected.length)return;
    propertyGroup('Arrange');
    const p=document.createElement('p');p.className='empty-properties';p.textContent='Align zones and nodes as whole groups. Their contents move together; membership stays the same.';propertyHost.append(p);
    const roots=selected.filter(n=>!selected.some(other=>other.id!==n.id&&descendants(model,other.id).has(n.id))),row=document.createElement('div');row.className='arrange-buttons';
    for(const [command,label]of[['top','Align top'],['left','Align left'],['distribute-x','Space across'],['distribute-y','Space down']]){const b=document.createElement('button');b.id=`btn-align-${command}`;b.textContent=label;b.dataset.arrangeMinimum=command.startsWith('distribute')?3:2;b.disabled=roots.length<Number(b.dataset.arrangeMinimum);b.addEventListener('click',()=>arrangeSelection(command));row.append(b);}propertyHost.append(row);
    if(selected.some(n=>model.zones.includes(n))){const b=document.createElement('button');b.id='btn-fit-zone';b.textContent='Fit selected zones to contents';b.addEventListener('click',()=>mutate('Selected zones fitted to contents.',()=>fitZonesToContents(model,selection),{spacing:false}));propertyHost.append(b);}
    const hint=document.createElement('p');hint.className='small-note';hint.textContent='Use Align and Distribute in the selection bar for more options. Clearance is resolved along the other axis to keep the alignment.';propertyHost.append(hint);propertyHost=properties;return;
  }
  const n=selectedObject();if(!n)return;const id=n.id;
  const identity=document.createElement('div');identity.className='object-id';identity.textContent=`${model.edges.includes(n)?'Edge':model.zones.includes(n)?'Zone':'Node'} · ${id}`;properties.append(identity);
  const target={id,ids:[id]};propertyGroup('Label');
  const label=document.createElement('textarea');label.value=n.label;field('Label',label);
  label.addEventListener('input',()=>{fitTextArea(label);previewPropertyEdit({id,value:label.value});});
  label.addEventListener('change',()=>{queuePropertyEdit({id,value:label.value});flushPropertyEdit();});label.addEventListener('blur',flushPropertyEdit);
  selectControl('Text format',n.textFormat||'plain',[['plain','Plain text'],['markdown','Markdown: bold / italic']],value=>mutate('Text format updated.',()=>applyPropertyValue(id,'textFormat',value)));
  if(model.nodes.includes(n))renderNodeLink(n);
  if(n.textFormat==='markdown'){const hint=document.createElement('p');hint.className='small-note';hint.textContent='Use **bold**, *italic* or ***both***. Line breaks and escaped markers are supported.';propertyHost.append(hint);}
  if(model.edges.includes(n)){
    propertyGroup('Connection label');
    const position=document.createElement('p');position.className='small-note';position.textContent=n.labelPosition?'Manual label · follows the connection':'Automatic label placement';propertyHost.append(position);
    const reset=document.createElement('button');reset.id='btn-reset-label-position';reset.textContent='Reset label position';reset.disabled=!n.labelPosition;reset.addEventListener('click',()=>executeControl('reset-label',target));propertyHost.append(reset);
    const hint=document.createElement('p');hint.className='small-note';hint.textContent='Drag the label, or click it and use arrow keys. A dotted leader appears when the label is away from its connection. Manual placement allows overlaps.';propertyHost.append(hint);
  }
  propertyGroup('Context');
  if(!model.edges.includes(n)){const toggle=document.createElement('input');toggle.type='checkbox';toggle.checked=Boolean(n.showDescription);field('Show description',toggle);toggle.addEventListener('change',()=>executeControl('show-description',target));}
  for(const name of ['description','notes']){const input=document.createElement('textarea');input.value=n[name]||'';input.rows=name==='notes'?3:2;field(name[0].toUpperCase()+name.slice(1),input);input.addEventListener('input',()=>{fitTextArea(input);previewPropertyEdit({id,field:name,value:input.value});});input.addEventListener('change',()=>{queuePropertyEdit({id,field:name,value:input.value});flushPropertyEdit();});input.addEventListener('blur',flushPropertyEdit);}
  if(model.nodes.includes(n)){propertyGroup('Attributes');renderNodeAttributes(propertyHost,n,next=>{changeAppearance('Node attributes updated.',()=>{const node=object(model,id);if(next.length)node.attributes=next;else delete node.attributes;});});}
  if(model.edges.includes(n)) {
    propertyGroup('Structure');
    const endpoints=items(model).map(o=>[o.id,`${identityText(o).replace(/\n/g,' ')} (${o.id})`]);
    selectControl('Source',n.source,endpoints,value=>mutate('Connection source updated.',()=>{const e=object(model,id);e.source=value;e.sourceSide=null;pruneAttachmentOrders(model);}));
    selectControl('Target',n.target,endpoints,value=>mutate('Connection target updated.',()=>{const e=object(model,id);e.target=value;e.targetSide=null;pruneAttachmentOrders(model);}));
    propertyGroup('Appearance');
    const arrows=selectControl('Direction',n.direction,[['forward','One arrow'],['none','No arrows'],['both','Two arrows']],value=>executeControl('set-arrows',target,value));arrows.previousElementSibling.textContent='Arrows';
    const lineStyle=selectControl('Line style',n.style,[['normal','Normal'],['dashed','Dashed'],['thick','Thick']],value=>executeControl('set-style',target,value));pairFields(arrows,lineStyle);
    appearanceFields(n,id,true);
    propertyGroup('Connection route');
    selectControl('Routing',n.routing,[['orthogonal','Orthogonal'],['straight','Straight']],value=>{if(value==='straight'&&n.waypoints?.length){error(new Error('Reset route before choosing Straight to remove manual waypoints.'));$('property-routing').value=n.routing;return;}mutate('Routing updated.',()=>object(model,id).routing=value);});
    const sides=[['','Automatic'],['north','Top'],['south','Bottom'],['west','Left'],['east','Right']];
    selectControl('Source attachment',n.sourceSide,sides,value=>executeControl('set-side',{...target,end:'source'},value));
    selectControl('Target attachment',n.targetSide,sides,value=>executeControl('set-side',{...target,end:'target'},value));
    for(const end of ['source','target'])renderAttachmentOrder(n,end);
    const orderHint=document.createElement('p');orderHint.className='small-note';orderHint.textContent='Move an attachment in the stack to set the order for that whole side. Spacing stays automatic. New connections join at the end; Reset releases all attachments on that side.';propertyHost.append(orderHint);
    const hint=document.createElement('p');hint.className='small-note';hint.textContent='Forced sides stay fixed. Drag a + on the connection to add a waypoint. Waypoints stay put when one endpoint moves and travel when both move together.';propertyHost.append(hint);
    const add=document.createElement('button');add.id='btn-add-waypoint';add.textContent='Add waypoint';add.disabled=(n.waypoints||[]).length>=MAX_WAYPOINTS;add.addEventListener('click',()=>executeControl('waypoint',target));propertyHost.append(add);
    for(const [index,p]of(n.waypoints||[]).entries()){
      const row=document.createElement('div');row.className='waypoint-row';const pick=document.createElement('button');pick.textContent=`Waypoint ${index+1} · ${Math.round(p.x)}, ${Math.round(p.y)}`;pick.addEventListener('click',()=>{activeWaypoint={edgeId:id,index};safeDraw({reroute:false});viewport.focus();});
      const remove=document.createElement('button');remove.textContent='×';remove.setAttribute('aria-label',`Remove waypoint ${index+1}`);remove.addEventListener('click',()=>executeControl('remove-waypoint',{...target,index}));row.append(pick,remove);propertyHost.append(row);
    }
    const conflicts=waypointConflicts(model,n);if(conflicts.length){const warning=document.createElement('p');warning.className='waypoint-warning';warning.textContent=conflicts.map(c=>`Waypoint ${c.index+1} is blocked by ${identityText(c.node)}.`).join(' ')+' Move the point or node; the route currently skips blocked points.';propertyHost.append(warning);}
    const reset=document.createElement('button');reset.id='btn-reset-route';reset.textContent='Reset route';reset.disabled=!n.waypoints?.length&&!n.authoredPath;reset.addEventListener('click',()=>executeControl('reset-route',target));propertyHost.append(reset);
  }else{
    propertyGroup('Appearance');
    if(model.nodes.includes(n))selectControl('Shape',n.shape,shapeNames,value=>executeControl('set-shape',target,value));
    if(supportsLabelIcon(n)){
      const picker=document.createElement('button');picker.type='button';picker.className='property-icon-picker';picker.setAttribute('aria-haspopup','dialog');
      picker.setAttribute('aria-label',n.labelIcon?'Change icon beside label':'Add icon beside label');
      if(n.labelIcon)picker.append(iconPreview(n.labelIcon),document.createTextNode(iconLabel(n.labelIcon)));
      else picker.textContent='Add icon…';
      const row=field('Icon beside label',picker).parentElement;row.classList.add('icon-choice-field');
      const set=value=>mutate(value?'Label icon updated.':'Label icon removed.',()=>applyPropertyValue(id,'labelIcon',value),{spacing:false});
      picker.addEventListener('click',()=>{if(!prepareFileAction())return;const token=documentId;iconPicker.open({value:n.labelIcon,returnFocus:picker,onChoose:value=>{
        if(token===documentId&&supportsLabelIcon(object(model,id)||{})){set(value);$('property-icon-beside-label')?.focus({preventScroll:true});}
      }});});
      if(n.labelIcon){const clear=document.createElement('button');clear.type='button';clear.textContent='Remove icon';clear.addEventListener('click',()=>{set(null);$('property-icon-beside-label')?.focus({preventScroll:true});});row.append(clear);}
    }
    if(n.shape==='icon'){
      const picker=document.createElement('button');picker.type='button';picker.className='property-icon-picker';picker.setAttribute('aria-haspopup','dialog');picker.setAttribute('aria-label','Choose icon');picker.title='Choose icon';
      const caption=document.createElement('span'),name=document.createElement('strong'),reference=document.createElement('small');name.textContent=iconLabel(n.icon);reference.textContent=n.icon;caption.append(name,reference);picker.append(iconPreview(n.icon),caption);field('Icon',picker).parentElement.classList.add('icon-choice-field');
      picker.addEventListener('click',()=>{if(!prepareFileAction())return;const token=documentId;iconPicker.open({value:n.icon,returnFocus:picker,onChoose:value=>{if(token===documentId&&object(model,id)?.shape==='icon'){mutate('Icon updated.',()=>applyPropertyValue(id,'icon',value));$('property-icon')?.focus({preventScroll:true});}}});});
      const input=document.createElement('input');input.value=n.icon;input.spellcheck=false;field('Icon reference',input).parentElement.classList.add('inline-field');input.addEventListener('change',()=>mutate('Icon updated.',()=>applyPropertyValue(id,'icon',input.value)));
      selectControl('Icon background',n.iconForm||'none',[['none','None'],['square','Square'],['circle','Circle'],['rounded','Rounded']],value=>mutate('Icon background updated.',()=>applyPropertyValue(id,'iconForm',value)));
      selectControl('Icon label',n.iconPosition||'bottom',[['bottom','Below icon'],['top','Above icon']],value=>mutate('Icon label position updated.',()=>applyPropertyValue(id,'iconPosition',value)));
      const size=document.createElement('input');size.type='number';size.min=48;size.max=256;size.value=n.iconSize||48;field('Icon size',size);size.addEventListener('change',()=>mutate('Icon size updated.',()=>applyPropertyValue(id,'iconSize',Number(size.value))));
    }
    for(const [name,key,value]of[['Background color','backgroundColor',objectColors(model,n).background],['Font color','fontColor',objectColors(model,n).font]]){
      const hex=document.createElement('input');hex.type='text';hex.value=value;hex.maxLength=7;hex.spellcheck=false;field(name,hex);if(key==='fontColor')hex.previousElementSibling.textContent='Text color';const row=hex.parentElement;row.classList.add('color-field');
      const picker=document.createElement('input');picker.type='color';picker.value=value;picker.disabled=busy;picker.setAttribute('aria-label',`${name} picker`);row.append(picker);
      row.dataset.colorField=key;
      const origin=document.createElement('div');origin.className='color-inheritance';const badge=document.createElement('span');badge.className='color-origin';badge.textContent=n[key]===undefined?'Theme':'Custom';
      hex.previousElementSibling.textContent=key==='fontColor'?'Text':'Fill';const colorLabel=key==='fontColor'?'Text color':'Fill color';hex.setAttribute('aria-label',colorLabel);hex.title=colorLabel;picker.title=colorLabel;picker.setAttribute('aria-label',colorLabel+' picker');
      const reset=document.createElement('button');reset.textContent='↺';reset.dataset.resetColor=key;reset.id=`reset-property-${key}`;const resetLabel=`Reset ${key==='fontColor'?'text color':'background color'} to theme`;reset.setAttribute('aria-label',resetLabel);reset.title=resetLabel;reset.disabled=n[key]===undefined;reset.hidden=n[key]===undefined;reset.addEventListener('click',()=>{executeControl('reset-color',target,key);$(hex.id)?.focus({preventScroll:true});});origin.append(badge,reset);row.append(origin);
      const queue=()=>{if(/^#[\da-f]{6}$/i.test(hex.value.trim()))picker.value=hex.value.trim();queuePropertyEdit({id,field:key,value:hex.value.trim()});};hex.addEventListener('input',()=>{queue();previewPropertyEdit({id,field:key,value:hex.value.trim()});});hex.addEventListener('change',()=>{queue();flushPropertyEdit();});hex.addEventListener('blur',flushPropertyEdit);
      picker.addEventListener('input',()=>{hex.value=picker.value;queue();previewPropertyEdit({id,field:key,value:picker.value});});picker.addEventListener('change',()=>{hex.value=picker.value;queue();flushPropertyEdit();});picker.addEventListener('blur',flushPropertyEdit);
    }
    appearanceFields(n,id,false);
    propertyGroup('Structure');
    if(model.nodes.includes(n)){const toggle=document.createElement('input');toggle.type='checkbox';toggle.checked=Boolean(n.container);field('Container node',toggle);toggle.addEventListener('change',()=>executeControl('container',target));}
    if(isContainer(model,n)){
      const toggle=document.createElement('input');toggle.type='checkbox';toggle.checked=isCollapsible(model,n);field('Collapsible',toggle);
      toggle.title='Allow collapsing this container on the canvas. Turning this off keeps its contents visible.';
      toggle.addEventListener('change',()=>{executeControl('collapsible',target,toggle.checked);$('property-collapsible')?.focus({preventScroll:true});});
      if(toggle.checked){const b=document.createElement('button');b.id='btn-collapse';b.textContent=n.collapsed?'Expand container':'Collapse container';b.addEventListener('click',()=>executeControl('collapse',target));propertyHost.append(b);}
    }
    const excluded=movableIds(model,new Set([id]));
    selectControl('Parent',n.parentId,[['','Top level'],...items(model).filter(z=>!excluded.has(z.id)).map(z=>[z.id,`${model.zones.includes(z)?'Zone':'Node'} · ${identityText(z)}`])],value=>{mutate('Parent updated.',()=>reparent(model,id,value));selectAndReveal(id);});
    propertyGroup('Geometry');
    for(const dimension of ['width','height']) {
      const input=document.createElement('input');input.type='number';input.min=model.nodes.includes(n)?1:dimension==='width'?160:100;input.step=1;input.value=Math.round(n[dimension]);field(dimension==='width'?'Width':'Height',input);
      input.addEventListener('input',()=>{queuePropertyEdit({id,field:dimension,value:input.value});});input.addEventListener('change',()=>{queuePropertyEdit({id,field:dimension,value:input.value});flushPropertyEdit();});input.addEventListener('blur',flushPropertyEdit);
    }
    pairFields($('property-width'),$('property-height'));
    if(model.nodes.includes(n)){const fitLabel=document.createElement('button');fitLabel.id='btn-fit-label';fitLabel.textContent='Fit to label';fitLabel.addEventListener('click',()=>executeControl('fit-label',target));propertyHost.append(fitLabel);}
    else{
      const fit=document.createElement('button');fit.id='btn-fit-zone';fit.textContent='Fit to contents';fit.addEventListener('click',()=>executeControl('fit-zone',target));propertyHost.append(fit);
      const caption=document.createElement('strong');caption.className='connections-heading';caption.textContent='Content padding';propertyHost.append(caption);
      const grid=document.createElement('div');grid.className='zone-padding';const padding=zonePadding(n);
      for(const [side,label]of[['top','Below title'],['right','Right'],['bottom','Bottom'],['left','Left']]){const input=document.createElement('input');input.type='number';input.min=0;input.max=MAX_ZONE_PADDING;input.step=1;input.value=padding[side];field(`Padding ${side}`,input);input.previousElementSibling.textContent=label;grid.append(input.parentElement);const queue=()=>queuePropertyEdit({id,field:`padding-${side}`,value:input.value});input.addEventListener('input',queue);input.addEventListener('change',()=>{queue();flushPropertyEdit();});input.addEventListener('blur',flushPropertyEdit);}propertyHost.append(grid);
      const hint=document.createElement('p');hint.className='small-note';hint.textContent='Frames grow when contents need room. Manual size stays until you resize or fit; fitting keeps children in place and includes nested zone frames.';propertyHost.append(hint);
    }
    const geometry=document.createElement('div');geometry.className='geometry';geometry.textContent=`Position ${Math.round(n.x)}, ${Math.round(n.y)} · Size ${Math.round(n.width)} × ${Math.round(n.height)}`;propertyHost.append(geometry);
    const connections=model.edges.filter(e=>e.source===id||e.target===id);if(connections.length){propertyGroup('Connections');for(const e of connections){const b=document.createElement('button');b.className='flow-row';b.textContent=`${e.source===id?'→':'←'} ${identityText(object(model,e.source===id?e.target:e.source))}${e.label?' · '+identityText(e):''}`;b.addEventListener('click',()=>selectAndReveal(e.id));propertyHost.append(b);}}
  }
  for(const name of ['Label','Context','Attributes','Appearance','Geometry','Structure','Connection route','Connection label','Connections']){const group=[...properties.children].find(el=>el.dataset.group===name);if(group)properties.append(group);}
  for(const p of properties.querySelectorAll('.property-group>.small-note'))if(p.textContent.length>85){const help=document.createElement('details'),summary=document.createElement('summary');help.className='property-help';const group=p.parentElement.dataset.group;summary.textContent=group==='Connection route'?(p.textContent.startsWith('Move an attachment')?'Attachment order':'Waypoints and sides'):group==='Connection label'?'Label placement':'Zone sizing';p.replaceWith(help);help.append(summary,p);}
  fitPropertyText();
  propertyHost=properties;
  if(focusState&&currentId===previousId){const input=$(focusState.id);if(input){input.focus({preventScroll:true});if(focusState.start!=null&&input.setSelectionRange)input.setSelectionRange(focusState.start,focusState.end);}}
}
function renderAttachmentOrder(edge,end){
  const key=attachmentKey(edge.id,end),group=[...router.groups.values()].find(g=>g.entries.some(e=>e.key===key));if(!group)return;
  if(group.n.id!==edge[end]){const hint=document.createElement('p');hint.className='small-note';hint.textContent=`${end==='source'?'Source':'Target'} attaches to collapsed ${identityText(group.n)}. Expand it to edit the hidden node’s attachment.`;propertyHost.append(hint);return;}
  const index=group.entries.findIndex(e=>e.key===key),horizontal=['north','south'].includes(group.side),sideName={north:'Top',south:'Bottom',west:'Left',east:'Right'}[group.side];
  const panel=document.createElement('div');panel.className='attachment-order';panel.dataset.attachmentEnd=end;
  const caption=document.createElement('p');caption.className='small-note';caption.textContent=`${end==='source'?'Source':'Target'} order · ${sideName} · ${index+1} of ${group.entries.length} · ${group.manual?'Manual':'Automatic'}`;panel.append(caption);
  const row=document.createElement('div');row.className='attachment-order-buttons';
  for(const [delta,direction]of[[-1,horizontal?'left':'up'],[1,horizontal?'right':'down']]){
    const button=document.createElement('button');button.id=`btn-${end}-attachment-${direction}`;button.textContent=`Move ${direction}`;button.disabled=index+delta<0||index+delta>=group.entries.length;button.addEventListener('click',()=>executeControl('order',{id:edge.id,ids:[edge.id],end},delta));row.append(button);
  }
  const reset=document.createElement('button');reset.id=`btn-reset-${end}-attachment-order`;reset.textContent='Reset side order';reset.disabled=!group.manual;reset.addEventListener('click',()=>executeControl('reset-side-order',{id:edge.id,ids:[edge.id],end}));
  panel.append(row,reset);propertyHost.append(panel);
}
function selectAndReveal(id,extend=false){const endpoints=model.edges.includes(object(model,id))?[object(model,id).source,object(model,id).target]:[id],ancestors=new Set();for(const endpoint of endpoints){let parent=object(model,endpoint)?.parentId;while(parent){ancestors.add(parent);parent=object(model,parent)?.parentId;}}if(reviewWorkspace){const hiddenBy=[...ancestors].filter(parent=>object(model,parent).collapsed);if(hiddenBy.length){id=hiddenBy.reduce((outer,parent)=>depth(model,object(model,parent))<depth(model,object(model,outer))?parent:outer);status('Result is inside a collapsed container. Return to Edit to expand it.');}viewport.focus({preventScroll:true});}else if([...ancestors].some(id=>object(model,id).collapsed))mutate('Ancestors expanded.',()=>{for(const ancestor of ancestors)object(model,ancestor).collapsed=false;},{spacing:false,expandContainers:false});select(id,extend);const n=object(model,id);if(!n)return;const bounds=model.edges.includes(n)?routes.get(id):[{x:n.x,y:n.y},{x:n.x+n.width,y:n.y+n.height}];if(!bounds?.length)return;const x=(Math.min(...bounds.map(p=>p.x))+Math.max(...bounds.map(p=>p.x)))/2,y=(Math.min(...bounds.map(p=>p.y))+Math.max(...bounds.map(p=>p.y)))/2,v=model.settings.view;const sx=x*v.scale+v.x,sy=y*v.scale+v.y;if(sx<40||sx>viewport.clientWidth-40||sy<40||sy>viewport.clientHeight-40){v.x=viewport.clientWidth/2-x*v.scale;v.y=viewport.clientHeight/2-y*v.scale;updateView();}}
function renderHierarchy(){
  if(panelsSuspended){hierarchyNeedsRefresh=true;return;}hierarchyNeedsRefresh=false;
  const host=$('hierarchy-tree');host.replaceChildren();
  const emit=(parent,level)=>{for(const n of items(model).filter(n=>n.parentId===parent)){
    const zone=model.zones.includes(n),container=isContainer(model,n),row=document.createElement('div');row.className='tree-row';row.style.paddingLeft=`${level*15}px`;row.dataset.treeId=n.id;
    if(container){const toggle=document.createElement('button');toggle.className='tree-toggle';toggle.textContent=collapsedZones.has(n.id)?'▸':'▾';toggle.setAttribute('aria-label',`${collapsedZones.has(n.id)?'Expand':'Collapse'} ${identityText(n)}`);toggle.setAttribute('aria-expanded',String(!collapsedZones.has(n.id)));toggle.addEventListener('click',()=>{collapsedZones.has(n.id)?collapsedZones.delete(n.id):collapsedZones.add(n.id);renderHierarchy();});row.append(toggle);}else{const spacer=document.createElement('span');spacer.className='tree-spacer';row.append(spacer);}
    const b=document.createElement('button');b.className=`tree-object${selection.has(n.id)?' active':''}`;b.setAttribute('aria-label',`Select ${identityText(n)}`);b.setAttribute('aria-pressed',String(selection.has(n.id)));b.textContent=`${zone?'▧':{rectangle:'□',rounded:'▢',diamond:'◇',circle:'○',cylinder:'▱',icon:'♙',person:'♙',document:'▤',cloud:'☁',hexagon:'⬡',stadium:'▢'}[n.shape]} ${identityText(n)||n.id}`;b.title=n.description||identityText(n);b.addEventListener('click',e=>selectAndReveal(n.id,e.shiftKey));row.append(b);host.append(row);if(container&&!collapsedZones.has(n.id))emit(n.id,level+1);
  }};emit(null,0);
  if(!items(model).length){const p=document.createElement('p');p.className='empty-properties';p.textContent='Add a zone or node to begin. Drag objects into zones or container nodes to build the hierarchy.';host.append(p);}
  const flows=$('hierarchy-flows');flows.replaceChildren();for(const e of model.edges){const b=document.createElement('button');b.className=`flow-row${selection.has(e.id)?' active':''}`;b.textContent=`${identityText(object(model,e.source))} ${e.direction==='both'?'↔':e.direction==='none'?'—':'→'} ${identityText(object(model,e.target))}${e.label?' · '+identityText(e):''}`;b.title=b.textContent;b.addEventListener('click',()=>selectAndReveal(e.id));flows.append(b);}
  $('hierarchy-count').textContent=`${items(model).length} objects`;if(!model.edges.length)flows.textContent='No connections yet.';
}
function diagramPoint(event){const b=canvas.getBoundingClientRect(),v=model.settings.view;return{x:(event.clientX-b.left-v.x)/v.scale,y:(event.clientY-b.top-v.y)/v.scale};}
function canvasPoint(event){const b=canvas.getBoundingClientRect();return{x:event.clientX-b.left,y:event.clientY-b.top};}
function snap(value){return model.settings.grid?Math.round(value/20)*20:value;}
function parentZoneAt(point){return containingParent(model,{x:point.x,y:point.y,width:0,height:0});}
function placementParent(point,adoptNode){return adoptNode?containingParent(model,{...point,width:0,height:0},new Set(),items(model),{allowNodes:true}):parentZoneAt(point);}
function insertionNode(point,preset){
  const node={id:nextId(model,'Node'),label:preset?.kind==='node'?preset.label:'New node',shape:'rectangle',parentId:null,x:point.x-60,y:point.y-27,width:120,height:54};
  if(preset?.kind==='node'){chooseShape(node,preset.shape);if(preset.icon)node.icon=preset.icon;}
  resizeNode(node,diagramFontSize(model));return node;
}
function addNode(point,{adoptNode=false,preset=insertionPreset}={}){mutate('Node added.',()=>{const parent=placementParent(point,adoptNode),node=insertionNode(point,preset);node.x=snap(node.x);node.y=snap(node.y);model.nodes.push(node);dropSelection(model,new Set([node.id]),undefined,new Map([[node.id,parent]]),{expand:false});selection=new Set([node.id]);},{spacing:true});setTool('select');}
function addZone(point,{centred=false,adoptNode=false}={}){mutate('Zone added.',()=>{const parent=placementParent(point,adoptNode),zone={id:nextId(model,'Zone'),label:'New zone',parentId:null,x:snap(point.x-(centred?140:0)),y:snap(point.y-(centred?90:0)),width:280,height:180};model.zones.push(zone);dropSelection(model,new Set([zone.id]),undefined,new Map([[zone.id,parent]]),{expand:false});selection=new Set([zone.id]);});setTool('select');}
function capture(event,data){gesture={...data,pointerId:event.pointerId,clientX:event.clientX,clientY:event.clientY,start:diagramPoint(event),before:copy(model),selectionBefore:new Set(selection),waypointBefore:activeWaypoint,labelBefore:activeLabel,moved:false};viewport.setPointerCapture(event.pointerId);viewport.classList.add('gesturing');viewport.dataset.gesture=data.type;event.preventDefault();}
function insertWaypoint(edge,point,index){if((edge.waypoints||[]).length>=MAX_WAYPOINTS)throw new Error(`A connection can have at most ${MAX_WAYPOINTS} waypoints.`);edge.waypoints||=[];edge.waypoints.splice(index,0,{x:snap(point.x),y:snap(point.y)});edge.routing='orthogonal';}
function placementPoint(event){const b=canvas.getBoundingClientRect(),hit=document.elementFromPoint(event.clientX,event.clientY);return event.clientX>=b.left&&event.clientX<=b.right&&event.clientY>=b.top&&event.clientY<=b.bottom&&!hit?.closest('.zoom-toolbar,.trace-panel,.route-audit-panel,.file-notice');}
function startPaletteDrag(event,placementTool,preset=null){
  if(!busy&&!gesture&&event.isPrimary&&event.button===0)paletteStart={pointerId:event.pointerId,tool:placementTool,preset,x:event.clientX,y:event.clientY};
}
document.querySelectorAll('[data-tool="node"],[data-tool="zone"]').forEach(button=>{
  button.addEventListener('pointerdown',event=>startPaletteDrag(event,button.dataset.tool));
});
document.addEventListener('pointermove',event=>{
  if(!paletteStart||paletteStart.pointerId!==event.pointerId||Math.hypot(event.clientX-paletteStart.x,event.clientY-paletteStart.y)<4)return;
  const start=paletteStart;paletteStart=null;if(busy||gesture)return;flushPropertyEdit();blockedPaletteClick=start.tool;
  if(start.preset)editingControls.dismiss(false);
  capture(event,{type:'place',placementTool:start.tool,preset:start.preset});gesture.clientX=start.x;gesture.clientY=start.y;moveGesture(event);
});
document.addEventListener('pointerup',()=>{paletteStart=null;setTimeout(()=>{blockedPaletteClick=null;},0);});
document.addEventListener('pointercancel',()=>{paletteStart=null;blockedPaletteClick=null;});
document.addEventListener('click',event=>{if(blockedPaletteClick&&event.target.closest('[data-tool]')?.dataset.tool===blockedPaletteClick){event.preventDefault();event.stopImmediatePropagation();}blockedPaletteClick=null;},true);
function connectionAt(clientX,clientY){const hit=document.elementFromPoint(clientX,clientY),handle=hit?.closest('[data-connect]'),id=handle?.dataset.connect||hit?.closest('[data-object-id]')?.dataset.objectId;return items(model).some(n=>n.id===id)?{id,side:handle?.dataset.side||null}:null;}
function beginConnection(event,source,side=null,clickTarget=null,targetSide=null,create=false){
  capture(event,{type:'connect',source,side,clickTarget,targetSide,create});
  connectSource=source;hoverId=null;selection=new Set([source]);safeDraw({reroute:false});viewport.focus();
  status(create?'Drop on an object to connect, or on empty space to add the next node.':clickTarget?'Release over the target to connect.':'Drag to a target and release, or click the target. Escape cancels.');
}
function draggedConnectionTarget(event,g){
  const target=connectionAt(event.clientX,event.clientY);
  if(!g.create||!target)return target;
  const hit=document.elementFromPoint(event.clientX,event.clientY);
  // A zone's empty interior is available for drawing; its title/header remains an explicit target.
  if(model.zones.some(z=>z.id===target.id&&!z.collapsed)&&!hit?.closest('[data-zone-header],.zone-title,[data-connect]'))return null;
  return target;
}
function positionQuickConnect(handle,v){
  const n=object(model,handle.dataset.connectCreate);if(!n)return;
  const scale=v.scale,gap=20/scale,pad=11/scale,w=viewport.clientWidth,h=viewport.clientHeight,neighbors=model.nodes.filter(o=>o.id!==n.id&&(!o.container||!descendants(model,o.id).has(n.id)));
  const sides=[['east',1,0],['south',0,1],['west',-1,0],['north',0,-1]];
  const available=sides.map(([side,dx,dy])=>{
    const p=sidePoint(n,side),x=p.x+dx*gap,y=p.y+dy*gap,sx=x*scale+v.x,sy=y*scale+v.y;
    const room=side==='east'?w-sx:side==='west'?sx:side==='south'?h-sy:sy;
    return{side,x,y,room,visible:sx>=12&&sx<=w-12&&sy>=12&&sy<=h-12};
  }).filter(o=>o.visible&&!neighbors.some(n=>o.x+pad>n.x&&o.x-pad<n.x+n.width&&o.y+pad>n.y&&o.y-pad<n.y+n.height));
  const option=available.find(o=>o.room>85)||available[0];
  handle.style.display=option?'':'none';
  if(option){handle.dataset.side=option.side;handle.setAttribute('transform',`translate(${option.x},${option.y}) scale(${1/scale})`);}
}
function renderConnectedPreview(){
  world.querySelector('.connected-placement-preview')?.remove();
  if(!connectedPreview)return;
  const {source,side,point}=connectedPreview,n=object(model,source);
  if(!n)return;
  const p=sidePoint(n,side),r=7/model.settings.view.scale;
  const group=svgElement('g',{class:'connected-placement-preview editor-only','aria-hidden':'true'});
  group.append(svgElement('path',{class:'connection-preview',d:`M${p.x},${p.y} L${point.x},${point.y}`}),svgElement('circle',{class:'connected-preview-marker',cx:point.x,cy:point.y,r}));
  world.append(group);
}
let splitPreview=null;
function renderSplitPreview(){
  world.querySelector('.split-step-preview')?.remove();
  if(!splitPreview)return;
  const {node,path,point,offset}=splitPreview,group=svgElement('g',{class:'split-step-preview editor-only','aria-hidden':'true'});
  group.append(svgElement('path',{d:path.map((p,i)=>(i?'L':'M')+p.x+','+p.y).join(' ')}));
  if(offset)group.append(svgElement('path',{d:`M${point.x},${point.y} L${node.x+node.width/2},${node.y+node.height/2}`}));
  group.append(svgElement('rect',{x:node.x,y:node.y,width:node.width,height:node.height,rx:6}));
  const text=svgElement('text',{x:node.x+node.width/2,y:node.y+node.height/2,'text-anchor':'middle','dominant-baseline':'middle'});
  const words=node.label.length>32?node.label.slice(0,29)+'…':node.label;
  text.textContent=words;group.append(text);world.append(group);
}
function getSplitPlan(id,near,label){
  if(reviewWorkspace||busy||gesture)throw new Error('Return to Edit before inserting a step.');
  const visible=presentationModel(model),visibleIds=new Set(items(visible).map(n=>n.id));
  const edge=model.edges.find(e=>e.id===id),path=routes.get(id);
  if(!edge||!visibleIds.has(edge.source)||!visibleIds.has(edge.target))throw new Error('Expand the endpoint containers to insert a step.');
  const node=insertionNode({x:0,y:0},{kind:'node',shape:'rounded',label});
  return {...planConnectorSplit(model,id,path,node,{near,visibleIds}),path,revision:currentRevision(),edgeId:id};
}
function chooseConnectedNode(source,side,point,anchor){
  const sourceNode=model.nodes.find(n=>n.id===source);if(!sourceNode)return;
  const invoker=world.querySelector('[data-connect-create]');
  if(!editingControls.openConnectedInsert)return;
  connectedPreview={source,side,point};renderConnectedPreview();
  const clear=()=>{connectedPreview=null;renderConnectedPreview();};
  const opened=editingControls.openConnectedInsert({onClose:clear,anchor:{x:anchor.clientX+10,y:anchor.clientY+8},invoker,choose:preset=>{
    if(model.nodes.find(n=>n.id===source)!==sourceNode||preset?.kind!=='node')return;
    mutate('Node and connection added.',()=>{
      const node=insertionNode(point,preset);
      node.x=snap(point.x-node.width/2);node.y=snap(point.y-node.height/2);
      const parent=parentZoneAt(point);
      model.nodes.push(node);
      dropSelection(model,new Set([node.id]),undefined,new Map([[node.id,parent]]),{expand:false});
      model.edges.push({id:nextId(model,'Edge'),source,target:node.id,label:'',direction:'forward',style:'normal',routing:'orthogonal',sourceSide:side,targetSide:null});
      selection=new Set([node.id]);activeWaypoint=null;activeLabel=null;
    },{spacing:true});
    viewport.focus({preventScroll:true});
  }});
  if(!opened)clear();
}
function suggestedConnectionPoint(source,side){
  const n=model.nodes.find(n=>n.id===source),anchor=sidePoint(n,side);
  const v=model.settings.view,b=viewport.getBoundingClientRect(),screenX=anchor.x*v.scale+v.x,screenY=anchor.y*v.scale+v.y;
  const room=(side==='east'?b.width-screenX:side==='west'?screenX:side==='south'?b.height-screenY:screenY)/v.scale;
  const gap=Math.max(75,Math.min(room-30/v.scale,Math.max(126,Math.min(370,86/v.scale))));
  const x=side==='east'?gap:side==='west'?-gap:0,y=side==='south'?gap:side==='north'?-gap:0;
  return {x:anchor.x+x,y:anchor.y+y};
}
function beginPointer(event){
  if(busy||gesture||!event.isPrimary||event.button!==0||event.target.closest('.zoom-toolbar,.trace-panel,.route-audit-panel,.file-notice,[data-node-link],[data-node-context]'))return;
  if(editingControls&&!editingControls.beforeAction())return;
  $('error-banner').hidden=true;
  const point=diagramPoint(event),target=event.target;
  if(reviewWorkspace||tracePanel.picking()){
    const id=target.closest('[data-object-id]')?.dataset.objectId;
    capture(event,{type:'pan',view:{...model.settings.view},reviewHit:id,tracePick:tracePanel.picking()});viewport.focus({preventScroll:true});return;
  }
  if(painter&&!spaceHeld){
    event.preventDefault();
    paintTarget(target.closest('[data-object-id][data-kind="node"]')?.dataset.objectId ??
      target.closest('[data-resize]')?.dataset.resize);
    return;
  }
  const collapse=target.closest('[data-collapse]');if(collapse){event.preventDefault();executeControl('collapse',{id:collapse.dataset.collapse});return;}
  if(tool==='pan'||spaceHeld){capture(event,{type:'pan',view:{...model.settings.view}});return;}
  if(tool==='waypoint'){
    const id=waypointEdge,edge=object(model,id);if(!edge||!model.edges.includes(edge)){setTool('select');return;}
    const index=waypointInsertionIndex(routes.get(id),edge.waypoints,point);tool='select';waypointEdge=null;
    mutate('Waypoint added.',()=>{insertWaypoint(edge,point,index);activeWaypoint={edgeId:id,index};});viewport.focus();return;
  }
  if(tool==='node'){addNode(point);return;}if(tool==='zone'){addZone(point);return;}
  const label=tool==='select'?target.closest('.edge-label'):null;if(label){const id=label.dataset.objectId,anchor=layoutEdgeLabels(model,routes).get(id).anchor;select(id);activeLabel=id;capture(event,{type:'label',id,anchor});viewport.focus();return;}
  const waypoint=tool==='select'?target.closest('[data-waypoint]'):null;if(waypoint){const id=waypoint.dataset.waypoint,index=Number(waypoint.dataset.waypointIndex);select(id);activeWaypoint={edgeId:id,index};safeDraw({reroute:false});capture(event,{type:'waypoint',id,index,insert:false});viewport.focus();return;}
  const segment=target.closest('[data-route-segment]');if(segment){const id=segment.dataset.routeSegment,edge=object(model,id);if((edge.waypoints||[]).length>=MAX_WAYPOINTS){error(new Error(`A connection can have at most ${MAX_WAYPOINTS} waypoints.`));return;}capture(event,{type:'waypoint',id,index:waypointInsertionIndex(routes.get(id),edge.waypoints,point),insert:true});viewport.focus();return;}
  const reconnect=target.closest('[data-reconnect]');if(reconnect){capture(event,{type:'connect',edgeId:reconnect.dataset.reconnect,end:reconnect.dataset.end});return;}
  const quickConnect=target.closest('[data-connect-create]');if(quickConnect){beginConnection(event,quickConnect.dataset.connectCreate,quickConnect.dataset.side,null,null,true);return;}
  const handle=target.closest('[data-connect]');if(handle){if(tool==='connect'&&connectSource&&handle.dataset.connect!==connectSource)beginConnection(event,connectSource,null,handle.dataset.connect,handle.dataset.side);else beginConnection(event,handle.dataset.connect,handle.dataset.side);return;}
  const resize=target.closest('[data-resize]');if(resize){capture(event,{type:'resize',id:resize.dataset.resize,handle:resize.dataset.handle});return;}
  const hit=target.closest('[data-object-id]'),id=hit?.dataset.objectId,item=id?object(model,id):null;
  if(tool==='connect'){if(item&&!model.edges.includes(item))beginConnection(event,connectSource||id,null,connectSource?id:null);else{connectSource=null;selection.clear();safeDraw({reroute:false});}viewport.focus();return;}
  if(item){
    if(event.shiftKey&&model.zones.includes(item)&&!target.closest('[data-zone-header]')){capture(event,{type:'marquee',extend:new Set(selection),zoneId:id});viewport.focus();return;}
    if(event.shiftKey){select(id,true);if(!selection.has(id))return;}else if(!selection.has(id))select(id);
    if(model.edges.includes(item)){activeWaypoint=null;activeLabel=null;safeDraw({reroute:false});viewport.focus();return;}
    capture(event,{type:'move',id,selected:new Set(selection)});viewport.focus();return;
  }
  if(event.shiftKey){capture(event,{type:'marquee',extend:new Set(selection)});}else{selection.clear();safeDraw({reroute:false});capture(event,{type:'pan',view:{...model.settings.view}});}
  viewport.focus();
}
viewport.addEventListener('pointerdown',beginPointer);
viewport.addEventListener('keydown',event=>{
  const handle=event.target.closest('[data-connect-create]');
  if(busy||gesture||!handle||!['Enter',' '].includes(event.key))return;
  event.preventDefault();event.stopPropagation();
  const box=handle.getBoundingClientRect(),{connectCreate,side}=handle.dataset;
  chooseConnectedNode(connectCreate,side,suggestedConnectionPoint(connectCreate,side),{clientX:box.right,clientY:box.bottom});
});
viewport.addEventListener('keydown',event=>{const button=event.target.closest('[data-collapse]');if(button&&['Enter',' '].includes(event.key)){event.preventDefault();event.stopPropagation();executeControl('collapse',{id:button.dataset.collapse});}});
function moveGesture(event){
  if(!gesture||gesture.pointerId!==event.pointerId)return;
  const g=gesture,point=diagramPoint(event);g.last={clientX:event.clientX,clientY:event.clientY};
  if(!g.moved&&Math.hypot(event.clientX-g.clientX,event.clientY-g.clientY)<(g.type==='connect'&&g.edgeId?4:3))return;g.moved=true;
  if(g.type==='pan'){const v=model.settings.view;v.x=g.view.x+event.clientX-g.clientX;v.y=g.view.y+event.clientY-g.clientY;updateView();return;}
  if(g.type==='label'){
    model=copy(g.before);object(model,g.id).labelPosition=manualLabelPosition(routes.get(g.id),{x:snap(g.anchor.x+point.x-g.start.x),y:snap(g.anchor.y+point.y-g.start.y)});
    safeDraw({inspect:false,reroute:false});return;
  }
  if(g.type==='waypoint'){
    model=copy(g.before);const edge=object(model,g.id);if(g.insert)insertWaypoint(edge,point,g.index);else{const old=edge.waypoints[g.index];edge.waypoints[g.index]={x:snap(old.x+point.x-g.start.x),y:snap(old.y+point.y-g.start.y)};}
    activeWaypoint={edgeId:g.id,index:g.index};safeDraw({inspect:false});return;
  }
  if(g.type==='place'){
    world.querySelector('.placement-preview')?.remove();
    world.querySelectorAll('.drop-target').forEach(n=>n.classList.remove('drop-target'));dropTarget=null;
    if(placementPoint(event)){const zone=g.placementTool==='zone',preview=zone?null:insertionNode(point,g.preset);const width=zone?280:preview.width,height=zone?180:preview.height;dropTarget=placementParent(point,true);world.querySelectorAll('.diagram-zone,.diagram-node').forEach(n=>{if(n.dataset.objectId===dropTarget)n.classList.add('drop-target');});world.append(svgElement('rect',{class:'placement-preview editor-only',x:snap(point.x-width/2),y:snap(point.y-height/2),width,height,rx:zone?4:3}));}
    return;
  }
  if(g.type==='move'||g.type==='resize'){
    model=copy(g.before);
    if(g.type==='move'){const primary=object(model,g.id);const dx=snap(primary.x+point.x-g.start.x)-primary.x,dy=snap(primary.y+point.y-g.start.y)-primary.y;moveSelection(model,g.selected,dx,dy,{expand:false});g.dropParents=dropParents(model,g.selected,items(g.before));dropTarget=g.dropParents.get(g.id)||null;dropSelection(model,g.selected,items(g.before),g.dropParents,{expand:false});}
    else{const n=object(model,g.id),x=n.x+(g.handle.includes('e')?n.width:0),y=n.y+(g.handle.includes('s')?n.height:0);resizeObject(model,g.id,g.handle,snap(x+point.x-g.start.x)-x,snap(y+point.y-g.start.y)-y,{clearance:false});}
    if(g.type==='move')translateWaypoints(g.before,model);
    safeDraw({inspect:false});
    if(model.settings.guides!==false){const layer=svgElement('g',{class:'alignment-guides editor-only'});for(const line of alignmentGuides(model,g.type==='move'?g.selected:new Set([g.id])))layer.append(svgElement('line',line.axis==='x'?{x1:line.value,x2:line.value,y1:line.start,y2:line.end}:{y1:line.value,y2:line.value,x1:line.start,x2:line.end}));world.append(layer);}
  }else if(g.type==='marquee'){
    const x=Math.min(g.start.x,point.x),y=Math.min(g.start.y,point.y),w=Math.abs(g.start.x-point.x),h=Math.abs(g.start.y-point.y);
    selection=new Set(g.extend);for(const n of items(presentationModel(model)))if(n.x>=x&&n.y>=y&&n.x+n.width<=x+w&&n.y+n.height<=y+h)selection.add(n.id);
    safeDraw({inspect:false,reroute:false});world.append(svgElement('rect',{class:'marquee editor-only',x,y,width:w,height:h}));
  }else if(g.type==='connect'){
    hoverId=draggedConnectionTarget(event,g)?.id||null;safeDraw({inspect:false,reroute:false});let start;
    if(g.edgeId){const edge=object(model,g.edgeId),path=routes.get(g.edgeId);start=g.end==='source'?path.at(-1):path[0];}
    else{const node=object(model,g.source);start=g.side?sidePoint(node,g.side):{x:node.x+node.width/2,y:node.y+node.height/2};}
    world.append(svgElement('path',{class:'connection-preview editor-only',d:`M${start.x},${start.y} L${point.x},${point.y}`}));
  }
}
viewport.addEventListener('pointermove',event=>{
  if(!gesture){if(tool==='connect'&&!busy){const id=event.target.closest('[data-connect]')?.dataset.connect||event.target.closest('[data-object-id]')?.dataset.objectId,next=items(model).some(n=>n.id===id)?id:null;if(hoverId!==next){hoverId=next;safeDraw({inspect:false,reroute:false});}world.querySelector('.connection-preview')?.remove();if(connectSource){const node=object(model,connectSource),p=diagramPoint(event);world.append(svgElement('path',{class:'connection-preview editor-only',d:`M${node.x+node.width/2},${node.y+node.height/2} L${p.x},${p.y}`}));}}return;}if(gesture.pointerId!==event.pointerId)return;event.preventDefault();
  if(frame)cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{frame=null;moveGesture(event)});
});
function releaseCapture(){const g=gesture;gesture=null;dropTarget=null;if(g&&viewport.hasPointerCapture(g.pointerId))viewport.releasePointerCapture(g.pointerId);viewport.classList.remove('gesturing');delete viewport.dataset.gesture;}
function finishGesture(event){
  if(!gesture||gesture.pointerId!==event.pointerId)return;
  if(frame){cancelAnimationFrame(frame);frame=null;}moveGesture(event);
  const g=gesture;
  if(g.type==='place'){
    const valid=placementPoint(event),point=diagramPoint(event);releaseCapture();world.querySelector('.placement-preview')?.remove();
    if(valid){if(g.preset)editingControls.rememberPreset(g.preset);if(g.placementTool==='node')addNode(point,{adoptNode:true,preset:g.preset});else addZone(point,{centred:true,adoptNode:true});}
    else{safeDraw({reroute:false});status('Placement cancelled: drop onto the canvas.');}
    return;
  }
  if(g.type==='connect'&&(g.moved||g.clickTarget)){
    const targetHit=draggedConnectionTarget(event,g),target=targetHit?.id,side=targetHit?.side||(!g.moved?g.targetSide:null);
    if(target&&(!g.create||target!==g.source)&&(g.moved||target===g.clickTarget)){
      if(g.edgeId){const edge=object(model,g.edgeId);edge[g.end]=target;edge[g.end+'Side']=side;pruneAttachmentOrders(model);selection=new Set([edge.id]);}
      else{const edge={id:nextId(model,'Edge'),source:g.source,target,label:'',direction:'forward',style:'normal',routing:'orthogonal',sourceSide:g.side,targetSide:side};model.edges.push(edge);selection=new Set([edge.id]);}
      releaseCapture();connectSource=null;if(!g.edgeId){tool='select';hoverId=null;}commit(g.before,g.edgeId?'Connection reattached.':'Connection added.');return;
    }
    if(g.create&&!target&&placementPoint(event)&&!document.elementFromPoint(event.clientX,event.clientY)?.closest('.diagram-edge,.edge-label')){
      const point=diagramPoint(event);releaseCapture();connectSource=null;hoverId=null;safeDraw({reroute:false});
      chooseConnectedNode(g.source,g.side,point,event);return;
    }
    connectSource=null;hoverId=null;selection=new Set(g.selectionBefore);status('Connection cancelled. Drag to a node or zone to connect.');
  }
  if(g.type==='connect'&&g.create&&!g.moved){
    releaseCapture();connectSource=null;hoverId=null;safeDraw({reroute:false});
    chooseConnectedNode(g.source,g.side,suggestedConnectionPoint(g.source,g.side),event);return;
  }
  if(g.type==='connect'&&!g.moved&&!g.edgeId){connectSource=g.source;selection=new Set([g.source]);}
  if(g.type==='move'&&g.moved){dropSelection(model,g.selected,items(g.before),g.dropParents);translateWaypoints(g.before,model);}
  if((g.type==='move'||g.type==='resize')&&g.moved&&items(model).some(n=>{const old=object(g.before,n.id);return old&&['x','y','width','height','parentId'].some(k=>old[k]!==n[k]);}))model.settings.manualPlacement=true;
  releaseCapture();
  if(g.tracePick&&g.type==='pan'){if(!g.moved)tracePanel.pickObject(g.reviewHit);return;}
  if(reviewWorkspace&&g.type==='pan'&&!g.moved){select(g.reviewHit??null);return;}
  if(g.type==='connect'&&g.edgeId&&!g.moved){safeDraw({reroute:false});editingControls?.openAttachment(g.edgeId,g.end);return;}
  if(g.type==='marquee'&&!g.moved&&g.zoneId)select(g.zoneId,true);
  if(['move','resize','waypoint','label'].includes(g.type)&&g.moved)commit(g.before,g.type==='move'?'Selection moved.':g.type==='resize'?'Object resized.':g.type==='label'?'Label position updated.':'Waypoint updated.');else safeDraw({reroute:false});
}
viewport.addEventListener('pointerup',finishGesture);
function cancelGesture(){if(!gesture)return;if(frame){cancelAnimationFrame(frame);frame=null;}const g=gesture;model=g.before;selection=g.selectionBefore;activeWaypoint=g.waypointBefore;activeLabel=g.labelBefore;if(g.type==='connect'){connectSource=null;hoverId=null;}releaseCapture();safeDraw();status('Gesture cancelled.');}
viewport.addEventListener('pointercancel',cancelGesture);viewport.addEventListener('lostpointercapture',()=>{if(gesture)cancelGesture();});window.addEventListener('blur',()=>{spaceHeld=false;paletteStart=null;cancelGesture();});
viewport.addEventListener('dblclick',event=>{if(reviewWorkspace||busy||tool!=='select'||event.target.closest('[data-waypoint],[data-route-segment],[data-reconnect]'))return;const id=event.target.closest('[data-object-id]')?.dataset.objectId;if(id){select(id);editingControls?.editLabel(id);}});
function zoomAt(scale,point={x:viewport.clientWidth/2,y:viewport.clientHeight/2}){const v=model.settings.view,next=Math.max(.02,Math.min(8,scale)),ratio=next/v.scale;v.x=point.x-(point.x-v.x)*ratio;v.y=point.y-(point.y-v.y)*ratio;v.scale=next;updateView();}
viewport.addEventListener('wheel',event=>{if(event.target.closest('.zoom-toolbar,.trace-panel,.route-audit-panel,.file-notice'))return;event.preventDefault();if(gesture||busy)return;zoomAt(model.settings.view.scale*Math.exp(-event.deltaY*.0015),canvasPoint(event));},{passive:false});
function fit(){if(!items(model).length)return;const scene=world.querySelector('#diagram-scene');if(!scene)return;const b=scene.getBBox(),padding=54;const scale=Math.max(.02,Math.min(1.25,(viewport.clientWidth-2*padding)/Math.max(1,b.width),(viewport.clientHeight-2*padding)/Math.max(1,b.height)));model.settings.view={x:(viewport.clientWidth-b.width*scale)/2-b.x*scale,y:(viewport.clientHeight-b.height*scale)/2-b.y*scale,scale};updateView();}
function deleteSelected(){if(activeWaypoint&&selection.has(activeWaypoint.edgeId)){mutate('Waypoint removed.',()=>{object(model,activeWaypoint.edgeId)?.waypoints?.splice(activeWaypoint.index,1);activeWaypoint=null;});return;}mutate('Selection deleted.',()=>{deleteSelection(model,selection);selection.clear();});}
function undo(redo=false){if(reviewWorkspace||busy||gesture||(editingControls&&!editingControls.beforeAction()))return;flushPropertyEdit();const view={...model.settings.view};const next=redo?history.redo(model):history.undo(model);if(!next)return;model=next;model.settings.view=view;activeWaypoint=null;activeLabel=null;selection=new Set([...selection].filter(id=>object(model,id)));dirty=true;syncSource();safeDraw();status(redo?'Edit redone.':'Edit undone.');}
async function runAsync(message,fn,{forceSource=false,signal,keepAuthored=false}={}){if(busy||gesture||(editingControls&&!editingControls.beforeAction()))return false;flushPropertyEdit();const before=copy(model),oldSelection=new Set(selection);loading(true,message);try{await fn();validateModel(model);await ensureIconPacks(modelIconReferences(model));if(signal?.aborted)throw new Error('GitHub import cancelled; no edits applied.');router.route(model);commit(before,message,{forceSource,keepAuthored});if(forceSource)syncSource(true);$('error-banner').hidden=true;return true;}catch(e){model=before;selection=oldSelection;safeDraw();error(e);return false;}finally{loading(false);}}
async function applySource(){flushPropertyEdit();const draft=editor.value;if(!draft.trim()){error(new Error('Enter a Mermaid flowchart, or choose New for an empty diagram.'));return;}let fresh=false;const applied=await runAsync('Source applied.',async()=>{const parsed=await importMermaid(draft,{layout:model.settings.layout}),ids=new Set(items(model).map(n=>n.id));fresh=!items(parsed).some(n=>ids.has(n.id));model=mergeSource(model,parsed);selection=new Set([...selection].filter(id=>object(model,id)));},{forceSource:true});if(applied&&fresh)fit();}
async function loadExample(name){if(!name)return;try{const response=await fetch(`./diagrams/${name}.mmd`);if(!response.ok)throw new Error('The local example could not be loaded.');await files.load(new File([await response.text()],name+'.mmd',{type:'text/plain'}));}catch(e){error(e);}finally{$('example').value='';}}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
function saveProject(){return files.save();}
function workingProjectSnapshot(){return reviewWorkspace?{...model,settings:{...model.settings,view:reviewWorkspace.view}}:controlEdit?.before||gesture?.before||model;}

function diagramDocumentTitle(){
    const name=($('file-name').textContent||'').replace(/(?:\.mermaid-project|\.diagram)?\.(?:json|mmd|mermaid)$/i,'').trim();
    return !name||name==='Untitled'?'Diagram':name;
}
function powerPointTitle(){return diagramDocumentTitle().replace(/[<>:"/\\|?*]/g,'-');}
const pptxPreview=createPptxPreview({
  dialog:$('pptx-preview'),read:()=>{
    const exported=copy(model),trace=tracePanel.result();
    return {model:exported,routes:new Map(routes),selected:new Set(selection),trace,title:powerPointTitle()};
  },
  renderDiagram:async({model:exported,routes},ids)=>{
    await ensureIconPacks(modelIconReferences(exported));
    return exportSvg(exported,routes,ids);
  },
  generate:(svg,{format,title,speakerNotes})=>makePowerPoint(svg,{format,title,speakerNotes}),
  download,report:status,
  openDeck:(invoker,preferences)=>openPptxDeck(invoker,preferences,settings=>openPptxPreview(invoker,{...preferences,...settings})),
});
function openPptxPreview(invoker,preferences){
  if(busy||gesture||presentDialog.open||examplesDialog.open||files.dialogOpen()||iconPicker.isOpen()||!editingControls.beforeAction())return;
  flushPropertyEdit();pptxPreview.open(invoker?.isConnected?invoker:$('btn-quick-export'),preferences);
}
async function exportDiagram(){if(busy||gesture||(editingControls&&!editingControls.beforeAction()))return;flushPropertyEdit();try{
  const type=$('export-format').value;
  if(type==='mermaid'||type==='mermaid-portable'){download(new Blob([toMermaid(model,{portable:type==='mermaid-portable'})],{type:'text/plain;charset=utf-8'}),'diagram.mmd');status('Mermaid source exported. Manual positions are saved in project files.');return;}
  const exported=copy(type==='html-review'?workingProjectSnapshot():model),exportRoutes=new Map(routes),documentTitle=diagramDocumentTitle(),title=powerPointTitle();
  if((type==='pdf'||type==='html'||type==='html-review'||type==='drawio'||type==='jpeg')&&!items(exported).length){status('Add a node or zone before exporting.');return;}
  await ensureIconPacks(modelIconReferences(exported));
  if(type==='drawio'){
    const {exportDrawio}=await import('./drawio-export.mjs?v=local-label-clearance-1');
    let fullRoutes=exportRoutes;
    // The editable interchange file includes all contents, including groups
    // that are folded in Studio. Route expanded geometry on a throwaway copy.
    if(items(exported).some(n=>n.collapsed)){
      const full=copy(exported);
      for(const n of items(full))delete n.collapsed;
      const exportRouter=new DiagramRouter(AvoidLib.getInstance());
      try{fullRoutes=exportRouter.route(full);}finally{exportRouter.dispose();}
    }
    const xml=exportDrawio(exported,{title,routes:fullRoutes});
    download(new Blob([xml],{type:'application/xml;charset=utf-8'}),title+'.drawio');
    status('draw.io exported as editable nodes, groups and connections.');return;
  }
  const svg=exportSvg(exported,exportRoutes),blob=new Blob([svg.text],{type:'image/svg+xml;charset=utf-8'});
  if(type==='html'){
    const {diagramHtml}=await import('./html-export.mjs?v=html-badges-1');
    download(new Blob([diagramHtml(svg,documentTitle)],{type:'text/html;charset=utf-8'}),title+'.html');
    status('View-only HTML exported. The diagram is embedded in one file.');return;
  }
  if(type==='html-review'){
    const {diagramHtmlWithContext}=await import('./html-export.mjs?v=html-badges-1');
    download(new Blob([diagramHtmlWithContext(svg,documentTitle,exported)],{type:'text/html;charset=utf-8'}),title+'-with-context.html');
    status('HTML exported with clickable links and full project JSON, including hidden notes.');return;
  }
  if(type==='pdf'){
    const {exportDiagramPdf}=await import('./pdf-export.mjs?v=export-docs-1');
    const shown=presentationModel(exported);
    const links=shown.nodes.filter(n=>n.link).map(n=>({
      ...(n.container?containerTitleBox(shown,n):{x:n.x,y:n.y,width:n.width,height:n.height}),url:n.link
    }));
    download(await exportDiagramPdf(svg.text,{links,title}),title+'.pdf');
    status('PDF exported on one fitted page with clickable node links.');return;
  }
  if(type==='pptx-editable'||type==='pptx'){
    const format=type==='pptx-editable'?'editable':'picture';
    download(await makePowerPoint(svg,{format,title}),title+(format==='editable'?'-editable':'')+'.pptx');
    status(format==='editable'?'PowerPoint exported as editable shapes.':'PowerPoint exported as one widescreen slide.');return;
  }
  if(type==='svg'){download(blob,'diagram.svg');status('SVG exported with the current arrangement.');return;}
  const raster=await rasterizeDiagram(svg,type==='jpeg');
  if(type==='jpeg'){download(raster,title+'.jpg');status('High-quality JPEG exported with the current arrangement.');return;}
  download(raster,'diagram.png');status('PNG exported with the current arrangement.');
}catch(e){error(e)}}
async function rasterizeDiagram(svg,jpeg=false,pixelBudget=Infinity){
  const blob=new Blob([svg.text],{type:'image/svg+xml;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  try{
    const image=new Image();image.src=url;await image.decode();
    const output=document.createElement('canvas');
    // Render small diagrams at 3× for clean text. Bound the longest side and
    // total pixel count for large canvases, without changing their proportions.
    const factor=jpeg?Math.min(3,8192/Math.max(svg.width,svg.height),Math.sqrt(24000000/(svg.width*svg.height))):Math.min(2,16000/Math.max(svg.width,svg.height),Math.sqrt(pixelBudget/(svg.width*svg.height)));
    output.width=Math.ceil(svg.width*factor);output.height=Math.ceil(svg.height*factor);
    const context=output.getContext('2d');
    if(!context)throw new Error('Could not create an image canvas.');
    context.fillStyle='#fff';context.fillRect(0,0,output.width,output.height);
    context.drawImage(image,0,0,output.width,output.height);
    const mime=jpeg?'image/jpeg':'image/png';
    const raster=await new Promise(resolve=>output.toBlob(resolve,mime,jpeg ? 0.96 : undefined));
    if(!raster||raster.type!==mime)throw new Error((jpeg?'JPEG':'PNG')+' generation failed.');
    return raster;
  }finally{URL.revokeObjectURL(url);}
}
async function makePowerPoint(svg,{format,title,speakerNotes=null}){
  if(format==='editable'){
    const {editableDiagramPptx}=await import('./pptx-shapes.mjs?v=pptx-spacing-1');
    return editableDiagramPptx(svg,{speakerNotes});
  }
  const {diagramPptx}=await import('./pptx-export.mjs?v=tab-deck-1');
  const raster=await rasterizeDiagram(svg);
  return diagramPptx(officeVector(svg),new Uint8Array(await raster.arrayBuffer()),{name:title,speakerNotes});
}
function officeVector(svg){
  // Office SVG renderers may not resolve the browser's system-ui font.
  const tree=new DOMParser().parseFromString(svg.text,'image/svg+xml');
  for(const label of tree.querySelectorAll('text')){label.setAttribute('font-family','Arial');label.style.fontFamily='Arial, sans-serif';}
  return {...svg,text:new XMLSerializer().serializeToString(tree)};
}
const pptxDeck=createPptxDeck({
  dialog:$('pptx-deck'),read:()=>files.deckTabs(),download,report:status,
  async generate(tabs,{format,notes},{active,progress}){
    const {packDeck,pictureSlide}=await import('./pptx-export.mjs?v=tab-deck-1');
    const {collectSpeakerNotes}=await import('./pptx-notes.mjs?v=tab-deck-1');
    const editable=format==='editable'?(await import('./pptx-shapes.mjs?v=pptx-spacing-1')).editableSlide:null;
    const slides=[];
    for(const [i,{model:tab,title}] of tabs.entries()){
      if(!active())return null;
      progress(i+1);
      // Let progress and Close paint before routing/export. Never switch tabs or touch the live router.
      await new Promise(resolve=>setTimeout(resolve,0));
      if(!active())return null;
      try{
        await ensureIconPacks(modelIconReferences(tab));
        if(!active())return null;
        const isolated=new DiagramRouter(AvoidLib.getInstance());
        let svg;
        try{svg=exportSvg(tab,isolated.route(tab));}finally{isolated.dispose();}
        const speakerNotes=notes?collectSpeakerNotes(tab):null;
        const slide=editable?editable(svg,{speakerNotes}):
          pictureSlide(officeVector(svg),new Uint8Array(await (await rasterizeDiagram(svg,false,4000000)).arrayBuffer()),
            {name:title,speakerNotes,slideNo:i+1});
        slides.push({...slide,name:title});
      }catch(e){throw new Error(`Slide ${i+1} (${title}) could not be exported: ${e.message||'Unknown error'}`);}
    }
    return active()?packDeck(slides):null;
  }
});
function openPptxDeck(invoker,preferences,back){
  if(files.dialogOpen()||examplesDialog.open||pptxPreview.isOpen()||compareDialog.isOpen()||!prepareFileAction())return;
  try{pptxDeck.open(invoker||$('btn-quick-export'),preferences,back);}catch(e){error(e);}
}
editor.addEventListener('input',()=>{sourceDirty=true;syncSource();status('Source draft edited. Apply it when ready.');files.changed();});
$('btn-apply').addEventListener('click',applySource);$('btn-discard').addEventListener('click',()=>{syncSource(true);files.changed();status('Source draft discarded.');});
$('btn-new').addEventListener('click',()=>files.newDiagram());$('btn-open').addEventListener('click',()=>files.open());$('btn-save').addEventListener('click',saveProject);$('btn-export').addEventListener('click',exportDiagram);
function propertiesOpen(){return panelMedia.matches?rightPanel.classList.contains('is-open'):!rightPanel.hidden;}
function syncPanelToggles(){
  const leftLabel=leftMode==='source'?'Mermaid source':'Hierarchy';
  const rightOpen=propertiesOpen();
  $('left-panel-dock').hidden=!leftPanel.hidden;
  $('right-panel-dock').hidden=panelMedia.matches||rightOpen;
  const reopenLabel=`Show ${leftLabel}`;
  $('btn-toggle-left').setAttribute('aria-label',reopenLabel);
  $('btn-toggle-left').title=reopenLabel;
  $('btn-source').setAttribute('aria-expanded',String(!leftPanel.hidden&&leftMode==='source'));
  $('btn-hierarchy').setAttribute('aria-expanded',String(!leftPanel.hidden&&leftMode==='hierarchy'));
  $('btn-mobile-properties').setAttribute('aria-expanded',String(rightOpen));
}
function setLeftOpen(open,mode=leftMode){
  leftMode=mode;leftPanel.hidden=!open;
  $('source-content').hidden=mode!=='source';$('hierarchy-content').hidden=mode!=='hierarchy';
  syncPanelToggles();
}
function showPanel(mode){setLeftOpen(leftPanel.hidden||leftMode!==mode,mode);}
function setPropertiesOpen(open){
  flushPropertyEdit();
  if(panelMedia.matches){rightPanel.hidden=false;rightPanel.classList.toggle('is-open',open);}
  else {rightPanel.hidden=!open;rightPanel.classList.remove('is-open');}
  updateControls();syncPanelToggles();
}
function panelAction(action,focus){
  return ()=>{if(gesture||!editingControls?.beforeAction())return;action();$(focus()).focus({preventScroll:true});};
}
$('btn-toggle-left').addEventListener('click',panelAction(()=>setLeftOpen(true),()=>leftMode==='source'?'btn-hide-source':'btn-hide-hierarchy'));
for(const id of ['btn-hide-hierarchy','btn-hide-source']){
  $(id).addEventListener('click',panelAction(()=>setLeftOpen(false),()=> 'btn-toggle-left'));
}
$('btn-toggle-right').addEventListener('click',panelAction(()=>setPropertiesOpen(true),()=> 'btn-close-properties'));
syncPanelToggles();
function setReviewWorkspace(enabled,{focus=true}={}){
  if(enabled===Boolean(reviewWorkspace))return;
  if(enabled){
    if(panelMedia.matches||busy||gesture||!editingControls?.beforeAction())return;
    flushPropertyEdit();cancelPainter();connectSource=null;hoverId=null;activeWaypoint=null;activeLabel=null;waypointEdge=null;insertionPreset=null;tool='select';
    reviewWorkspace={view:{...model.settings.view}};
  }else{
    if(gesture)cancelGesture();
    model.settings.view=reviewWorkspace.view;
    reviewWorkspace=null;
  }
  syncReviewTabState(enabled);
  safeDraw({reroute:false});
  if(enabled)fit();
  status(enabled?'Review workspace. Editing paused.':'Editing workspace restored.');
  if(focus)$('btn-review-workspace').focus({preventScroll:true});
}
function syncReviewTabState(enabled){
  if(enabled)document.documentElement.dataset.workspace='review';else delete document.documentElement.dataset.workspace;
  const button=$('btn-review-workspace');
  canvas.setAttribute('aria-label',enabled?'Diagram for review':'Editable diagram');
  button.textContent=enabled?'Back to Edit':'Review';
  button.title=enabled?'Restore the editing workspace':'Review the diagram without editing it';
}
$('btn-review-workspace').addEventListener('click',()=>setReviewWorkspace(!reviewWorkspace));
panelMedia.addEventListener('change',()=>{if(panelMedia.matches&&reviewWorkspace)setReviewWorkspace(false,{focus:false});});
function openPresentation(invoker){
  if(!prepareFileAction()||files.dialogOpen()||findDialog.isOpen()||examplesDialog.open)return;
  try{
    const scene=createScene(model,routes,new Set(),{controls:false,interactiveLinks:true,interactiveContext:true,idPrefix:'present-'});
    presentView.show(scene,powerPointTitle(),invoker?.isConnected?invoker:$('btn-view-menu'));
  }catch(e){if(presentDialog.open)presentDialog.close();error(e);}
}
$('btn-source').addEventListener('click',()=>showPanel('source'));$('btn-hierarchy').addEventListener('click',()=>showPanel('hierarchy'));
$('example')?.addEventListener('change',()=>loadExample($('example').value));
$('btn-layout').addEventListener('click',async()=>{if(await runAsync('Automatic layout applied.',()=>layoutModel(model)))fit();});
$('direction').addEventListener('change',()=>mutate('Flow direction set. Use Auto layout to rearrange.',()=>model.settings.direction=$('direction').value));
$('layout-mode').addEventListener('change',()=>mutate('Layout preference set. Use Auto layout to rearrange.',()=>model.settings.layout=$('layout-mode').value));
$('snap-grid').addEventListener('change',()=>mutate('Grid snapping updated.',()=>model.settings.grid=$('snap-grid').checked));
$('alignment-guides').addEventListener('change',()=>mutate('Alignment guides updated.',()=>model.settings.guides=$('alignment-guides').checked));
$('font-size').addEventListener('input',()=>{pendingFontSize=$('font-size').value;});$('font-size').addEventListener('change',()=>{pendingFontSize=$('font-size').value;flushFontSize();});$('font-size').addEventListener('blur',flushFontSize);
$('btn-undo').addEventListener('click',()=>undo());$('btn-redo').addEventListener('click',()=>undo(true));$('btn-delete').addEventListener('click',deleteSelected);
$('alignment').addEventListener('change',()=>{const value=$('alignment').value;$('alignment').value='';if(value)arrangeSelection(value);});
$('btn-fit').addEventListener('click',fit);$('btn-zoom-in').addEventListener('click',()=>zoomAt(model.settings.view.scale*1.25));$('btn-zoom-out').addEventListener('click',()=>zoomAt(model.settings.view.scale/1.25));
$('dismiss-error').addEventListener('click',()=>$('error-banner').hidden=true);
document.querySelectorAll('[data-tool]').forEach(b=>b.addEventListener('click',()=>setTool(b.dataset.tool)));
document.addEventListener('keydown',event=>{
  if(event.target.closest?.('[data-node-link],[data-node-context],.context-card')||graphUnitsDialog.open||drawingSkill.isOpen()||compareDialog.isOpen()||pptxPreview.isOpen()||pptxDeck.isOpen()||presentDialog.open||examplesDialog.open||findDialog.isOpen()||files.dialogOpen()||iconPicker.isOpen()||event.target.closest?.('.trace-panel,.route-audit-panel'))return;
  if(tracePanel.picking()&&event.target.closest?.('#viewport')){
    if(event.key==='Escape'&&!gesture){event.preventDefault();tracePanel.cancelPicking();return;}
    if(event.key==='Enter'&&tracePanel.pickObject(event.target.closest('#world [data-object-id]')?.dataset.objectId)){event.preventDefault();return;}
  }
  if((event.metaKey||event.ctrlKey)&&event.shiftKey&&event.key.toLowerCase()==='f'){event.preventDefault();openFind();return;}
  const editing=textEditing(event.target);const mod=event.metaKey||event.ctrlKey;
  if(event.target.closest?.('.diagram-tabs')&&!mod)return;
  if(reviewWorkspace){
    if(mod&&['s','v','z','y'].includes(event.key.toLowerCase()))event.preventDefault();
    if(event.target===viewport&&!mod){
      if(event.key==='Escape'&&gesture)cancelGesture();
      else if(event.key==='Escape')select(null);
      else if(event.key.startsWith('Arrow')){event.preventDefault();const v=model.settings.view,step=event.shiftKey?120:36;v.x+=event.key==='ArrowLeft'?step:event.key==='ArrowRight'?-step:0;v.y+=event.key==='ArrowUp'?step:event.key==='ArrowDown'?-step:0;updateView();}
    }
    return;
  }
  if(mod&&event.key.toLowerCase()==='s'){event.preventDefault();saveProject();return;}
  if(event.key==='Escape'&&painter){event.preventDefault();cancelPainter();safeDraw({reroute:false});status('Format Painter off.');return;}
  if(event.key==='Enter'&&painter&&event.target.closest('#world [data-object-id][data-kind="node"]')){
    event.preventDefault();paintTarget(event.target.closest('[data-object-id][data-kind="node"]').dataset.objectId);return;
  }
  if(event.key==='Escape'){paletteStart=null;if(gesture)cancelGesture();else if(connectSource){connectSource=null;selection.clear();safeDraw({reroute:false});status('Connection cancelled. Choose a source.');}else{selection.clear();setTool('select');}return;}
  if(editing||busy)return;
  if(mod&&event.key.toLowerCase()==='z'){event.preventDefault();undo(event.shiftKey);return;}
  if(mod&&event.key.toLowerCase()==='y'){event.preventDefault();undo(true);return;}
  if(mod&&event.key.toLowerCase()==='a'){event.preventDefault();selection=new Set(items(presentationModel(model)).map(n=>n.id));safeDraw({reroute:false});return;}
  if(event.code==='Space'&&(event.target===viewport||event.target.closest('#canvas'))){event.preventDefault();spaceHeld=true;return;}
  if(event.key==='Delete'||event.key==='Backspace'){event.preventDefault();deleteSelected();return;}
  if(event.key.startsWith('Arrow')&&activeLabel){event.preventDefault();const id=activeLabel,step=event.shiftKey?50:model.settings.grid?20:10;mutate('Connection label nudged.',()=>{const anchor=layoutEdgeLabels(model,routes).get(id)?.anchor;if(!anchor)return;object(model,id).labelPosition=manualLabelPosition(routes.get(id),{x:snap(anchor.x+(event.key==='ArrowLeft'?-step:event.key==='ArrowRight'?step:0)),y:snap(anchor.y+(event.key==='ArrowUp'?-step:event.key==='ArrowDown'?step:0))});});return;}
  if(event.key.startsWith('Arrow')&&activeWaypoint){event.preventDefault();const {edgeId,index}=activeWaypoint,step=event.shiftKey?50:model.settings.grid?20:10;mutate('Waypoint nudged.',()=>{const point=object(model,edgeId)?.waypoints?.[index];if(!point)return;point.x+=event.key==='ArrowLeft'?-step:event.key==='ArrowRight'?step:0;point.y+=event.key==='ArrowUp'?-step:event.key==='ArrowDown'?step:0;});return;}
  if(event.key.startsWith('Arrow')&&selection.size){event.preventDefault();const step=event.altKey?1:event.shiftKey?50:model.settings.grid?20:10,reference=copy(containers(model));mutate('Selection nudged.',()=>{moveSelection(model,selection,event.key==='ArrowLeft'?-step:event.key==='ArrowRight'?step:0,event.key==='ArrowUp'?-step:event.key==='ArrowDown'?step:0,{expand:false});const parents=dropParents(model,selection,reference);dropSelection(model,selection,reference,parents,{expand:false});if(movableIds(model,selection).size)model.settings.manualPlacement=true;},{spacing:false});return;}
  if(!mod&&{v:'select',h:'pan',n:'node',c:'connect',z:'zone'}[event.key.toLowerCase()])setTool({v:'select',h:'pan',n:'node',c:'connect',z:'zone'}[event.key.toLowerCase()]);
});
document.addEventListener('keyup',event=>{if(event.code==='Space')spaceHeld=false;});
new ResizeObserver(()=>updateView()).observe(viewport);
// Hidden sheets have no measurable text width. Fit existing context when shown,
// and refit after a responsive width change without replacing focused fields.
let propertyTextWidth=0;
new ResizeObserver(()=>{const width=properties.getBoundingClientRect().width;if(width!==propertyTextWidth){propertyTextWidth=width;fitPropertyText();}}).observe(properties);

const examplesDialog=$('examples-dialog');
const exampleGallery=createExampleGallery({dialog:examplesDialog,openCopy:async file=>{if(await files.load(file,null,{remote:true,source:{kind:'example',title:file.title}}))fit();}});
function showExamples(invoker){if(!files.dialogOpen()&&prepareFileAction())exampleGallery.show(invoker);}
$('btn-examples').addEventListener('click',event=>showExamples(event.currentTarget));
function prepareFileAction(){if(presentDialog.open||busy||gesture||iconPicker.isOpen()||(editingControls&&!editingControls.beforeAction()))return false;flushPropertyEdit();try{validateModel(model);return true;}catch(e){error(e);return false;}}
files=createProjectFiles({
  snapshot:workingProjectSnapshot,
  sourceDraft:()=>sourceDirty?editor.value:null,
  restoreDraft(draft){if(typeof draft==='string'){editor.value=draft;sourceDirty=true;syncSource();}},
  prepare:prepareFileAction,update:updateControls,status,error,download,lock:loading,fit,
  reviewing:()=>Boolean(reviewWorkspace),
  isPristine:()=>!reviewWorkspace&&!items(model).length&&!model.edges.length&&!history.past.length&&!history.future.length,
  capture:()=>({model,selection,history,tool,collapsedZones,viewMode:reviewWorkspace,documentId,draft:sourceDirty?editor.value:null,lastPaste,pasteCount}),
  activate(state,{clearError=true}={}){
    tracePanel.close(false);routeAudit.close(false);cancelPainter();
    connectSource=hoverId=dropTarget=activeWaypoint=waypointEdge=activeLabel=connectedPreview=splitPreview=insertionPreset=paletteStart=blockedPaletteClick=inspectedId=null;
    spaceHeld=false;sourceDirty=false;routeAuditCache=null;drawnView='';
    model=state?.model||emptyModel();selection=state?.selection||new Set();history=state?.history||new History();collapsedZones=state?.collapsedZones||new Set();tool=state?.tool||'select';
    if(tool==='waypoint')tool='select';
    reviewWorkspace=state?.viewMode||null;
    if(reviewWorkspace&&panelMedia.matches){model.settings.view=reviewWorkspace.view;reviewWorkspace=null;}
    documentId=state?.documentId||newSessionId();lastPaste=state?.lastPaste||'';pasteCount=state?.pasteCount||0;
    syncReviewTabState(Boolean(reviewWorkspace));syncSource(true);
    if(typeof state?.draft==='string'){editor.value=state.draft;sourceDirty=true;syncSource();}
    if(clearError)$('error-banner').hidden=true;safeDraw();
  },
  newIdentity(){documentId=newSessionId();lastPaste='';pasteCount=0;tracePanel.render();routeAudit.close(false);},
  async load(text,project,{preserveLayout=false,signal}={}){
    const opened=await runAsync('File opened.',async()=>{
      if(project){model=validateModel(JSON.parse(text));if(!preserveLayout&&!exactPlacement()&&!model.edges.some(e=>e.authoredPath)){ensureLabelFit(model);ensureNodeSpacing(model);expandZones(model);}}
      else model=await importMermaid(text);
      selection.clear();connectSource=null;hoverId=null;activeWaypoint=null;activeLabel=null;collapsedZones.clear();tool='select';
    },{forceSource:true,signal});
    if(opened){history.past=[];history.future=[];if(!project)fit();updateControls();}return opened;
  }
});
const drawingSkill=createDrawingSkillUI({getModel:()=>model,rememberRevision:files.rememberRevision});
function textEditing(target){return target?.matches?.('input,textarea,select')||target?.isContentEditable;}
function canClipboard(target){return !drawingSkill.isOpen()&&!pptxPreview.isOpen()&&!pptxDeck.isOpen()&&!presentDialog.open&&!textEditing(target)&&!busy&&!gesture&&!examplesDialog.open&&!files.dialogOpen()&&!iconPicker.isOpen();}
function copiedText(ids=selection){if(!prepareFileAction())return null;return copyFragment(model,new Set(ids),documentId);}
async function copySelection(ids=selection){
  try{const text=copiedText(ids);if(!text)return;if(!navigator.clipboard?.writeText)throw new Error('Use Ctrl/Cmd+C on the canvas to copy in this browser.');await navigator.clipboard.writeText(text);status('Diagram selection copied, including descendants and internal connections.');}
  catch(e){error(new Error(e.name==='NotAllowedError'?'Clipboard access was blocked. Use Ctrl/Cmd+C on the canvas.':e.message));}
}
function pasteText(text,point=null){
  if(!prepareFileAction())return;
  try{
    const fragment=readFragment(text),bounds=fragmentBounds(fragment),v=model.settings.view;
    pasteCount=text===lastPaste?pasteCount+1:1;lastPaste=text;
    let dx=36*pasteCount,dy=36*pasteCount;
    if(!point&&bounds){const visible=bounds.x+bounds.width>-v.x/v.scale&&bounds.x<(viewport.clientWidth-v.x)/v.scale&&bounds.y+bounds.height>-v.y/v.scale&&bounds.y<(viewport.clientHeight-v.y)/v.scale;if(!visible)point={x:(viewport.clientWidth/2-v.x)/v.scale+(pasteCount-1)*36,y:(viewport.clientHeight/2-v.y)/v.scale+(pasteCount-1)*36};}
    mutate('Diagram section pasted. Undo removes the whole paste.',()=>{
      const pasted=pasteFragment(model,fragment,documentId,{dx,dy,point});model=pasted.model;selection=pasted.selection;
      activeWaypoint=null;activeLabel=null;connectSource=null;hoverId=null;tool='select';
      const selected=items(model).filter(n=>selection.has(n.id));if(selected.length&&!selected.some(n=>(n.x+n.width)*v.scale+v.x>20&&n.x*v.scale+v.x<viewport.clientWidth-20&&(n.y+n.height)*v.scale+v.y>20&&n.y*v.scale+v.y<viewport.clientHeight-20)){const anchor=selected[0];v.x=viewport.clientWidth/2-(anchor.x+anchor.width/2)*v.scale;v.y=viewport.clientHeight/2-(anchor.y+anchor.height/2)*v.scale;model.settings.view={...v};}
    },{spacing:false});viewport.focus();
  }catch(e){error(e);}
}
async function pasteSelection(point=null){
  if(!prepareFileAction())return;
  try{if(!navigator.clipboard?.readText)throw new Error('Use Ctrl/Cmd+V on the canvas to paste in this browser.');const token=documentId,text=await navigator.clipboard.readText();if(token!==documentId){status('Paste cancelled because the open diagram changed.');return;}pasteText(text,point);}
  catch(e){error(new Error(e.name==='NotAllowedError'?'Clipboard access was blocked. Use Ctrl/Cmd+V on the canvas.':e.message));}
}
document.addEventListener('copy',event=>{if(!canClipboard(event.target)||!selection.size||!event.clipboardData)return;try{const text=copiedText();if(text){event.clipboardData.setData('text/plain',text);event.preventDefault();status('Diagram selection copied.');}}catch(e){error(e);}});
document.addEventListener('paste',event=>{if(reviewWorkspace||!canClipboard(event.target)||!event.clipboardData)return;event.preventDefault();pasteText(event.clipboardData.getData('text/plain'));});
editingControls=createEditingControls({
  state:()=>({model,selection,activeWaypoint,tool,gesture,busy,review:Boolean(reviewWorkspace),routes,graphPaper,files:files.state(),history,pendingUndo:pendingUndo(),groups:router?.groups||new Map()}),
  execute:executeControl,select,diagramPoint,cancelGesture,beginPointer,startPaletteDrag,
  planSplit:getSplitPlan,
  previewSplit(plan){splitPreview=plan;renderSplitPreview();},
  applySplit(plan,side){
    if(reviewWorkspace||busy||gesture||currentRevision()!==plan.revision){error(new Error('The diagram changed. Open Insert step again.'));return;}
    mutate('Step inserted. Both connections and the new node can be undone together.',()=>{
      const result=applyConnectorSplit(model,plan.edgeId,plan,side);
      selection=new Set([result.nodeId]);activeWaypoint=null;activeLabel=null;
    },{spacing:false,expandContainers:false});viewport.focus({preventScroll:true});
  },
  pickInsertIcon(returnFocus,onChoose,query){iconPicker.open({returnFocus,onChoose,query});},
  flushProperties:flushPropertyEdit,openProperties:()=>setPropertiesOpen(true),closeProperties:()=>setPropertiesOpen(false),onPanelChange:syncPanelToggles,
  activateWaypoint(id,index){select(id);activeWaypoint={edgeId:id,index};safeDraw({reroute:false});},
  activateLabel(id){select(id);activeLabel=id;safeDraw({reroute:false});},
  beginDraft:beginControlDraft,previewDraft:previewControlDraft,finishDraft:finishControlDraft,cancelDraft:cancelControlDraft
});
function agentState(){
 const f=files.state(),project=reviewWorkspace?{...model,settings:{...model.settings,view:reviewWorkspace.view}}:model;return{model:project,revision:currentRevision(),selection,
 file:{name:f.name,dirty:f.dirty,connected:f.connected,autosave:f.autosave,paused:f.paused||null},
 reviewing:Boolean(reviewWorkspace),
 blocked:drawingSkill.isOpen()?'Close the Drawing Skill dialog first.':compareDialog.isOpen()?'Close What changed? before editing.':pptxPreview.isOpen()?'Close the slide preview first.':pptxDeck.isOpen()?'Close the deck export first.':presentDialog.open?'Exit Presentation Mode before editing.':examplesDialog.open?'Close the example gallery first.':findDialog.isOpen()?'Close Find in diagram first.':iconPicker.isOpen()?'Close the icon picker first.':busy?'The editor is busy.':gesture?'Finish the current canvas gesture.':controlEdit||pendingPropertyEdit||pendingFontSize!==null?'Finish the current property edit.':sourceDirty?'Apply or discard the Mermaid source draft first.':files.dialogOpen()?'Close the file dialog first.':f.paused==='conflict'?'Resolve the external file conflict first.':null};
}
function checkAgent(signal){if(signal?.aborted)throw new Error('Tool execution cancelled; no edits applied.');if(reviewWorkspace)throw new Error('Return to Edit before changing the diagram.');const block=agentState().blocked;if(block)throw new Error(block);}
async function commitAgent(next,message,{signal}={}){
 checkAgent(signal);const revision=currentRevision();await ensureIconPacks(modelIconReferences(next));checkAgent(signal);if(revision!==currentRevision())throw new Error('The diagram changed while icons were loading. Read it again.');if(editingControls&&!editingControls.beforeAction())throw new Error('Finish the current editor action first.');const before=copy(model),validated=validateModel(next);router.route(validated);if(signal?.aborted){router.route(model);throw new Error('Tool execution cancelled; no edits applied.');}
 model=validated;const visible=presentationModel(model),ids=new Set([...items(visible),...visible.edges].map(o=>o.id));selection=new Set([...selection].filter(id=>ids.has(id)));commit(before,message);return true;
}
async function computeAgent(message,fn,{signal}={}){
 checkAgent(signal);const before=copy(model),revision=currentRevision();loading(true,message);let next;
 try{next=await fn(copy(before));if(signal?.aborted)throw new Error('Tool execution cancelled; no edits applied.');if(currentRevision()!==revision)throw new Error('The diagram changed while the tool was running. Read it again.');}
 finally{loading(false);}
 return commitAgent(next,message,{signal});
}
async function enableWebMCP(){
 webmcpRegistration?.dispose();
 webmcpRegistration=await registerWebMCP({read:agentState,readRouteAudit:getRouteAudit,commit:commitAgent,importGitHub:files.importGitHub,
 openImagined:async(title,diagram,options)=>{const opened=await files.openImagined(title,diagram,options);if(opened){fit();files.changed();}return opened;},
 applyMermaid:(source,options)=>computeAgent('Agent Mermaid source applied.',async previous=>{const incoming=await importMermaid(source,{layout:previous.settings.layout});return options.autoLayout?incoming:mergeSource(previous,incoming);},options),
 arrange:(action,ids,options)=>computeAgent('Agent arrangement applied.',async next=>{if(action==='auto-layout'){if(items(next).length)await layoutModel(next);}else{if(!Array.isArray(ids)||ids.some(id=>!items(next).some(n=>n.id===id)))throw new Error('Choose existing nodes or zones to arrange.');arrange(next,new Set(ids),action);}return next;},options),
 svg:async()=>{const exported=copy(model),exportRoutes=new Map(routes);await ensureIconPacks(modelIconReferences(exported));return exportSvg(exported,exportRoutes).text;}
 },{onError:e=>console.warn('WebMCP registration unavailable:',e.message)});
 document.body.dataset.webmcp=webmcpRegistration.available?'available':'unavailable';
 const badge=$('webmcp-status');if(badge)badge.hidden=!webmcpRegistration.available;
}
window.addEventListener('pagehide',()=>webmcpRegistration?.dispose());
window.addEventListener('pageshow',event=>{if(event.persisted&&router)enableWebMCP();});
async function start(){try{initializeMermaid();await AvoidLib.load(new URL('./vendor/libavoid/dist/libavoid.wasm',import.meta.url).href);router=new DiagramRouter(AvoidLib.getInstance());model=emptyModel();syncSource(true);draw();loading(false);fit();files.start();await enableWebMCP();status('Ready. Import, arrange, and evolve your diagram.');}catch(e){loading(false);error(e);}}
loading(true,'Starting local engines…');start();
