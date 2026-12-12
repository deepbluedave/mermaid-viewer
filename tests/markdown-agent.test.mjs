import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {standaloneDrawingSchema} from '../tools/build-agent-schema.mjs';
import {browserFreeDrawingExamples,browserFreeDrawingGuide,repoDrawingSkill,parseDrawingJSON,openDrawingEnvelope,portableExample,makeRevisionContext} from '../drawing-skill.mjs';
import {iconTurnProof} from '../drawing-playbook.mjs';

const load=(path)=>readFile(new URL('../'+path,import.meta.url),'utf8');
const parse=async(path)=>JSON.parse(await load(path));
const pageBase='https://deepbluedave.github.io/mermaid-viewer/';

test('the only browser-agent entry point redirects to the Markdown guide',async()=>{
 const html=await load('agent.html'),viewer=await load('viewer.html'),controls=await load('controls.mjs');
 assert.match(html,/http-equiv="refresh" content="0; url=\.\/agent\.md"/);
 assert.doesNotMatch(html,/<(?:form|iframe|script)\b/);
 assert.match(viewer,/rel="alternate" type="text\/markdown" href="\.\/agent\.md"/);
 assert.doesNotMatch(viewer,/id="(?:imagine-dialog|btn-imagine|drawing-skill-import)"/);
 assert.doesNotMatch(controls,/open-imagined/);
});

test('Markdown describes a coordinate medium and embeds a complete layout',async()=>{
 const md=await load('agent.md');
 assert.equal(md,browserFreeDrawingGuide());
 const refs=await load('agent-examples.md');
 assert.equal(refs,browserFreeDrawingExamples());
 assert.ok(md.includes(pageBase+'agent-examples.md'));
 assert.ok(md.indexOf('Decide what the reader should understand')<md.indexOf('## Think on graph paper'));
 assert.doesNotMatch(md,/^(`{3})(?:js|javascript)b/m);
 for(const guide of [md,repoDrawingSkill()]){
   assert.match(guide,/Think on graph paper/);
   assert.match(guide,/editable geometry, not an image/);
   assert.match(guide,/Change what serves the request and leave the rest alone/i);
   assert.match(guide,/use it as a final visual check, not as a layout loop/);
   assert.match(guide,/File → Open…/);
   assert.doesNotMatch(guide,/## Compose the story before placing boxes|Imagine a diagram → Icons/);
 }
 assert.doesNotMatch(md,/agent\.html|Open Imagined Layout|browser form/);
 const fence=String.fromCharCode(96).repeat(3);
 const file=parseDrawingJSON(md.split(fence+'json\n')[1].split('\n'+fence)[0]);
 const {model}=openDrawingEnvelope(file);
 assert.equal(model.nodes[0].labelIcon,'studio:agent');
 assert.ok(model.edges.every(e=>e.authoredPath.length>=2));
 const moved=structuredClone(file);
 moved.diagram.nodes.find(n=>n.id==='Gateway').x=438;
 moved.diagram.connections.find(c=>c.id==='Read').points.at(-1).x=438;
 const revised=openDrawingEnvelope(moved).model;
 assert.equal(revised.nodes.find(n=>n.id==='Gateway').x,438);
 assert.deepEqual(revised.edges.find(e=>e.id==='Lookup'),model.edges.find(e=>e.id==='Lookup'));
 assert.deepEqual(revised.edges.find(e=>e.id==='Read').authoredPath.at(-1),{x:438,y:132});

});

test('every portable example is linked and imports without browser shortcuts',async()=>{
 const md=await load('agent-examples.md');
 const paths=(await readdir(new URL('../diagrams/examples/',import.meta.url))).filter(s=>s.endsWith('.imagined.json'));
 assert.ok(paths.length>=7);
 const {iconCatalog}=await import('../icons.mjs');
 const refs=new Set((await iconCatalog()).flatMap(p=>p.names.map(n=>p.prefix+':'+n)));
 for(const name of paths){
   const path='diagrams/examples/'+name;
   assert.ok(md.includes(pageBase+path),name);
   const file=await parse(path),{model}=openDrawingEnvelope(file);
   assert.ok(file.diagram.connections.every(e=>e.points.length>=2&&!Object.hasOwn(e,'bends')));
   assert.equal(model.edges.length,file.diagram.connections.length);
   for(const n of model.nodes)for(const ref of [n.icon,n.labelIcon].filter(Boolean))assert.ok(refs.has(ref),ref);
   if(name==='agent-icon-turn.imagined.json')assert.deepEqual(model.edges[0].authoredPath,iconTurnProof.points);
 }
 for(const name of ['aws-multi-az','kanban-invoice-exceptions']){
   const path='diagrams/examples/'+name;
   assert.ok(md.includes(pageBase+path+'.mermaid-project.json'));
   assert.ok(md.includes(pageBase+path+'.svg'));
   assert.ok((await parse(path+'.mermaid-project.json')).nodes.length>3);
 }
 const path='diagrams/examples/release-review';
 const {model}=openDrawingEnvelope(await parse(path+'.imagined.json'));
 const {nodeMetrics}=await import('../core.mjs');
 const {auditRoutes}=await import('../route-audit.mjs');
 assert.ok(nodeMetrics(model.nodes.find(n=>n.id==='Agent')).lines.length>1);
 assert.deepEqual(auditRoutes(model,new Map(model.edges.map(e=>[e.id,e.authoredPath]))).findings,[]);
});

test('a local edit changes only the intended node and route endpoint',async()=>{
 const file=await parse('diagrams/examples/agent-label-icons.imagined.json');
 const before=openDrawingEnvelope(file).model;
 file.diagram.nodes[1].x+=40;
 file.diagram.connections[0].points.at(-1).x+=40;
 const after=openDrawingEnvelope(file).model;
 assert.deepEqual(after.nodes[0],before.nodes[0]);
 assert.equal(after.nodes[1].x,before.nodes[1].x+40);
 assert.deepEqual(after.edges[0].authoredPath,[before.edges[0].authoredPath[0],{...before.edges[0].authoredPath[1],x:before.edges[0].authoredPath[1].x+40}]);
});

test('standalone schema matches the importer and requires exact points',async()=>{
 const schema=await parse('standalone-layout.schema.json');
 assert.deepEqual(schema,standaloneDrawingSchema());
 const edge=schema.properties.diagram.properties.connections.items;
 assert.ok(edge.required.includes('points'));
 assert.ok(!Object.hasOwn(edge.properties,'bends'));
});

test('optional rich text is visible only where explicitly selected',async()=>{
 const {makeRevisionContext}=await import('../drawing-skill.mjs');
 const {formattedText}=await import('../rich-text.mjs');
 const file=JSON.parse(await readFile(new URL('../diagrams/examples/agent-canvas-text.imagined.json',import.meta.url),'utf8'));
 const {model}=openDrawingEnvelope(file);
 const [draft,approval,published]=model.nodes;
 assert.equal(formattedText(draft).text,draft.label);
 assert.equal(formattedText(published).text,published.label);
 assert.equal(approval.label,'Approval rule');
 const visible=formattedText(approval);
 assert.match(visible.text,/^Approval required\nA separate reviewer/);
 assert.ok(visible.runs.some(r=>r.bold&&r.text==='Approval required'));
 assert.ok(visible.runs.some(r=>r.italic&&r.text==='A separate reviewer'));
 const hidden=makeRevisionContext(model);
 assert.equal(hidden.portable.diagram.nodes[1].description,undefined);
 assert.equal(hidden.portable.diagram.nodes[1].showDescription,undefined);
 assert.equal(hidden.portable.diagram.nodes[1].textFormat,undefined);
 const restored=openDrawingEnvelope(hidden.portable,()=>hidden.mapping).model;
 assert.equal(formattedText(restored.nodes[1]).text,visible.text);
 const shared=makeRevisionContext(model,{labels:true,notes:true});
 assert.equal(shared.portable.diagram.nodes[1].showDescription,true);
 assert.equal(shared.portable.diagram.nodes[1].textFormat,'markdown');
 const build=change=>{const f=structuredClone(file);Object.assign(f.diagram.nodes[1],change);return openDrawingEnvelope(f);};
 assert.throws(()=>build({showDescription:'true'}),/expected a boolean/);
 assert.throws(()=>build({showDescription:true,description:'  '}),/needs a non-empty description/);
 assert.throws(()=>build({textFormat:'html'}),/use plain, markdown/);
 assert.throws(()=>build({description:'[Unrelated link](https://example.com)'}),/Markdown supports bold, italic and line breaks only/);
 assert.equal(formattedText(build({showDescription:false}).model.nodes[1]).text,'Approval rule');
 {
   const node=standaloneDrawingSchema().properties.diagram.properties.nodes.items;
   assert.equal(node.properties.showDescription.type,'boolean');
   assert.deepEqual(node.properties.textFormat.enum,['plain','markdown']);
   assert.ok(!node.required.includes('showDescription')&&!node.required.includes('textFormat'));
 }
});

test('SABSA reference is a generic native project with a readable decision matrix',async()=>{
 const path='diagrams/examples/sabsa-card-agent.mermaid-project.json';
 const md=await load('agent-examples.md'),raw=await load(path);
 assert.ok(md.includes(pageBase+path));
 assert.doesNotMatch(raw,/\bAmex\b|American Express|aexp\.com/i);
 const {validateModel}=await import('../core.mjs');
 const model=validateModel(JSON.parse(raw));
 assert.equal(model.settings.fontSize,19);
 const layers=['Contextual','Conceptual','Logical','Physical','Component','Management'];
 const questions=['WHAT','WHY','HOW','WHO','WHERE','WHEN'];
 for(const layer of layers)for(const question of questions){
  const cell=model.nodes.find(n=>n.id===layer+'_'+question);
  assert.ok(cell?.label.includes('\n')&&cell.description&&cell.notes,layer+'_'+question);
 }
 for(const id of ['Grant','Revoke','Evidence','Writes'])assert.ok(model.nodes.some(n=>n.id===id),id);
});

test('optional standalone font size survives import and revision without changing geometry',()=>{
 const doc=portableExample(),before=openDrawingEnvelope(doc).model;
 assert.equal(before.settings.fontSize,13);
 const font=standaloneDrawingSchema().properties.diagram.properties.fontSize;
 assert.equal(font.type,'integer');
 assert.equal(font.minimum,10);assert.equal(font.maximum,48);
 for(const invalid of [9,49,19.5,'19',null])assert.throws(()=>openDrawingEnvelope({...doc,diagram:{...doc.diagram,fontSize:invalid}}),/diagram.fontSize/);
 const after=openDrawingEnvelope({...doc,diagram:{...doc.diagram,fontSize:19}}).model;
 assert.equal(after.settings.fontSize,19);
 assert.deepEqual(after.nodes,before.nodes);
 assert.deepEqual(after.edges,before.edges);
 assert.deepEqual(after.zones,before.zones);
 const {portable,mapping}=makeRevisionContext(after);
 assert.equal(portable.diagram.fontSize,19);
 assert.equal(openDrawingEnvelope(portable,()=>mapping).model.settings.fontSize,19);
});

test('worked Kanban board uses editable columns and makes blocked work visible',async()=>{
 const path='diagrams/examples/kanban-museum-release.mermaid-project.json';
 const md=await load('agent-examples.md'),{validateModel}=await import('../core.mjs');
 const graph=validateModel(await parse(path));
 assert.ok(md.includes(pageBase+path));
 assert.ok(md.includes(pageBase+'diagrams/examples/kanban-museum-release.svg'));
 assert.match(await load('diagrams/examples/kanban-museum-release.svg'),/<svg\b/);
 assert.equal(graph.settings.fontSize,17);
 assert.deepEqual(graph.zones.map(x=>x.id),['Backlog','Ready','Build','EvidenceCheck','Checks','Review','Publishing','Released']);
 const byId=new Map(graph.nodes.map(node=>[node.id,node]));
 assert.equal(byId.get('Task09').parentId,'Build');
 assert.match(byId.get('Task09').label,/Blocked: licence not confirmed/);
 assert.match(byId.get('BuildOwner').label,/No board limit/);
 for(const [stage,count] of [['Ready',2],['Build',2],['EvidenceCheck',1],['Checks',1],['Review',1],['Publishing',1],['Released',2]]){
  const cards=graph.nodes.filter(n=>n.parentId===stage&&n.id.startsWith('Task'));
  assert.equal(cards.length,count);
  assert.ok(cards.every(n=>n.notes&&n.attributes?.length));
 }
 assert.match(byId.get('Policy').label,/free human slots/);
 assert.match(byId.get('Evidence').label,/verified live/);
});

test('Kanban board and workflow share stages but distinguish instance cards from policy',async()=>{
 const prefix='diagrams/examples/kanban-museum-release',md=await load('agent-examples.md'),{validateModel}=await import('../core.mjs');
 const board=validateModel(await parse(prefix+'.mermaid-project.json'));
 const design=validateModel(await parse(prefix+'-process.mermaid-project.json'));
 assert.deepEqual(design.zones.map(x=>x.id),board.zones.map(x=>x.id));
 assert.ok(md.includes(pageBase+prefix+'-process.mermaid-project.json'));
 assert.ok(md.includes(pageBase+prefix+'-process.svg'));
 assert.match(await load(prefix+'-process.svg'),/<svg\b/);
 for(const [stage,role] of [['Backlog','HUMAN'],['Ready','HUMAN'],['Build','AGENT'],['EvidenceCheck','AGENT'],['Checks','SYSTEM'],['Review','HUMAN'],['Publishing','SYSTEM'],['Released','SYSTEM']]){
  const footer=board.nodes.find(n=>n.id===stage+'Gate');
  assert.equal(footer.shape,'rectangle');
  const header=board.nodes.find(n=>n.id===stage+'Owner');
  const body=board.zones.find(z=>z.id===stage).backgroundColor;
  const light=hex=>hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
    .map((c,i)=>(c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4)*[.2126,.7152,.0722][i]).reduce((a,b)=>a+b,0);
  for (const band of [header,footer]) {
   assert.equal(band.shape,'rectangle');
   assert.equal(band.borderColor,band.backgroundColor);
   assert.ok((light(body)+.05)/(light(band.backgroundColor)+.05)>=3,band.id+' is distinct from the card area');
   assert.ok((light(band.fontColor)+.05)/(light(band.backgroundColor)+.05)>=4.5,band.id+' text contrast');
  }
  const actor=design.nodes.find(n=>n.id===stage+'Owner');
  assert.ok(actor.label.includes(role)&&actor.labelIcon&&actor.notes);
  for(const key of ['In','Action','Out'])assert.ok(design.nodes.some(n=>n.id===stage+key&&n.parentId===stage));
 }
 assert.match(design.nodes.find(n=>n.id==='BuildOwner').notes,/cannot clear image rights, approve copy or publish/);
 assert.match(design.nodes.find(n=>n.id==='ReleasedOwner').notes,/Do not mark Released/);
 assert.equal(design.nodes.filter(n=>n.id.startsWith('Task')).length,0);
 assert.equal(design.nodes.filter(n=>n.attributes?.some(a=>a.name==='Actor'&&a.value==='AGENT')).length,2);
 for(const [graph,ids] of [[board,['Title','Signal','Policy','Evidence']],[design,['DesignTitle','DesignPrinciple','DesignReturn','DesignFailure']]])
  for(const id of ids)assert.equal(graph.nodes.find(x=>x.id===id).shape,'rectangle');

});

test('human Kanban capacity uses dashed empty slots without limiting agents or systems',async()=>{
 const stem='diagrams/examples/kanban-museum-release';
 const board=await parse(stem+'.mermaid-project.json');
 const design=await parse(stem+'-process.mermaid-project.json');
 const lookup=(data,id)=>data.nodes.find(n=>n.id===id);
 for(const [stage,used,cap] of [['Backlog',1,2],['Ready',2,3],['Review',1,1]]){
  assert.ok(lookup(board,stage+'Owner').label.includes(used+' of '+cap+' slots used'));
  const cards=board.nodes.filter(n=>n.parentId===stage&&n.id.startsWith('Task'));
  assert.equal(cards.length,used);
  const slots=board.nodes.filter(n=>n.parentId===stage&&n.label==='Open slot');
  assert.equal(slots.length,cap-used);assert.ok(slots.every(n=>n.borderStyle==='dashed'));
  assert.match(lookup(design,stage+'Owner').label,new RegExp(String(cap)));
 }
 for(const stage of ['Build','EvidenceCheck','Checks','Publishing','Released']){
  if(stage!=='Released')assert.match(lookup(board,stage+'Owner').label,/No board limit/);
  assert.ok(!board.nodes.some(n=>n.parentId===stage&&n.label==='Open slot'));
 }
 assert.match(lookup(board,'Signal').label,/Review is full/);
 assert.match(lookup(design,'ChecksOut').label,/wait for the Review slot/);
});

test('agentic threat exemplar separates scenarios, controls, tools, and evidence',async()=>{
 const stem='diagrams/examples/agentic-threat-control-matrix';
 const md=await load('agent-examples.md'),{validateModel}=await import('../core.mjs');
 const model=validateModel(await parse(stem+'.mermaid-project.json')),byId=new Map(model.nodes.map(n=>[n.id,n]));
 assert.ok(md.includes(pageBase+stem+'.mermaid-project.json'));
 assert.match(await load(stem+'.svg'),/<svg\b/);
 for(let i=1;i<=6;i++){
  const id='T0'+i;
  assert.ok(byId.get(id+'Threat').attributes.some(a=>a.name==='Scenario'&&a.value===id));
  for(let line=1;line<=[2,4,2,3,4,1][i-1];line++){
   const triplet=['Control','Tool','Gap'].map(kind=>byId.get(id+kind+line));
   assert.ok(triplet.every(n=>n?.attributes?.some(a=>a.name==='Control line'&&a.value===i+'.'+line)));
   assert.ok(triplet.every(n=>n.y===triplet[0].y));
  }
 }
 assert.equal(model.settings.fontSize,15);
 assert.equal(model.nodes.filter(n=>n.link).length,7);
 assert.equal(model.edges.length,0);
 assert.match(byId.get('T05Threat').label,/After an outage/);
 assert.match(byId.get('T03Threat').label,/Ask for one payment/);
 assert.equal(model.nodes.filter(n=>n.label.startsWith('**OPEN GAP')).length,5);
 assert.match(byId.get('T02Map2').link,/atlas\.mitre\.org/);
 assert.match(byId.get('T04Tool2').label,/No provider retention\/deletion control evidenced/);
 assert.match(byId.get('T05Gap3').label,/OPEN GAP/);
 assert.ok(!byId.get('T05Map1').link&&!byId.get('T06Map1').link);
});

test('AWS order intake exemplar links editable geometry and uses icons beside the labels',async()=>{
 const stem='diagrams/examples/aws-event-driven-order-intake';
 const md=await load('agent-examples.md'),{validateModel}=await import('../core.mjs');
 const model=validateModel(await parse(stem+'.mermaid-project.json'));
 const svg=await load(stem+'.svg');
 assert.ok(md.includes(pageBase+stem+'.mermaid-project.json'));
 assert.ok(md.includes(pageBase+stem+'.svg'));
 assert.match(svg,/<svg\b/);
 assert.equal(model.nodes.filter(n=>n.labelIcon).length,17);
 assert.ok(!model.nodes.some(n=>n.shape==='icon'));
 assert.equal(model.edges.filter(e=>e.source==='Bus').length,2);
 assert.ok(model.nodes.find(n=>n.id==='Title').link.startsWith('https://docs.aws.amazon.com/'));
});

test('LangGraph exemplar separates specialist reviews from approval and writing',async()=>{
 const stem='diagrams/examples/langgraph-supplier-review';
 const md=await load('agent-examples.md'),{validateModel}=await import('../core.mjs');
 const model=validateModel(await parse(stem+'.mermaid-project.json'));
 const svg=await load(stem+'.svg');
 assert.ok(md.includes(pageBase+stem+'.mermaid-project.json'));
 assert.ok(md.includes(pageBase+stem+'.svg'));
 assert.match(svg,/<svg\b/);
 assert.equal(model.edges.filter(e=>e.source==='Route').length,3);
 assert.equal(model.edges.filter(e=>e.target==='Join').length,3);
 assert.equal(model.edges.filter(e=>e.target==='Write').length,1);
 assert.ok(model.edges.find(e=>e.source==='Gate'&&e.target==='Write'));
 const write=model.nodes.find(n=>n.id==='Write');
 assert.equal(write.manualSize.width,150);
 assert.equal(model.edges.find(e=>e.source==='Write').authoredPath[0].x,write.x+write.width);
 assert.ok(!model.nodes.some(n=>n.labelIcon?.includes('aws-')));
});
