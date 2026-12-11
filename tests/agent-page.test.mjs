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
