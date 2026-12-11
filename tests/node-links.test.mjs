import test from 'node:test';
import assert from 'node:assert/strict';
import {validateNodeLink,MAX_NODE_LINK_LENGTH} from '../node-links.mjs';
import {openDrawingEnvelope,portableExample,makeRevisionContext} from '../drawing-skill.mjs';
import {validateModel} from '../core.mjs';
import {applyOperations} from '../editor-commands.mjs';
import {compareDiagrams} from '../compare-model.mjs';

const link='https://example.org/docs/security#egress';
const sample=()=>{const doc=portableExample();doc.diagram.nodes[0].link=link;return doc;};
test('node link accepts complete HTTP(S) with fragments and rejects unsupported or ambiguous URLs',()=>{
 assert.equal(validateNodeLink(link).href,link);
 assert.equal(validateNodeLink('http://example.org/a%20b?q=two#ref').protocol,'http:');
 for(const value of [null,{},'', '/relative','example.org','https:example.org','https:///example.org','https://user@example.org','https://@example.org','https://','file:///tmp/a','mailto:test@example.org','ftp://example.org','https://exam ple.org','https://exam\nple.org','https://example.org\\path','https://example.org/'+ 'a'.repeat(MAX_NODE_LINK_LENGTH)])assert.throws(()=>validateNodeLink(value),/complete http/);
});
test('node link persists in native and Imagined documents; only nodes can have it',()=>{
 const model=openDrawingEnvelope(sample()).model;
 assert.equal(validateModel(JSON.parse(JSON.stringify(model))).nodes[0].link,link);
 for(const objects of [model.zones,model.edges]){objects[0].link=link;assert.throws(()=>validateModel(model),/Only nodes/);delete objects[0].link;}
 const doc=sample();doc.diagram.nodes[0].link='/bad';assert.throws(()=>openDrawingEnvelope(doc),/complete http/);
});
test('links are not shared by default and hidden links survive matching-node revision',()=>{
 const model=openDrawingEnvelope(sample()).model;
 const hidden=makeRevisionContext(model),lookup=()=>hidden.mapping;
 assert.doesNotMatch(JSON.stringify(hidden.portable),/example\.org/);
 assert.equal(openDrawingEnvelope(hidden.portable).model.nodes[0].link,undefined);
 assert.equal(openDrawingEnvelope(hidden.portable,lookup).model.nodes[0].link,link);
 const changed=structuredClone(hidden.portable);changed.diagram.nodes[0].link='https://example.net/change';
 assert.equal(openDrawingEnvelope(changed,lookup).model.nodes[0].link,link);
 const shared=makeRevisionContext(model,{links:true});
 assert.equal(shared.portable.diagram.nodes[0].link,link);
 shared.portable.diagram.nodes[0].link=changed.diagram.nodes[0].link;
 assert.equal(openDrawingEnvelope(shared.portable,()=>shared.mapping).model.nodes[0].link,changed.diagram.nodes[0].link);
 delete shared.portable.diagram.nodes[0].link;
 assert.equal(openDrawingEnvelope(shared.portable,()=>shared.mapping).model.nodes[0].link,undefined);
});
test('link-only WebMCP edit/removal is metadata and preserves authored geometry',()=>{
 const model=openDrawingEnvelope(sample()).model;
 const next=applyOperations(model,[{action:'update',id:'Agent',properties:{link:'https://example.net/docs'}}]).model;
 const {link:_,...old}=model.nodes[0],{link:newLink,...updated}=next.nodes[0];
 assert.equal(newLink,'https://example.net/docs');
 assert.deepEqual(old,updated);assert.deepEqual(next.edges,model.edges);
 assert.match(JSON.stringify(compareDiagrams(model,next)),/metadata/);
 assert.equal(applyOperations(next,[{action:'update',id:'Agent',properties:{link:null}}]).model.nodes[0].link,undefined);
 assert.throws(()=>applyOperations(model,[{action:'update',id:'Issuer',properties:{link}}]),/Unsupported/);
});
