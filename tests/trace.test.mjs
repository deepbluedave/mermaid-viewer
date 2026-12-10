import test from 'node:test';
import assert from 'node:assert/strict';
import {traceFlow, traceVisibleObjects, traceWitness} from '../trace-flow.mjs?v=editor-five-1';
import {createDiagramTools} from '../webmcp.mjs?v=editor-five-1';

const object = id => ({id, label:id});
const edge = (id, source, target, direction='forward') => ({id,source,target,direction});
function graph() {
  return {
    nodes:['entry','sso','app','db','audit','other'].map(object),
    zones:[object('backup')],
    edges:[
      edge('a','entry','sso'), edge('b','sso','app'), edge('c','app','db'),
      edge('d','entry','backup'), edge('e','db','backup','both'),
      edge('watermark','sso','audit'), edge('unreachable','other','db'),
      edge('not-flow','entry','db','none'),
    ]
  };
}
test('trace finds parallel branches, loop-capable bidirectional edges and no dead ends',()=>{
  const m=graph(), before=structuredClone(m);
  assert.deepEqual(traceFlow(m,'entry','db'),{
    found:true,nodeIds:['entry','sso','app','db','backup'],edgeIds:['a','b','c','d','e']
  });
  assert.deepEqual(traceFlow(m,'db','entry'),{found:false,nodeIds:[],edgeIds:[]});
  assert.deepEqual(m,before);
});
test('trace allows feedback walks but does not include disconnected cycles',()=>{
  const m=graph();
  m.edges.push(edge('feedback','app','sso'),edge('dead-loop','audit','audit'));
  assert.deepEqual(traceFlow(m,'entry','app').edgeIds,['a','b','feedback']);
});
test('trace rejects unknown objects and identical endpoints',()=>{
  assert.throws(()=>traceFlow(graph(),'unknown','app'),/source and target/);
  assert.throws(()=>traceFlow(graph(),'app','app'),/different/);
});
test('collapsed trace distinguishes real endpoints from the outermost visible representative',()=>{
  const m=graph();
  m.zones.push({id:'outer',collapsed:true});
  m.zones[0].parentId='outer';m.zones[0].collapsed=true;
  m.nodes.find(n=>n.id==='db').parentId='backup';
  const traced=traceFlow(m,'entry','db'), view=traceVisibleObjects(m,traced.nodeIds);
  assert(traced.edgeIds.includes('e'));
  assert.equal(view.endpoints.get('db'),'outer');
  assert(view.projected.has('outer')&&!view.projected.has('backup'));
});
test('WebMCP trace returns stable results and is read-only',async()=>{
  const model=graph(), before=structuredClone(model);
  const tool=createDiagramTools({read:()=>({model,revision:9}),commit:()=>assert.fail('called commit')}).find(t=>t.name==='trace_flow');
  assert.equal(tool.annotations.readOnlyHint,true);
  assert.deepEqual(await tool.execute({sourceId:'entry',targetId:'db'}),{revision:9,...traceFlow(model,'entry','db')});
  await assert.rejects(tool.execute({sourceId:'entry',targetId:'db',apply:true}),/Unsupported/);
  await assert.rejects(tool.execute({sourceId:'entry',targetId:'db'},{signal:AbortSignal.abort()}),/cancelled/);
  assert.deepEqual(model,before);
});

test('the text witness follows arrow direction, uses stable shortest path, and excludes undirected lines',()=>{
  const m=graph(),before=structuredClone(m);
  assert.deepEqual(traceWitness(m,'entry','db'),['entry','backup','db']);
  assert.deepEqual(traceWitness(m,'db','entry'),[]);
  assert.deepEqual(traceWitness(m,'entry','sso'),['entry','sso']);
  assert.deepEqual(traceWitness(m,'entry','entry'),[]);
  assert.deepEqual(m,before);
});
