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
