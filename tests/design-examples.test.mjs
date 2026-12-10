import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {exploreDesigns,designPurposes,designCategories} from '../design-examples.mjs';
import {createDiagramTools} from '../webmcp.mjs';
import {validateModel} from '../core.mjs';

test('curated designs resolve to valid native projects and rendered previews',()=>{
 const designs=exploreDesigns();
 assert.deepEqual([...new Set(designs.map(d=>d.purpose))].sort(),[...designPurposes].sort());
 assert.equal(designs.length,7);
 assert.equal(new Set(designs.map(d=>d.id)).size,7);
 assert.deepEqual(designCategories.map(c=>exploreDesigns(undefined,c.id).length),[3,2,2]);
 for(const d of designs){
  const model=validateModel(JSON.parse(readFileSync(new URL(d.projectUrl),'utf8')));
  assert(model.nodes.length>=5&&model.zones.length>0);
  assert.match(readFileSync(new URL(d.previewUrl),'utf8'),/<svg[^>]+viewBox=/);
  assert(d.whyItWorks.length>30&&d.tryNext.length>25&&d.features.length>=4);
  assert(exploreDesigns(d.purpose,d.category).some(x=>x.id===d.id));
  if(d.category==='aws-architecture'){
   assert(model.nodes.length>=10,'AWS designs must have substantive architectural detail');
   assert(model.nodes.some(n=>n.icon?.startsWith('logos:aws-')),'use installed AWS service marks');
   assert(d.sources?.some(s=>new URL(s.url).hostname==='docs.aws.amazon.com'));
  }
  if(d.category==='kanban-workflows')assert(model.zones.length>=5,'a board shows distinct static stages');

 }
 designs[0].features.length=0;
 assert(exploreDesigns()[0].features.length>=4);
});

test('WebMCP catalogue does not read the current file or mutate anything',async()=>{
 const host={read(){throw new Error('Unexpected document read');},commit(){throw new Error('Unexpected edit');}};
 const tool=createDiagramTools(host).find(t=>t.name==='explore_designs');
 assert.equal(tool.annotations.readOnlyHint,true);
 assert.equal((await tool.execute({})).examples.length,7);
 assert.deepEqual((await tool.execute({})).categories.map(x=>x.id),designCategories.map(x=>x.id));
 assert.equal((await tool.execute({category:'aws-architecture'})).examples.length,2);
 assert.deepEqual((await tool.execute({category:'aws-architecture',purpose:'compare'})).examples,[]);
 await assert.rejects(tool.execute({category:'unknown'}),/Choose design-patterns/);
 assert.equal((await tool.execute({purpose:'process'})).examples[0].id,'stormwatch');
 await assert.rejects(tool.execute({purpose:'unknown'}),/Choose process/);
 await assert.rejects(tool.execute({url:'https://example.org/'}));
});
