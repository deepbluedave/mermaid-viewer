import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {exploreDesigns,designPurposes} from '../design-examples.mjs';
import {createDiagramTools} from '../webmcp.mjs';
import {validateModel} from '../core.mjs';

test('curated designs resolve to valid native projects and rendered previews',()=>{
 const designs=exploreDesigns();
 assert.deepEqual(designs.map(d=>d.purpose).sort(),[...designPurposes].sort());
 for(const d of designs){
  const model=validateModel(JSON.parse(readFileSync(new URL(d.projectUrl),'utf8')));
  assert(model.nodes.length>=5&&model.zones.length>0);
  assert.match(readFileSync(new URL(d.previewUrl),'utf8'),/<svg[^>]+viewBox=/);
  assert(d.whyItWorks.length>30&&d.tryNext.length>25&&d.features.length>=4);
  assert.equal(exploreDesigns(d.purpose)[0].id,d.id);
 }
 designs[0].features.length=0;
 assert(exploreDesigns()[0].features.length>=4);
});

test('WebMCP catalogue does not read the current file or mutate anything',async()=>{
 const host={read(){throw new Error('Unexpected document read');},commit(){throw new Error('Unexpected edit');}};
 const tool=createDiagramTools(host).find(t=>t.name==='explore_designs');
 assert.equal(tool.annotations.readOnlyHint,true);
 assert.equal((await tool.execute({})).examples.length,3);
 assert.equal((await tool.execute({purpose:'process'})).examples[0].id,'stormwatch');
 await assert.rejects(tool.execute({purpose:'unknown'}),/Choose process/);
 await assert.rejects(tool.execute({url:'https://example.org/'}));
});
