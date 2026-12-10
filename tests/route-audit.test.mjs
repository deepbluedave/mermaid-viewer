import test from 'node:test';
import assert from 'node:assert/strict';
import {auditRoutes} from '../route-audit.mjs';
const {model,edge} = (()=>{const edge={id:'Conn',source:'Client',target:'Service'};return {model:{nodes:[{id:'Client'},{id:'Service'}],zones:[{id:'Zone',x:100,y:100,width:100,height:90}],edges:[edge]},edge};})();
const path=(...points)=>new Map([[edge.id,points.map(([x,y])=>({x,y}))]]);
test('clips a long zone-border lookalike and joins co-linear subsegments',()=>{
 const got=auditRoutes(model,path([20,94],[117,94],[146,94],[179,94],[255,94]));
 assert.equal(got.total,1);assert.equal(got.findings[0].kind,'near-border');
 assert.deepEqual(got.findings[0].segment,[{x:100,y:94},{x:200,y:94}]);
 assert.equal(got.findings[0].distance,6);
});
test('reports precise inner transit, but not intended traffic to an endpoint nested inside that zone',()=>{
 const route=path([20,141],[230,141]), hit=auditRoutes(model,route).findings[0];
 assert.equal(hit.kind,'unrelated-zone');assert.deepEqual(hit.segment,[{x:106,y:141},{x:194,y:141}]);
 const nested={...model,nodes:[model.nodes[0],{id:'Nested',parentId:'Zone'},{id:'Service',parentId:'Nested'}]};
 assert.equal(auditRoutes(nested,route).total,0);
});
test('ignores invisible objects, brief passes, diagonal routes and ordinary connector crossings',()=>{
 assert.equal(auditRoutes(model,path([75,93],[124,93],[124,45])).total,0);
 assert.equal(auditRoutes(model,path([50,80],[240,195])).total,0);
 assert.equal(auditRoutes(model,path([20,141],[230,141]),{visibleEdgeIds:new Set()}).total,0);
 assert.equal(auditRoutes(model,path([20,141],[230,141]),{visibleZoneIds:new Set()}).total,0);
 const crossing={...model,zones:[],edges:[edge,{id:'Other',source:'Service',target:'Client'}]};
 const routes=path([10,141],[230,141]);routes.set('Other',[{x:150,y:20},{x:150,y:250}]);assert.equal(auditRoutes(crossing,routes).total,0);
});
test('leaves document and geometry byte-identical and deduplicates edge-zone findings',()=>{
 const route=path([20,94],[210,94],[210,150],[20,150]);
 const prior=JSON.stringify([model,[...route]]),found=auditRoutes(model,route);
 assert.equal(found.total,1);assert.equal(found.findings[0].kind,'unrelated-zone');
 assert.equal(JSON.stringify([model,[...route]]),prior);
});
