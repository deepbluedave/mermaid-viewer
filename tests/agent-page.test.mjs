import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {browserDrawingSchema} from '../tools/build-agent-schema.mjs';
import {imagineExample,expandImagineShortcuts} from '../imagine-entry.mjs';
import {openDrawingEnvelope} from '../drawing-skill.mjs';

test('published agent schema matches the runtime-shaped browser schema',async()=>{
 const disk=JSON.parse(await readFile(new URL('../imagined-layout.schema.json',import.meta.url),'utf8'));
 assert.deepEqual(disk,browserDrawingSchema());
 const edge=disk.properties.diagram.properties.connections.items;
 assert.ok(!edge.required.includes('points'));
 assert.deepEqual(edge.not.required,['points','bends']);
 assert.ok(disk.properties.diagram.properties.nodes.items.properties.attributes);
});
test('icon example can submit as a single point-free layout',()=>{
 const file=imagineExample('icons');
 assert.ok(!Object.hasOwn(file.diagram.connections[0],'points'));
 const model=openDrawingEnvelope(expandImagineShortcuts(file)).model;
 assert.equal(model.nodes.length,2);
 assert.equal(model.edges[0].authoredPath.length,2);
});
test('playbook examples render without losing any required branch',async()=>{
 const {playbookExample,iconTurnProof}=await import('../drawing-playbook.mjs');
 for(const id of ['icon-turn','decision','floor']){
   const file=playbookExample(id), project=openDrawingEnvelope(expandImagineShortcuts(file));
   assert.equal(project.model.edges.length,file.diagram.connections.length);
 }
 const diagram=playbookExample('icon-turn');
 const result=expandImagineShortcuts(diagram);
 assert.deepEqual(result.diagram.connections[0].points,iconTurnProof.points);
 assert.equal(result.diagram.connections[0].target,'site');
 diagram.diagram.connections[0].bends=[iconTurnProof.wrongBend];
 assert.throws(()=>expandImagineShortcuts(diagram),/restore.*source west \(296, 652\).*target south \(120, 496\).*one-bend option is \(120, 652\)/i);
});
test('the portable Drawing Skill includes pre-render checks and actual icon maths',async()=>{
 const {repoDrawingSkill}=await import('../drawing-skill.mjs');
 assert.match(repoDrawingSkill(),/Reason on graph paper before rendering/);
 assert.match(repoDrawingSkill(),/never delete a required branch/);
 assert.match(repoDrawingSkill(),/bend \(120, 652\)/);
});

test('design references link to rendered diagrams and matching editable sources',async()=>{
 const html=await readFile(new URL('../agent.html',import.meta.url),'utf8');
 const names=['release-review','aws-multi-az','kanban-invoice-exceptions'];
 for(const name of names){
   const path='diagrams/examples/'+name,project=path+(name==='release-review'?'.imagined.json':'.mermaid-project.json');
   assert.ok(html.includes('./'+project));
   assert.ok(html.includes('src="./'+path+'.svg"'));
   assert.match(await readFile(new URL('../'+path+'.svg',import.meta.url),'utf8'),/<svg\b/);
   const parsed=JSON.parse(await readFile(new URL('../'+project,import.meta.url),'utf8'));
   assert.ok((parsed.diagram??parsed).nodes.length>3);
 }
 const data=JSON.parse(await readFile(new URL('../diagrams/examples/release-review.imagined.json',import.meta.url),'utf8'));
 const {model}=openDrawingEnvelope(data);
 const {auditRoutes}=await import('../route-audit.mjs');
 const {nodeMetrics}=await import('../core.mjs');
 const node=model.nodes.find(n=>n.id==='Agent');
 assert.equal(node.labelIcon,'studio:agent');assert.ok(nodeMetrics(node).lines.length>1);
 assert.deepEqual(auditRoutes(model,new Map(model.edges.map(e=>[e.id,e.authoredPath]))).findings,[]);
});

test('browser-free guide is discoverable and embeds a complete importable file',async()=>{
 const {browserFreeDrawingGuide,parseDrawingJSON}=await import('../drawing-skill.mjs');
 const md=await readFile(new URL('../agent.md',import.meta.url),'utf8');
 assert.equal(md,browserFreeDrawingGuide());
 const fence=String.fromCharCode(96).repeat(3);
 const embedded=md.split(fence+'json\n')[1].split('\n'+fence)[0];
 const {model}=openDrawingEnvelope(parseDrawingJSON(embedded));
 assert.equal(model.nodes[0].labelIcon,'studio:agent');
 assert.ok(model.edges.every(e=>e.authoredPath.length>=2));
 const html=await readFile(new URL('../agent.html',import.meta.url),'utf8');
 assert.match(html,/rel="alternate" type="text\/markdown" href="\.\/agent\.md"/);
 assert.match(html,/<a href="\.\/agent\.md">standalone Markdown guide<\/a>/);
});

test('standalone schema agrees with runtime, requiring points and not allowing bends',async()=>{
 const disk=JSON.parse(await readFile(new URL('../standalone-layout.schema.json',import.meta.url),'utf8'));
 assert.deepEqual(disk,browserDrawingSchema({standalone:true}));
 const edge=disk.properties.diagram.properties.connections.items;
 assert.ok(edge.required.includes('points'));
 assert.ok(!Object.hasOwn(edge.properties,'bends'));
});

test('every browser example has an identical standalone layout in the Markdown guide',async()=>{
 const {agentExample}=await import('../agent-examples.mjs');
 const html=await readFile(new URL('../agent.html',import.meta.url),'utf8');
 const md=await readFile(new URL('../agent.md',import.meta.url),'utf8');
 const ids=[...html.match(/<select id="agent-example">([\s\S]*?)<\/select>/)[1].matchAll(/<option value="([^"]+)"/g)].map(m=>m[1]);
 assert.ok(ids.length>=5);
 for(const id of ids){
   const path='diagrams/examples/agent-'+id+'.imagined.json';
   assert.ok(md.includes('https://deepbluedave.github.io/mermaid-viewer/'+path));
   const file=JSON.parse(await readFile(new URL('../'+path,import.meta.url),'utf8'));
   assert.deepEqual(file,expandImagineShortcuts(agentExample(id)));
   assert.ok(file.diagram.connections.every(e=>e.points.length>=2&&!Object.hasOwn(e,'bends')));
   assert.equal(openDrawingEnvelope(file).model.edges.length,file.diagram.connections.length);
 }
 for(const name of ['aws-multi-az','kanban-invoice-exceptions']){
   const path='diagrams/examples/'+name+'.mermaid-project.json';
   assert.ok(md.includes('https://deepbluedave.github.io/mermaid-viewer/'+path));
   assert.ok(JSON.parse(await readFile(new URL('../'+path,import.meta.url),'utf8')).nodes.length>3);
 }
});

test('optional rich text is visible only where explicitly selected',async()=>{
 const {makeRevisionContext}=await import('../drawing-skill.mjs');
 const {formattedText}=await import('../rich-text.mjs');
 const {agentExample}=await import('../agent-examples.mjs');
 const file=agentExample('canvas-text');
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
 for(const standalone of [false,true]){
   const node=browserDrawingSchema({standalone}).properties.diagram.properties.nodes.items;
   assert.equal(node.properties.showDescription.type,'boolean');
   assert.deepEqual(node.properties.textFormat.enum,['plain','markdown']);
   assert.ok(!node.required.includes('showDescription')&&!node.required.includes('textFormat'));
 }
});
