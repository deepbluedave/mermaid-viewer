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

test('headless validation works for editable files and rejects a malformed route',async()=>{
 const {spawnSync}=await import('node:child_process');
 const {mkdtemp,writeFile,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 const {fileURLToPath}=await import('node:url');
 const dir=await mkdtemp(join(tmpdir(),'studio-drawing-'));
 const cli=fileURLToPath(new URL('../tools/check-imagined-layout.mjs',import.meta.url));
 const check=p=>spawnSync(process.execPath,[cli,p],{encoding:'utf8'});
 try {
   const path=join(dir,'sample.imagined.json'), sample=portableExample();
   await writeFile(path,JSON.stringify(sample));
   const valid=check(path);
   assert.equal(valid.status,0,valid.stderr);
   assert.match(valid.stdout,/3 nodes, 1 zones, 2 connections/);
   sample.diagram.connections[1].points[1].x++;
   await writeFile(path,JSON.stringify(sample));
   const invalid=check(path);
   assert.equal(invalid.status,1);
   assert.match(invalid.stderr,/horizontal or vertical/);
 }finally{await rm(dir,{recursive:true,force:true});}
});

const xy=(x,y)=>({x,y});
const simpleRoom=(id,x,y)=>({id,label:id,x,y,width:80,height:60,shape:'rectangle'});
const repairFixture=()=>({format:'studio-imagined',version:1,title:'Local endpoint repair',diagram:{
  zones:[],nodes:[simpleRoom('A',0,0),simpleRoom('B',160,200)],
  connections:[{id:'A_B',source:'A',target:'B',sourceSide:'south',targetSide:'north',
    points:[xy(40,60),xy(200,60),xy(200,200)],label:'Keep this',style:'dashed'}]
}});
const importWithRepair=file=>openDrawingEnvelope(file,undefined,{repairRouteEnds:true});

test('file import can fix a tangent connector without changing its ports, remaining corridor or source JSON',()=>{
  const file=repairFixture(),original=structuredClone(file);
  assert.throws(()=>openDrawingEnvelope(file),/A_B: path must leave/);
  const {model,repairedEnds}=importWithRepair(file);
  assert.equal(repairedEnds,1);
  assert.deepEqual(model.edges[0].authoredPath,[xy(40,60),xy(40,68),xy(200,68),xy(200,200)]);
  assert.equal(model.edges[0].label,'Keep this');assert.equal(model.edges[0].style,'dashed');
  assert.deepEqual(file,original);
  const once=structuredClone(file);once.diagram.connections[0].points=model.edges[0].authoredPath;
  assert.equal(importWithRepair(once).repairedEnds,undefined);
  assert.deepEqual(importWithRepair(once).model,model);
});

test('file import handles a tangent destination and both ends of the same connector',()=>{
  const file=repairFixture(),e=file.diagram.connections[0];
  e.points=[xy(40,60),xy(40,200),xy(200,200)];
  assert.deepEqual(importWithRepair(file).model.edges[0].authoredPath,[xy(40,60),xy(40,192),xy(200,192),xy(200,200)]);
  e.points=[xy(40,60),xy(120,60),xy(120,200),xy(200,200)];
  const {model,repairedEnds}=importWithRepair(file);
  assert.equal(repairedEnds,2);
  assert.deepEqual(model.edges[0].authoredPath,[xy(40,60),xy(40,68),xy(120,68),xy(120,192),xy(200,192),xy(200,200)]);
});

test('repair can use a shorter local stub but will not add a collision, guess the port or repair invalid segments',()=>{
  const file=repairFixture(),block=simpleRoom('Block',70,65);
  file.diagram.nodes.push(block);
  assert.deepEqual(importWithRepair(file).model.edges[0].authoredPath,[xy(40,60),xy(40,64),xy(200,64),xy(200,200)]);
  block.y=61;
  assert.throws(()=>importWithRepair(file),/A_B: path must leave/);
  file.diagram.nodes.pop();
  const e=file.diagram.connections[0];
  e.points=[xy(40,59),xy(200,59),xy(200,200)];
  assert.throws(()=>importWithRepair(file),/A_B: path must leave/);
  e.points=[xy(40,60),xy(200,61),xy(200,200)];
  assert.throws(()=>importWithRepair(file),/nonzero horizontal or vertical/);
  e.points=[xy(40,60),xy(40,50),xy(200,50),xy(200,200)];
  assert.throws(()=>importWithRepair(file),/A_B: path must leave/);
});

test('nearby tangent routes get distinct tracks rather than a newly shared segment',()=>{
  const file=repairFixture();
  file.diagram.nodes.push(simpleRoom('C',82,0),simpleRoom('D',240,200));
  file.diagram.connections.push({id:'C_D',source:'C',target:'D',sourceSide:'south',targetSide:'north',points:[xy(122,60),xy(280,60),xy(280,200)]});
  const {model,repairedEnds}=importWithRepair(file);
  assert.equal(repairedEnds,2);
  assert.deepEqual(model.edges.map(e=>e.authoredPath[1].y),[68,66]);
});

test('opt-in routing recovery diagnoses every unusable outline and preserves valid and locally repaired paths',()=>{
  const file=repairFixture();
  file.diagram.nodes.push(simpleRoom('C',350,0),simpleRoom('D',510,200),simpleRoom('E',700,0),simpleRoom('F',860,200),simpleRoom('G',1020,0),simpleRoom('H',1180,200));
  file.diagram.connections.push(
    {id:'C_D',source:'C',target:'D',sourceSide:'south',targetSide:'north',points:[xy(390,60),xy(390,140),xy(550,140),xy(550,200)]},
    {id:'E_F',source:'E',target:'F',sourceSide:'south',targetSide:'north',points:[xy(740,59),xy(900,59),xy(900,200)],label:'Keep',style:'dashed'},
    {id:'G_H',source:'G',target:'H',sourceSide:'south',targetSide:'north',points:[xy(1060,60),xy(1060,50),xy(1220,50),xy(1220,200)]}
  );
  const unedited=structuredClone(file);
  assert.throws(()=>importWithRepair(file),err=>{
    assert.equal(err.name,'InvalidImaginedRoutes');
    assert.deepEqual(err.routes,[{id:'E_F',source:'E',target:'F'},{id:'G_H',source:'G',target:'H'}]);
    return true;
  });
  const {model,reroutedIds,repairedEnds}=openDrawingEnvelope(file,undefined,{repairRouteEnds:true,rerouteInvalidPaths:true});
  assert.deepEqual(reroutedIds,['E_F','G_H']);assert.equal(repairedEnds,1);
  assert.deepEqual(model.edges[1].authoredPath,file.diagram.connections[1].points);
  assert.deepEqual(model.edges[0].authoredPath,[xy(40,60),xy(40,68),xy(200,68),xy(200,200)]);
  assert.ok(model.edges.slice(2).every(e=>e.authoredPath===undefined));
  assert.deepEqual([model.edges[2].source,model.edges[2].target,model.edges[2].label,model.edges[2].style,model.edges[2].targetSide],['E','F','Keep','dashed','north']);
  assert.deepEqual(file,unedited);
  file.diagram.connections[3].points[1].x++;
  assert.throws(()=>openDrawingEnvelope(file,undefined,{rerouteInvalidPaths:true}),/nonzero horizontal or vertical/);
});
