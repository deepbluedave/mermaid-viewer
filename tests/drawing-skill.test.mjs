import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {copyDrawingSkill,openDrawingEnvelope,parseDrawingJSON,portableExample,describeSourceCoverage,makeRevisionContext,repoDrawingSkill} from '../drawing-skill.mjs';
const fence=String.fromCharCode(96).repeat(3);
test('repo skill and viewer reuse one parseable example and useful brief',async()=>{
 assert.equal(await readFile(new URL('../.agents/skills/studio-imagined-drawing/SKILL.md',import.meta.url),'utf8'),repoDrawingSkill());
 const prompt=copyDrawingSkill({brief:'Make a house'});
 assert.match(prompt,/# Your task\n\nMake a house/);
 const s=prompt.split(fence+'json\n')[1].split('\n'+fence)[0];
 assert.deepEqual(parseDrawingJSON(fence+'json\n'+s+'\n'+fence),portableExample());
 assert.deepEqual(openDrawingEnvelope(parseDrawingJSON(s)).model.edges[1].authoredPath,[{x:478,y:164},{x:478,y:278},{x:525,y:278}]);
});
test('versioned portable import rejects invalid data, unsupported versions and script-shaped payloads',()=>{
 assert.throws(()=>openDrawingEnvelope({...portableExample(),version:2}),/not supported/);
 assert.throws(()=>openDrawingEnvelope({...portableExample(),script:'evil'}),/Unsupported field/);
 const bad=portableExample();bad.diagram.connections[1].points[1].x++;
 assert.throws(()=>openDrawingEnvelope(bad),/horizontal or vertical/);
 assert.throws(()=>parseDrawingJSON('<script>not a project</script>'),/not valid JSON/);
 assert.throws(()=>parseDrawingJSON('x'.repeat(524289)),/512 KiB/);
});
test('revision defaults do not share IDs, labels or private text; reimport restores them locally',()=>{
 const sample=portableExample();const n=sample.diagram.nodes[0];n.id='BudgetTeamInternal';sample.diagram.connections[0].source=n.id;n.label='Secret agent name';n.notes='Secret note';n.description='Private description';
 const model=openDrawingEnvelope(sample).model;
 model.nodes[0].attributes=[{name:'Secret key name',value:'Private attribute'}];
 const {portable,mapping}=makeRevisionContext(model);
 const serialized=JSON.stringify(portable);
 for(const p of ['BudgetTeamInternal','Secret agent name','Secret note','Private description','Private attribute'])assert.ok(!serialized.includes(p),p);
 const unlinked=openDrawingEnvelope(portable);assert.equal(unlinked.unlinked,true);assert.equal(unlinked.model.nodes[0].id,'Node1');
 const returned=structuredClone(portable);
 returned.diagram.nodes[2].backgroundColor='#FFEEDD';
 const linked=openDrawingEnvelope(returned,key=>key===portable.revision?mapping:null);
 assert.equal(linked.model.nodes[0].id,'BudgetTeamInternal');
 assert.equal(linked.model.nodes[0].label,'Secret agent name');
 assert.equal(linked.model.nodes[0].notes,'Secret note');
 assert.equal(linked.model.edges[0].source,'BudgetTeamInternal');
 assert.equal(linked.model.nodes[0].attributes[0].value,'Private attribute');
 assert.equal(linked.model.nodes[2].backgroundColor,'#FFEEDD');
 const extended=makeRevisionContext(model,{labels:true,notes:true}).portable;
 assert.match(JSON.stringify(extended),/Secret agent name.*Private description.*Secret note/);
 assert.doesNotMatch(JSON.stringify(extended),/BudgetTeamInternal|Private attribute/);
});
test('technical metadata is editable, and hidden attributes survive revisions without sharing',()=>{
 const sample=portableExample(), gateway=sample.diagram.nodes.find(n=>n.id==='Gateway');
 const original=openDrawingEnvelope(sample).model;
 const live=original.nodes.find(n=>n.id===gateway.id);
 assert.equal(live.description,gateway.description);
 assert.equal(live.notes,gateway.notes);
 assert.deepEqual(live.attributes,gateway.attributes);
 const {portable,mapping}=makeRevisionContext(original);
 const alias=portable.diagram.nodes.find(n=>n.id==='Node2');
 assert.equal(alias.attributes,undefined);
 alias.attributes=[{name:'access',value:'Do not overwrite hidden data'},{name:'Protocol',value:'HTTPS'}];
 const restored=openDrawingEnvelope(portable,t=>t===portable.revision?mapping:null).model.nodes.find(n=>n.id===gateway.id);
 assert.ok(restored.attributes.some(a=>a.name==='Access'&&a.value==='Read only'));
 assert.ok(restored.attributes.some(a=>a.name==='Protocol'&&a.value==='HTTPS'));
 const shared=makeRevisionContext(original,{attributes:true});
 const exposed=shared.portable.diagram.nodes.find(n=>n.id==='Node2');
 assert.deepEqual(exposed.attributes,gateway.attributes);
 assert.equal(exposed.description,undefined);
 exposed.attributes=[{name:'Access',value:'Read and write'}];
 const revised=openDrawingEnvelope(shared.portable,t=>t===shared.portable.revision?shared.mapping:null);
 assert.deepEqual(revised.model.nodes.find(n=>n.id===gateway.id).attributes,exposed.attributes);
});
test('metadata arrays are validated rather than accepting arbitrary fields',()=>{
 const file=portableExample();
 file.diagram.nodes[0].attributes=[{name:'Owner',value:'Security'},{name:'owner',value:'Platform'}];
 assert.throws(()=>openDrawingEnvelope(file),/unique/i);
});

test('source coverage counts real descriptions and remains advisory',()=>{
 const payload=portableExample();
 const [agent,gateway]=payload.diagram.nodes;
 agent.description='  ';
 gateway.link='https://example.invalid/spec#method';
 const {model}=openDrawingEnvelope(payload);
 assert.match(describeSourceCoverage(model.nodes),/1\/3 node descriptions; 1\/3 node links; 2 missing descriptions/);
 assert.match(describeSourceCoverage(model.nodes),/does not open links or verify sources/);
});

test('browser and copied skill agree on source usefulness, not link coverage',async()=>{
 const html=await readFile(new URL('../agent.html',import.meta.url),'utf8');
 const rule=html.match(/Make every source link useful\.<\/strong> (.+?)<\/p>/)?.[1];
 assert.match(rule,/destination directly supports a claim/);
 assert.match(rule,/one Sources node/);
 assert.match(rule,/leave the node unlinked/);
 assert.ok(copyDrawingSkill().includes(rule));
});
test('the advisory flags exact repeated targets but distinguishes PDF pages in one document',()=>{
 const a={link:'https://example.invalid/spec.pdf#page=8'},b={link:'https://example.invalid/spec.pdf#page=9'};
 assert.doesNotMatch(describeSourceCoverage([a,b,{}]),/Repeated link destinations/);
 assert.match(describeSourceCoverage([a,a,b,{}]),/3\/4 node links.*Repeated link destinations: 1/s);
 assert.match(describeSourceCoverage([a,a,b,b,{}]),/Repeated link destinations: 2/);
});
