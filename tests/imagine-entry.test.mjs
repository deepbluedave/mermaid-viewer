import test from 'node:test';
import assert from 'node:assert/strict';
import {imagineExample,formatImagineJSON} from '../imagine-entry.mjs';
import {parseDrawingJSON,openDrawingEnvelope,makeRevisionContext} from '../drawing-skill.mjs';
for(const example of ['intro','swimlane_handoff','clear_corridor'])test('visible example round-trips: '+example,()=>{
 const file=imagineExample(example),text=formatImagineJSON(file);
 assert.deepEqual(parseDrawingJSON(text),file);
 assert.equal(openDrawingEnvelope(file).model.edges.length,file.diagram.connections.length);
});
test('on-page revision JSON retains its token without exposing labels, notes or links by default',()=>{
 const doc=imagineExample(),n=doc.diagram.nodes[0];
 n.label='Confidential label';n.notes='Private note';n.link='https://example.com/private';
 const {model}=openDrawingEnvelope(doc);
 const {portable,mapping}=makeRevisionContext(model),text=formatImagineJSON(portable);
 assert.doesNotMatch(text,/Confidential|Private note|example\.com/);
 const parsed=parseDrawingJSON(text);
 assert.equal(parsed.revision,portable.revision);
 assert.equal(openDrawingEnvelope(parsed,id=>id===portable.revision?mapping:null).model.nodes[0].link,n.link);
});
test('aligned shortcut yields exact points and wrong alignment is actionable',async()=>{
 const {expandImagineShortcuts}=await import('../imagine-entry.mjs');
 const file=imagineExample(), expected=structuredClone(file),edge=file.diagram.connections[0];
 delete edge.points;
 assert.deepEqual(expandImagineShortcuts(file),expected);
 file.diagram.nodes[1].y+=40;
 assert.throws(()=>expandImagineShortcuts(file),/connections\[0\].*Align the boxes/);
 edge.bends=[{x:250,y:116},{x:250,y:156}];
 const {model}=openDrawingEnvelope(expandImagineShortcuts(file));
 assert.deepEqual(model.edges[0].authoredPath,[{x:190,y:116},{x:250,y:116},{x:250,y:156},{x:315,y:156}]);
});
