import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {compareDiagrams,readCompareProject} from '../compare-model.mjs';
import {createDiagramTools} from '../webmcp.mjs';
const aws=()=>JSON.parse(fs.readFileSync(new URL('../diagrams/examples/aws-multi-az.mermaid-project.json',import.meta.url)));
test('current against baseline separates position, routing, topology, and metadata',()=>{
 const old=aws(),cur=structuredClone(old);
 const ec2=cur.nodes.find(x=>x.id==='EC2B');ec2.x+=12;ec2.notes='Review ownership';ec2.label='Application pool';
 cur.nodes.find(x=>x.id==='ELB').y+=15;
 const edge=cur.edges.find(x=>x.target==='EC2B');edge.direction='both';edge.waypoints=[{x:500,y:200}];
 cur.settings.view={x:99,y:30,scale:2};
 const result=compareDiagrams(cur,old);
 assert.equal(result.counts.layoutOnly,1);assert.equal(result.counts.changed,2);
 assert.deepEqual(result.records.find(x=>x.id==='EC2B').categories.sort(),['content','layout','metadata']);
 assert.deepEqual(result.records.find(x=>x.id===edge.id).categories.sort(),['flow','routing']);
 assert.equal(JSON.stringify(compareDiagrams(old,old).records),'[]');
});
test('no fuzzy matching: a rename of an ID is add/remove; unaffected siblings do not churn',()=>{
 const old=aws(),cur=structuredClone(old);
 const first=cur.nodes.find(x=>x.id==='Title');first.id='NewTitle';cur.nodes.reverse();
 const r=compareDiagrams(cur,old);
 assert.deepEqual(r.counts,{added:1,removed:1,changed:0,layoutOnly:0});
 assert.deepEqual(r.records.map(x=>x.id),['NewTitle','Title']);
 assert.throws(()=>readCompareProject('{bad'),/valid JSON/);
});
test('WebMCP compare gives same read-only result and pagination',async()=>{
 const old=aws(),cur=structuredClone(old);
 cur.nodes.find(x=>x.id==='Title').label='Changed';
 const state={model:cur,revision:18,selection:new Set(),reviewing:true};
 const tool=createDiagramTools({read:()=>state}).find(x=>x.name==='compare_diagram');
 assert.equal(tool.annotations.readOnlyHint,true);
 const snapshot=JSON.stringify(cur),r=await tool.execute({baselineJson:JSON.stringify(old),limit:1});
 assert.deepEqual(r.records,compareDiagrams(cur,old).records);
 assert.equal(r.revision,18);assert.equal(r.nextOffset,null);assert.equal(JSON.stringify(cur),snapshot);
});
