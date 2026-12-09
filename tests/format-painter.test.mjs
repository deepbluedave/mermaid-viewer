import test from 'node:test';
import assert from 'node:assert/strict';
import {copy, emptyModel} from '../core.mjs?v=editor-five-1';
import {copyAppearance} from '../format-painter.mjs?v=editor-five-1';
import {createDiagramTools} from '../webmcp.mjs?v=editor-five-1';

const node = (id, x, fields = {}) => ({
  id, label: id, shape: 'rectangle', parentId: null, x, y: 0, width: 220, height: 120, ...fields
});
function fixture() {
  const model = emptyModel();
  model.nodes = [
    node('A', 0, {shape:'rounded', backgroundColor:'#3160ba', borderStyle:'dashed', borderWidth:3}),
    node('B', 300, {label:'Target label', description:'Target description', notes:'Target notes', attributes:[{name:'Owner',value:'IAM'}], fontColor:'#123456', manualSize:{width:220,height:120}}),
    node('C', 600)
  ];
  model.edges = [{id:'Link', source:'B', target:'C', label:'Link', style:'normal', direction:'forward', routing:'orthogonal', sourceSide:'east', targetSide:'west', waypoints:[{x:550,y:60}]}];
  return model;
}

test('format painting copies the appearance allowlist and resets absent overrides but leaves geometry and content alone', () => {
  const original = fixture(), before = copy(original);
  const {model, affected, shapeSkipped} = copyAppearance(original, 'A', ['B','C','B']);
  assert.deepEqual(original, before);
  assert.deepEqual(affected, ['B','C']);
  assert.deepEqual(shapeSkipped, []);
  assert.equal(model.nodes[1].shape, 'rounded');
  assert.equal(model.nodes[1].backgroundColor, '#3160ba');
  assert.equal(model.nodes[1].borderWidth, 3);
  assert.equal(model.nodes[1].borderStyle, 'dashed');
  assert.equal(model.nodes[1].fontColor, undefined);
  for (const k of ['label','notes','description','attributes','manualSize','x','y','width','height','parentId']) assert.deepEqual(model.nodes[1][k], before.nodes[1][k]);
  assert.deepEqual(model.edges, before.edges);
  assert.deepEqual(copyAppearance(model,'A',['B','C']).affected, []);
});

test('shape or icon styling that needs new geometry is skipped, including for populated containers', () => {
  const model = fixture();
  model.nodes[0].shape = 'circle';
  Object.assign(model.nodes[2], {container:true,width:400,height:400});
  model.nodes.push(node('Child',625,{parentId:'C', width:120,height:54,y:60}));
  const painted = copyAppearance(model, 'A', ['B','C']);
  assert.deepEqual(painted.shapeSkipped,['B','C']);
  assert.equal(painted.model.nodes[2].shape,'rectangle');
  assert.equal(painted.model.nodes[2].backgroundColor,'#3160ba');
  assert.deepEqual(painted.model.nodes[3],model.nodes[3]);
  Object.assign(model.nodes[0], {shape:'icon',icon:'studio:agent',iconSize:48});
  assert.equal(copyAppearance(model,'A',['B']).model.nodes[1].icon,'studio:agent');
  model.nodes[0].iconSize=256;
  assert.deepEqual(copyAppearance(model,'A',['B']).shapeSkipped,['B']);
});

test('invalid targets and stale WebMCP requests never edit; a valid batch commits once', async () => {
  let model = fixture(), revision = 1, commits = 0;
  const host = {
    read:()=>({model, revision, selection:new Set()}),
    commit:next=>{model=next;revision++;commits++;}
  };
  const tool = createDiagramTools(host).find(t=>t.name==='copy_appearance');
  await assert.rejects(tool.execute({expectedRevision:0,sourceId:'A',targetIds:['B']}), /Stale/);
  await assert.rejects(tool.execute({expectedRevision:1,sourceId:'A',targetIds:['B','missing']}), /target nodes/);
  await assert.rejects(tool.execute({expectedRevision:1,sourceId:'A',targetIds:['A']}), /other than the source/);
  const signal = AbortSignal.abort();
  await assert.rejects(tool.execute({expectedRevision:1,sourceId:'A',targetIds:['B']},{signal}), /cancelled/);
  assert.equal(commits,0);
  const painted = await tool.execute({expectedRevision:1,sourceId:'A',targetIds:['B','C']});
  assert.deepEqual(painted.affected,['B','C']);
  assert.equal(commits,1);
});
