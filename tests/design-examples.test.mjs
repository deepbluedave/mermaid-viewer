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

test('AWS review routes clear the identity zone and regional boundary',()=>{
 const read=id=>exploreDesigns(undefined,'aws-architecture').find(x=>x.id===id);
 function route(d,id){
  const svg=readFileSync(new URL(d.previewUrl),'utf8');
  const path=[...svg.matchAll(/<path\b[^>]*>/g)].map(x=>x[0]).find(p=>p.includes(`data-edge-id="${id}"`));
  assert.ok(path);
  assert.match(path,/data-bridge-count="0"/);
  const pts=[...path.match(/\bd="([^"]+)"/)[1].matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)].map(p=>({x:+p[1],y:+p[2]}));
  assert.ok(pts.length>=2);return pts;
 }
 const aws=read('aws-multi-az'),m=JSON.parse(readFileSync(new URL(aws.projectUrl),'utf8'));
 assert.equal(m.edges.find(e=>e.id==='RouteB').sourceSide,'south');
 route(aws,'RouteB');
 const border=m.zones.find(z=>z.id==='Regional').x;
 for(const id of ['Objects','Records']){
  const pts=route(aws,id);
  assert(pts.some((p,i)=>i>0&&p.y===pts[i-1].y&&p.x>border&&pts[i-1].x<border));
  assert(pts.every((p,i)=>i===0||p.x!==pts[i-1].x||Math.abs(p.x-border)>=24));
 }
 const serverless=read('aws-serverless'),s=JSON.parse(readFileSync(new URL(serverless.projectUrl),'utf8'));
 const z=s.zones.find(z=>z.id==='Identity');
 const pts=route(serverless,'Assets');
 assert(pts.every((p,i)=>{
  if(!i)return true;
  const q=pts[i-1],prior=p.x===q.x;
  return prior?(p.x<=z.x||p.x>=z.x+z.width||Math.max(p.y,q.y)<=z.y||Math.min(p.y,q.y)>=z.y+z.height)
   :(p.y<=z.y||p.y>=z.y+z.height||Math.max(p.x,q.x)<=z.x||Math.min(p.x,q.x)>=z.x+z.width);
 }));
});
