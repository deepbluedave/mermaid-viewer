import {emptyModel,validateModel} from './core.mjs?v=label-icons-1';
import {usableAuthoredPath} from './routing.mjs?v=authored-fold-1';
import {MAX_NODE_LINK_LENGTH} from './node-links.mjs';
import {MAX_ATTRIBUTES,MAX_ATTRIBUTE_NAME,MAX_ATTRIBUTE_VALUE} from './diagram-find.mjs?v=editor-five-1';
import {MAX_AUTHORED_POINTS} from './authored-path.mjs';
import {validateMarkdown} from './rich-text.mjs?v=editor-five-1';
import {repairImportedRoute} from './import-route-repair.mjs';

const shapeNames=['rectangle','rounded','diamond','circle','cylinder','stadium','hexagon','document','cloud','person','icon'];
const cardinal=['north','south','east','west'];
const obj=(properties,required)=>({type:'object',additionalProperties:false,properties,required});
const str=(maxLength=320)=>({type:'string',maxLength});
const coord={type:'number',minimum:-100000,maximum:100000};
const dim={type:'number',minimum:24,maximum:20000};
const ident={type:'string',minLength:1,maxLength:64,pattern:'^[A-Za-z_][A-Za-z0-9_-]*$'};
const hex={type:'string',pattern:'^#[0-9A-Fa-f]{6}$'};
const style={backgroundColor:hex,borderColor:hex,fontColor:hex};
const bounds={id:ident,label:str(),x:coord,y:coord,width:dim,height:dim,parentId:ident,description:str(1000),notes:str(2000),...style};
const required=['id','label','x','y','width','height'];
const attributes={type:'array',maxItems:MAX_ATTRIBUTES,items:obj({name:{...str(MAX_ATTRIBUTE_NAME),minLength:1},value:str(MAX_ATTRIBUTE_VALUE)},['name','value'])};
export const imaginedDiagramSchema=obj({
 fontSize:{type:'integer',minimum:10,maximum:48,description:'Optional diagram-wide label size in px. Defaults to 13 when omitted. Coordinates stay as authored.'},
 zones:{type:'array',maxItems:70,items:obj({...bounds,collapsible:{type:'boolean',default:false,description:'Keep this zone expanded unless explicitly set to true.'}},required)},
 nodes:{type:'array',minItems:1,maxItems:120,items:obj({...bounds,showDescription:{type:'boolean',description:'Opt in to displaying the description instead of the label on the canvas.'},textFormat:{type:'string',enum:['plain','markdown'],description:'Defaults to plain. Markdown supports bold, italic and line breaks only.'},attributes,link:{type:'string',maxLength:MAX_NODE_LINK_LENGTH,description:'Optional complete http(s) URL; opened only when the person activates the node link.'},shape:{type:'string',enum:shapeNames},icon:{type:'string',maxLength:96,pattern:'^[A-Za-z][A-Za-z0-9_-]*:[A-Za-z0-9][A-Za-z0-9_-]*$'},labelIcon:{type:'string',maxLength:96,pattern:'^[A-Za-z][A-Za-z0-9_-]*:[A-Za-z0-9][A-Za-z0-9_-]*$',description:'Optional bundled icon beside the label on a rectangle or rounded rectangle. The outline and ports stay rectangular.'},iconPosition:{type:'string',enum:['top','bottom']}},required)},
 connections:{type:'array',maxItems:200,items:obj({
   id:ident,source:ident,target:ident,label:str(180),sourceSide:{type:'string',enum:cardinal},targetSide:{type:'string',enum:cardinal},
   points:{type:'array',minItems:2,maxItems:MAX_AUTHORED_POINTS,items:obj({x:coord,y:coord},['x','y'])},
   color:hex,direction:{type:'string',enum:['forward','both','none']},style:{type:'string',enum:['normal','dashed','thick']},description:str(1000),notes:str(2000)
 },['id','source','target','sourceSide','targetSide','points'])}
},['nodes','zones','connections']);
export const imaginedTitleSchema={...str(90),minLength:1};
function check(schema,value,at){
  const fail=rule=>{throw new Error(at+': '+rule);};
  if(schema.type==='object'){
    if(!value||typeof value!=='object'||Array.isArray(value))fail('expected an object.');
    for(const k of schema.required)if(!Object.hasOwn(value,k))fail('missing '+k+'.');
    for(const k of Object.keys(value)){
      if(!Object.hasOwn(schema.properties,k))fail('unsupported field '+k+'.');
      check(schema.properties[k],value[k],at+'.'+k);
    }
  }else if(schema.type==='array'){
    if(!Array.isArray(value)||value.length<(schema.minItems??0)||value.length>schema.maxItems)fail('expected '+(schema.minItems??0)+'–'+schema.maxItems+' items.');
    value.forEach((v,i)=>check(schema.items,v,at+'['+i+']'));
  }else if(schema.type==='string'){
    if(typeof value!=='string'||value.length<(schema.minLength??0)||(schema.maxLength!==undefined&&value.length>schema.maxLength))fail('invalid text length.');
    if(schema.enum&&!schema.enum.includes(value))fail('use '+schema.enum.join(', ')+'.');
    if(schema.pattern&&!new RegExp(schema.pattern).test(value))fail('invalid format.');
  }else if(schema.type==='boolean'){
    if(typeof value!=='boolean')fail('expected a boolean.');
  }else {
    if(schema.type==='integer'&&!Number.isInteger(value))fail('expected a whole number.');
    if(!Number.isFinite(value)||value<schema.minimum||value>schema.maximum)fail('number outside the allowed range.');
  }
}
export function makeImaginedProject(title,diagram,{repairRouteEnds=false,repairMarkdownPlaceholders=false}={}){
  check(imaginedTitleSchema,title,'title');
  title=title.trim();
  if(!title||/[\u0000-\u001f\u007f]/.test(title))throw new Error('Give the new diagram a short, single-line title.');
  check(imaginedDiagramSchema,diagram,'diagram');
  for(const n of diagram.nodes)if(n.showDescription&&!n.description?.trim())throw new Error(n.id+': showDescription needs a non-empty description.');
  let repairedPlaceholders=0;
  const richText=node=>{
    if(node.textFormat!=='markdown')return node;
    const result={...node};
    for(const field of ['label',...(node.showDescription?['description']:[])]){
      try{
        if(repairMarkdownPlaceholders){
          // Accept only bare snake_case identifiers, never attributes, closing
          // tags, self-closing tags or HTML element names. Verify syntax before
          // and after adding brackets so it cannot hide other Markdown.
          const tokenPattern=/(?<!<)<([A-Za-z][A-Za-z0-9]{0,31}(?:_[A-Za-z0-9]{1,31}){1,5})>(?!>)/g;
          validateMarkdown(result[field].replace(tokenPattern,'$1'));
          result[field]=result[field].replace(tokenPattern,(_match,token)=>{
            repairedPlaceholders++;return '['+token+']';
          });
        }
        validateMarkdown(result[field]);
      }catch(err){throw new Error(node.id+'.'+field+': '+err.message);}
    }
    return result;
  };
  const m=emptyModel();m.settings.authoredLayout=true;
  if(diagram.fontSize!==undefined)m.settings.fontSize=diagram.fontSize;
  m.zones=diagram.zones.map(({collapsible,...z})=>({...z,...(collapsible===true?{}:{collapsible:false}),parentId:z.parentId??null}));
  m.nodes=diagram.nodes.map(richText).map(n=>({...n,shape:n.shape||'rounded',parentId:n.parentId??null,manualSize:{width:n.width,height:n.height}}));
  m.edges=diagram.connections.map(({points,...e})=>({label:'',style:'normal',direction:'forward',...e,routing:'orthogonal',authoredPath:points.map(p=>({...p}))}));
  const model=validateModel(m),objects=new Map([...model.nodes,...model.zones].map(n=>[n.id,n]));
  for(const o of objects.values())if(o.parentId){
    const p=objects.get(o.parentId);
    if(o.x<p.x||o.y<p.y||o.x+o.width>p.x+p.width||o.y+o.height>p.y+p.height)throw new Error(o.id+' must fit fully inside its parent '+p.id+'.');
  }
  let repairedEnds=0;
  for(const e of model.edges)if(!usableAuthoredPath(e,objects)){
    const repair=repairRouteEnds&&repairImportedRoute(e,objects,model.nodes,model.edges.filter(other=>other!==e).map(other=>other.authoredPath));
    if(!repair)throw new Error(e.id+': path must leave and enter the named sides on the actual outlines. No diagram was imported.');
    e.authoredPath=repair.path;repairedEnds+=repair.ends;
  }
  return {title,model,...(repairedEnds?{repairedEnds}:{}),...(repairedPlaceholders?{repairedPlaceholders}:{})};
}
const point=(x,y)=>({x,y});
const node=(id,label,x,y,w=160,h=64,extras={})=>({id,label,x,y,width:w,height:h,...extras});
const edge=(id,source,target,sourceSide,targetSide,points,label='')=>({id,source,target,sourceSide,targetSide,points:points.map(p=>point(...p)),label});
const examples=[
  {id:'swimlane_handoff',title:'Human intake to automated check',intent:'A short left-to-right story. Keep the policy decision separate from the human handoff.',
   diagram:{zones:[node('People','People',32,32,210,232),node('System','System',282,32,410,232)],nodes:[
      node('Intake','Submit request',57,115,160,64,{parentId:'People'}),node('Check','Check request',308,115,160,64,{parentId:'System',labelIcon:'studio:agent'}),node('Record','Record decision',505,115,160,64,{parentId:'System'})],connections:[
      edge('Send','Intake','Check','east','west',[[217,147],[308,147]]),edge('RecordResult','Check','Record','east','west',[[468,147],[505,147]])]}},
  {id:'clear_corridor',title:'Issuer route through open space',intent:'Leave via the bottom port and give the trust-zone border breathing room. The detour is the authored route, not a hint.',
   diagram:{zones:[node('Issuer','Issuer services',360,32,360,340,{borderColor:'#28616D'})],nodes:[
      node('Agent','Customer agent',56,100),node('Gateway','Identity gateway',398,100,160,64,{parentId:'Issuer'}),node('Records','Account records',525,246,160,64,{parentId:'Issuer',backgroundColor:'#DDEFF3'})],connections:[
      edge('Read','Agent','Gateway','east','west',[[216,132],[398,132]],'Read only'),
      edge('Lookup','Gateway','Records','south','west',[[478,164],[478,278],[525,278]],'Lookup')]}}
];
export function imaginedGuide(exampleId){
  if(exampleId!==undefined&&!examples.some(e=>e.id===exampleId))throw new Error('Choose an example ID returned by the guide.');
  return {version:1,coordinates:'Absolute canvas units, x right and y down. Supply entire polylines including attachment points, not routing hints.',
    rules:['Optional diagram.fontSize sets the global text size (whole number, 10–48 px). Omit it to use 13 px. Coordinates stay as authored.', 'Use short labels. Add a one-sentence description explaining the role of a key component, notes for evidence, assumptions or open questions, and searchable node attributes as {name,value} strings for facts confirmed by the brief or sources. Do not fill unknown fields by guessing.', 'Keep plain labels by default. Set showDescription: true only when a short description needs to replace a node label on canvas; keep the label as its name. Use textFormat: markdown only for meaningful emphasis (bold, italic or line breaks).', 'Use square brackets for Markdown placeholders, such as [access_token], not angle brackets.', 'Nodes can have an optional link: a complete http(s) URL that the person can open with its external-link badge.','Decide what the reader should see first; place all boxes and zones before drawing paths.',
      'Zones stay expanded by default. Set zone.collapsible: true only when it helps readers fold a self-contained section.',
      'Use generous dimensions and leave space for labels and boundary captions; fit children inside parents.',
      'Keep the same identifiers and endpoints if revising an existing diagram. Studio validates structure, not the intended meaning.',
      'Read get_diagram for expectedRevision, then call submit_llm_imagined_diagram with a title and diagram. It opens a separate unsaved tab; the old tab stays untouched.',
      'Inspect the result with export_diagram (SVG) or check_route_readability if it helps. Submit a different draft only if needed.'],
    examples:structuredClone(exampleId?examples.filter(e=>e.id===exampleId):examples)};
}
