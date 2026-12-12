import test from 'node:test';
import assert from 'node:assert/strict';
import {createDiagramTools} from '../webmcp.mjs';
import {makeImaginedProject,imaginedGuide} from '../imagined-diagram.mjs';
import {DiagramRouter,releaseEditedAuthoredPaths} from '../routing.mjs';
import {AvoidLib} from '../vendor/libavoid/dist/index-node.mjs';
const ex=()=>imaginedGuide('clear_corridor').examples[0];
const build=(e=ex())=>makeImaginedProject(e.title,e.diagram).model;
test('both examples validate and author-supplied geometry is preserved',()=>{
 for(const e of imaginedGuide().examples){
  const m=build(e);
  for(const n of e.diagram.nodes)assert.deepEqual(m.nodes.find(x=>x.id===n.id).manualSize,{width:n.width,height:n.height});
  m.edges.forEach((edge,i)=>assert.deepEqual(edge.authoredPath,e.diagram.connections[i].points));
 }
 assert.throws(()=>imaginedGuide('missing'),/Choose an example/);
});
test('reject invalid routes and model data without repairs',()=>{
 const bad=ex();bad.diagram.connections[1].points[1].x+=6;
 assert.throws(()=>build(bad),/horizontal or vertical/);
 const port=ex();port.diagram.connections[1].points[0].y+=10;
 assert.throws(()=>build(port),/actual outlines/);
 const wrong=ex();wrong.diagram.connections[0].target='unknown';
 assert.throws(()=>build(wrong),/endpoint is missing/);
 const extra=ex();extra.diagram.nodes[0].html='not accepted';
 assert.throws(()=>build(extra),/unsupported field html/);
 const boundary=ex();boundary.diagram.nodes[2].x=710;
 assert.throws(()=>build(boundary),/must fit fully/);
});
await AvoidLib.load(new URL('../vendor/libavoid/dist/libavoid.wasm',import.meta.url).pathname);
test('exact routes bypass the solver, coexist with normal edges and fall back once moved',()=>{
 const before=build(),router=new DiagramRouter(AvoidLib.getInstance());
 try{
  const a=new DiagramRouter({get Router(){throw new Error('Authored layouts must not call libavoid.');}}).route(before);assert.deepEqual(a.get('Lookup'),before.edges[1].authoredPath);
  const model=structuredClone(before);
  model.edges.push({id:'Other',label:'',style:'normal',direction:'forward',routing:'orthogonal',source:'Agent',target:'Records'});
  assert.deepEqual(router.route(model).get('Lookup'),before.edges[1].authoredPath);
  assert.ok(router.route(model).has('Other'));
  model.nodes.find(n=>n.id==='Records').x+=24;assert.equal(releaseEditedAuthoredPaths(before,model),true);assert.equal(model.edges[1].authoredPath,undefined);
  assert.notDeepEqual(router.route(model).get('Lookup'),before.edges[1].authoredPath);
  assert.deepEqual(router.route(model).get('Read'),before.edges[0].authoredPath);
 }finally{router.dispose();}
});
test('WebMCP uses a new-tab host operation and revision and cancellation guards',async()=>{
 let revision=8,opened=0;
 const ts=new Map(createDiagramTools({read:()=>({revision}),openImagined:async(t,m,o)=>{
  o.beforeLoad();assert.equal(t,ex().title);assert.equal(m.nodes.length,3);opened++;revision++;return true;
 }}).map(t=>[t.name,t]));
 const guide=ts.get('llm_imagined_diagram_guide'), submit=ts.get('submit_llm_imagined_diagram'),e=ex();
 assert.ok(guide.annotations.readOnlyHint);assert.equal((await guide.execute()).examples.length,2);
 const input={expectedRevision:8,title:e.title,diagram:e.diagram};
 await assert.rejects(()=>submit.execute({...input,expectedRevision:7}),/Stale/);
 await assert.rejects(()=>submit.execute(input,{signal:AbortSignal.abort()}),/cancelled/);
 assert.equal(opened,0);
 assert.deepEqual(await submit.execute(input),{ok:true,title:e.title,revision:9,opened:'new unsaved tab',nodes:3,zones:1,connections:2});
 assert.equal(opened,1);
});

test('file-open repair treats bare identifier placeholders as literal text and preserves other fields',()=>{
 const input=ex(),node=input.diagram.nodes[0];
 Object.assign(node,{textFormat:'markdown',label:'**Send a request**\nBearer <access_token>',showDescription:true,
  description:'*Placeholder:* <session_id>',notes:'Keep <offline_note> unchanged.'});
 const before=structuredClone(input);
 assert.throws(()=>makeImaginedProject(input.title,input.diagram),/Agent\.label: Markdown/);
 const result=makeImaginedProject(input.title,input.diagram,{repairMarkdownPlaceholders:true});
 assert.equal(result.repairedPlaceholders,2);
 const checked=result.model.nodes[0];
 assert.equal(checked.label,'**Send a request**\nBearer [access_token]');
 assert.equal(checked.description,'*Placeholder:* [session_id]');
 assert.equal(checked.notes,node.notes);
 assert.equal(checked.textFormat,'markdown');
 assert.deepEqual(input,before);
 assert.deepEqual(result.model.edges.map(e=>e.authoredPath),input.diagram.connections.map(e=>e.points));
});

test('placeholder repair still rejects real markup and reports the responsible field',()=>{
 for(const value of ['<em>emphasis</em>','<build_id data-example="x">','<build_id/>','<build_id>text</build_id>','[docs](https://example.com)','[<build_id>](https://example.com)','`<build_id>`','- <build_id>','# List','<<build_id>>']){
  const input=ex();Object.assign(input.diagram.nodes[0],{textFormat:'markdown',showDescription:true,
   description:value,label:'**Authored label** <build_id>'});
  assert.throws(()=>makeImaginedProject(input.title,input.diagram,{repairMarkdownPlaceholders:true}),/Agent\.description: Markdown/);
 }
});
