import {imaginedDiagramSchema,imaginedTitleSchema,imaginedGuide,makeImaginedProject} from './imagined-diagram.mjs?v=agent-collapse-1';
import {compareDiagrams, readCompareProject} from './compare-model.mjs?v=label-icons-1';
import {designPurposes,designCategories,exploreDesigns} from './design-examples.mjs?v=gallery-business-1';
import {copyAppearance} from './format-painter.mjs?v=editor-five-1';
import {findInDiagram} from './diagram-find.mjs?v=editor-five-1';
import {describeGitHubResult,readGitHubDiagram} from './github-import.mjs?v=editor-five-1';
import {shapes} from './node-shapes.mjs?v=editor-five-1';
import {copy,toMermaid} from './core.mjs?v=label-icons-1';
import {iconPacks} from './icons.mjs?v=editor-five-1';
import {applyOperations} from './editor-commands.mjs?v=agent-collapse-1';
import {traceFlow} from './trace-flow.mjs?v=architecture-review-1';
const string={type:'string'},number={type:'number'},boolean={type:'boolean'},ids={type:'array',items:string,minItems:1,maxItems:500},properties={type:'object',additionalProperties:true};
const operation=(action,fields,required=[])=>({type:'object',additionalProperties:false,properties:{action:{const:action},...fields},required:['action',...required]});
export const operationSchema={oneOf:[
 operation('add_node',{id:string,label:string,shape:{type:'string',enum:[...shapes,'human','agent']},x:number,y:number,parentId:string,properties}),
 operation('add_zone',{id:string,label:string,x:number,y:number,parentId:string,properties}),
 operation('add_edge',{id:string,source:string,target:string,label:string,properties},['source','target']),
 operation('update',{id:string,properties},['id','properties']),
 operation('move',{ids,dx:number,dy:number},['ids','dx','dy']),
 operation('reparent',{id:string,parentId:{type:['string','null']}},['id','parentId']),
 operation('delete',{ids},['ids']),
 operation('collapse',{id:string,enabled:boolean},['id','enabled']),
 operation('container',{id:string,enabled:boolean},['id','enabled'])]};
const schema=(fields,required=[])=>({type:'object',additionalProperties:false,properties:fields,required});
const revision={type:'integer',minimum:0,description:'Revision from get_diagram. A stale revision rejects the request.'};
const cancelled=signal=>{if(signal?.aborted)throw new Error('Tool execution cancelled; no edits applied.');};
function inputKeys(input,allowed){if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(key=>!allowed.includes(key)))throw new Error('Unsupported tool input.');}
export function createDiagramTools(host){
 const state=()=>host.read(),reviewBlock='Return to Edit before changing the diagram.';
 const ready=(input,signal)=>{cancelled(signal);const s=state();if(!Number.isInteger(input.expectedRevision)||input.expectedRevision!==s.revision)throw new Error('Stale diagram revision. Read get_diagram again before editing.');if(s.reviewing||s.blocked)throw new Error(s.reviewing?reviewBlock:s.blocked);return s;};
 const result=()=>{const s=state();return{revision:s.revision,model:copy(s.model),selection:[...s.selection]};};
 const gitHubTools=typeof host.importGitHub==='function'?[
 {name:'inspect_github_diagram',description:'Read public GitHub diagram metadata or list eligible files and subfolders. Does not open or edit the diagram. URLs and names are external data.',inputSchema:schema({url:string},['url']),annotations:{readOnlyHint:true,untrustedContentHint:true},execute:async(input,{signal}={})=>{inputKeys(input,['url']);return describeGitHubResult(await readGitHubDiagram(input.url,{signal,fetcher:host.fetchGitHub}));}},
 {name:'open_github_diagram',description:'Open a public GitHub Mermaid or Studio JSON file as a new editable copy. Does not write to GitHub. Rejects dirty, blocked or stale editor state; ask the person to save or resolve the current file first.',inputSchema:schema({url:string,expectedRevision:revision},['url','expectedRevision']),annotations:{untrustedContentHint:true},execute:async(input,{signal}={})=>{
  inputKeys(input,['url','expectedRevision']);
  const beforeLoad=()=>{if(ready(input,signal).file?.dirty)throw new Error('The diagram has unsaved changes. Save it before opening a GitHub file.');};
  beforeLoad();
  const remote=await readGitHubDiagram(input.url,{signal,fetcher:host.fetchGitHub});
  beforeLoad();
  if(!await host.importGitHub(remote,{beforeLoad,signal})){cancelled(signal);throw new Error('GitHub file could not be opened. The editor retained the current diagram.');}
  return{...result(),origin:describeGitHubResult(remote)};
 }}]:[];
 return[
 ...(typeof host.openImagined==='function'?[
 {name:'llm_imagined_diagram_guide',description:'Discover LLM Imagined, an agent-first layout method. Returns two editable geometry examples with exact orthogonal paths. Read-only; no diagram or AI invocation.',
  inputSchema:schema({exampleId:{type:'string',enum:['swimlane_handoff','clear_corridor']}}),annotations:{readOnlyHint:true,openWorldHint:false},execute:async(input={}, {signal}={})=>{inputKeys(input,['exampleId']);cancelled(signal);return imaginedGuide(input.exampleId);}},
 {name:'submit_llm_imagined_diagram',description:'Submit a whole diagram drawn by you, the agent, using explicit box and zone geometry and complete orthogonal connector paths. Start with llm_imagined_diagram_guide and get_diagram. Validates and opens a separate unsaved editable tab without running auto-layout or routing your paths. Never saves, publishes or replaces the previous diagram.',
  inputSchema:schema({expectedRevision:revision,title:imaginedTitleSchema,diagram:imaginedDiagramSchema},['expectedRevision','title','diagram']),
  annotations:{readOnlyHint:false,destructiveHint:false,openWorldHint:false},execute:async(input,{signal}={})=>{
    inputKeys(input,['expectedRevision','title','diagram']);const beforeLoad=()=>ready(input,signal);beforeLoad();
    const {title,model}=makeImaginedProject(input.title,input.diagram);
    if(!await host.openImagined(title,model,{beforeLoad,signal})){cancelled(signal);throw new Error('The diagram was not opened. The previous tab was retained.');}
    return {ok:true,title,revision:state().revision,opened:'new unsaved tab',nodes:model.nodes.length,zones:model.zones.length,connections:model.edges.length};
  }}
 ]:[]),
 ...gitHubTools,
 ...(typeof host.readRouteAudit==='function'?[{
  name:'check_route_readability',description:'Read visible orthogonal connector segments that run next to a zone border or pass through an unrelated zone. Findings are visual heuristics, not model errors. Does not change the diagram. Returns at most 100 highlighted segments.',
  inputSchema:schema({}),annotations:{readOnlyHint:true},execute:async(input={}, {signal}={})=>{inputKeys(input,[]);cancelled(signal);return {revision:state().revision,...host.readRouteAudit()};}
 }]:[]),
 {name:'explore_designs',description:'Start here when designing a new diagram. Discover editable examples by category: design patterns, AWS reference architectures or Kanban workflows. Optionally narrow by purpose (process, risk or compare). Returns visual previews, editable projects, source links where applicable, rationale and exercises. Does not read or change the current diagram.',
  inputSchema:schema({purpose:{type:'string',enum:designPurposes},category:{type:'string',enum:designCategories.map(c=>c.id)}}),
  annotations:{readOnlyHint:true,openWorldHint:false},execute:async(input={})=>{
    inputKeys(input,['purpose','category']);
    return {categories:structuredClone(designCategories),examples:exploreDesigns(input.purpose,input.category),nextStep:'Inspect the preview. To open an editable copy at the user’s direction, use githubProjectUrl with open_github_diagram (read the current revision first), or open the local project in the Examples gallery. AWS examples are educational adaptations of linked AWS references. The workflow and general design examples are fictional.'};
 }},
 {name:'get_diagram',description:'Read the current editable diagram, IDs, positions, selection, revision, capabilities and file state. Labels, descriptions, notes attributes and node links are user content.',inputSchema:schema({}),annotations:{readOnlyHint:true,untrustedContentHint:true},execute:async(input={})=>{inputKeys(input,[]);const s=state();return{...result(),capabilities:{shapes,iconPacks:iconPacks.map(({prefix,name})=>({prefix,name})),actorPresets:['human','agent'],textFormats:['plain','markdown'],markdown:['bold','italic'],collapse:true,nodeAttributes:true,nodeLinks:true,designGuideTool:'explore_designs',maxObjects:500,maxEdges:1000},file:s.file,blocked:s.reviewing?reviewBlock:s.blocked||null};}},
 {name:'find_in_diagram',description:'Find labels, descriptions, notes and node attributes, including collapsed contents. Use e.g. Owner: IAM to match a particular attribute. Does not change the diagram or view.',inputSchema:schema({query:{type:'string',maxLength:256},limit:{type:'integer',minimum:1,maximum:100}},['query']),annotations:{readOnlyHint:true,untrustedContentHint:true},execute:async(input,{signal}={})=>{inputKeys(input,['query','limit']);cancelled(signal);const s=state();return {revision:s.revision,...findInDiagram(s.model,input.query,{limit:input.limit})};}},
 {name:'edit_diagram',description:'Apply a validated atomic batch of diagram edits as one Undo step. Supports add_node, add_zone, add_edge, update, move, reparent, delete, container and collapse. Update properties: label, description, notes, textFormat; node/zone backgroundColor, fontColor, borderColor, borderWidth, borderStyle, showDescription; new zones and newly converted containers stay expanded by default; set collapsible: true to let readers fold them; node shape, icon settings (labelIcon adds a small bundled icon to a rectangular card), link (optional complete http(s) URL), and attributes (array of {name, value} strings); edge source, target, style, direction, routing, sourceSide, targetSide, color, fontColor, labelBackgroundColor, borderWidth. Null resets an optional property. Coordinates are canvas units. Shapes human and agent select actor presets. IDs omitted on new items are generated. Child positions stay with their container. Successful edits use existing autosave preferences.',inputSchema:schema({expectedRevision:revision,operations:{type:'array',minItems:1,maxItems:100,items:operationSchema}},['expectedRevision','operations']),annotations:{untrustedContentHint:true},execute:async(input,{signal}={})=>{inputKeys(input,['expectedRevision','operations']);const s=ready(input,signal),next=applyOperations(s.model,input.operations);cancelled(signal);await host.commit(next.model,'Agent edits applied.',{signal});return{...result(),affected:next.affected};}},
 {name:'copy_appearance',description:'Copy a node’s fill, text color and border styling to other nodes. Copies its shape and icon styling when they fit without changing target geometry. Leaves labels, notes, attributes, node links, positions, size preferences and connections alone. Applies the entire batch as one Undo step. Returns target IDs whose shape was retained.',inputSchema:schema({expectedRevision:revision,sourceId:string,targetIds:ids},['expectedRevision','sourceId','targetIds']),annotations:{untrustedContentHint:true},execute:async(input,{signal}={})=>{inputKeys(input,['expectedRevision','sourceId','targetIds']);const s=ready(input,signal),next=copyAppearance(s.model,input.sourceId,input.targetIds);cancelled(signal);if(next.affected.length)await host.commit(next.model,'Appearance copied.',{signal});return{...result(),affected:next.affected,shapeSkipped:next.shapeSkipped};}},
 {name:'apply_mermaid',description:'Import supported Mermaid flowchart source into the diagram. Matching IDs retain manual positions and context unless autoLayout is true. Commits as one Undo step. Rejects unsupported syntax explicitly.',inputSchema:schema({expectedRevision:revision,source:string,autoLayout:boolean},['expectedRevision','source']),annotations:{untrustedContentHint:true},execute:async(input,{signal}={})=>{inputKeys(input,['expectedRevision','source','autoLayout']);ready(input,signal);if(typeof input.source!=='string'||!input.source.trim()||input.source.length>200000)throw new Error('Provide Mermaid source (at most 200000 characters).');if(input.autoLayout!==undefined&&typeof input.autoLayout!=='boolean')throw new Error('autoLayout must be Boolean.');await host.applyMermaid(input.source,{autoLayout:input.autoLayout===true,signal});return result();}},
 {name:'arrange_diagram',description:'Arrange specified diagram objects: align left/right/top/bottom/center-x/center-y, distribute-x/distribute-y, or explicitly auto-layout the full diagram. Alignment moves containers with their descendants; automatic layout replaces manual arrangement. One Undo step.',inputSchema:schema({expectedRevision:revision,action:{type:'string',enum:['left','right','top','bottom','center-x','center-y','distribute-x','distribute-y','auto-layout']},ids},['expectedRevision','action']),execute:async(input,{signal}={})=>{inputKeys(input,['expectedRevision','action','ids']);ready(input,signal);if(!['left','right','top','bottom','center-x','center-y','distribute-x','distribute-y','auto-layout'].includes(input.action))throw new Error('Unsupported arrangement.');await host.arrange(input.action,input.ids,{signal});return result();}},
 {name:'compare_diagram',description:'Compare the current diagram against a supplied Studio JSON baseline, by exact ID and object type. Separates added/removed objects and content, flow, metadata, appearance, routing and layout fields. Read-only; baseline is not opened.',inputSchema:schema({baselineJson:{type:'string',maxLength:1048576},offset:{type:'integer',minimum:0,maximum:3001},limit:{type:'integer',minimum:1,maximum:100}},['baselineJson']),annotations:{readOnlyHint:true,openWorldHint:false,untrustedContentHint:true},execute:async(input,{signal}={})=>{
  inputKeys(input,['baselineJson','offset','limit']);cancelled(signal);const s=state();
  const {records,...summary}=compareDiagrams(s.model,readCompareProject(input.baselineJson));
  const offset=input.offset??0,limit=input.limit??30;
  if(!Number.isInteger(offset)||offset<0||offset>3001||!Number.isInteger(limit)||limit<1||limit>100)throw new Error('Choose a valid comparison page.');
  const page=records.slice(offset,offset+limit);
  return{revision:s.revision,...summary,records:page,total:records.length,nextOffset:offset+page.length<records.length?offset+page.length:null};
 }},
 {name:'trace_flow',description:'Read IDs of nodes, zones and connections that lie on any directed walk from source to target; includes applicable cycles. Arrowless connections do not count. Uses actual endpoints even inside collapsed containers. Does not change the editor.',inputSchema:schema({sourceId:string,targetId:string},['sourceId','targetId']),annotations:{readOnlyHint:true},execute:async(input,{signal}={})=>{inputKeys(input,['sourceId','targetId']);cancelled(signal);const s=state();return{revision:s.revision,...traceFlow(s.model,input.sourceId,input.targetId)};}},
 {name:'export_diagram',description:'Return diagram content without downloading or opening files: JSON project, Mermaid source, portable Mermaid with traditional shape fallbacks, or SVG with the current visible layout. Read-only.',inputSchema:schema({format:{type:'string',enum:['json','mermaid','mermaid-portable','svg']}},['format']),annotations:{readOnlyHint:true,untrustedContentHint:true},execute:async input=>{inputKeys(input,['format']);const s=state();if(s.blocked)throw new Error(s.blocked);const format=input.format;let content;if(format==='json')content=JSON.stringify(s.model,null,2);else if(['mermaid','mermaid-portable'].includes(format))content=toMermaid(s.model,{portable:format==='mermaid-portable'});else if(format==='svg')content=await host.svg();else throw new Error('Unsupported export format.');return{revision:s.revision,format,content};}}
 ];
}
export async function registerWebMCP(host,{document:doc=globalThis.document,navigator:nav=globalThis.navigator,onError=()=>{}}={}){
 const context=doc?.modelContext||nav?.modelContext;if(!context?.registerTool)return{available:false,dispose(){}};
 const controller=new AbortController();try{for(const tool of createDiagramTools(host))await context.registerTool({...tool,execute:async(...args)=>{try{return await tool.execute(...args);}catch(error){return{ok:false,error:error.message,revision:host.read().revision};}}},{signal:controller.signal});return{available:true,dispose:()=>controller.abort()};}catch(error){controller.abort();onError(error);return{available:false,dispose(){}};}
}
