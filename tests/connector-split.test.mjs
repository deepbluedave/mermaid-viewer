import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyModel,validateModel} from '../core.mjs?v=editor-five-1';
import {planConnectorSplit,applyConnectorSplit} from '../connector-split.mjs';

const step={id:'Node1',label:'Inspect',parentId:null,shape:'rounded',x:0,y:0,width:120,height:54};
const node=(id,x,y)=>({id,label:id,parentId:null,shape:'rectangle',x,y,width:100,height:56});
const path=[{x:100,y:228},{x:620,y:228}];
function fixture(){
  const m=emptyModel();m.nodes.push(node('A',0,200),{...node('B',620,200),attachmentOrder:{west:['existing:target','peer:target']}},node('C',640,380));
  m.edges.push({id:'existing',source:'A',target:'B',sourceSide:'east',targetSide:'west',label:'HTTPS',description:'Ingress',notes:'Owner: Ops',textFormat:'plain',style:'dashed',direction:'both',routing:'orthogonal',color:'#286087',labelPosition:{fraction:.83,offsetAlong:4,offsetNormal:8},waypoints:[{x:170,y:228},{x:545,y:228}]},
    {id:'peer',source:'C',target:'B',sourceSide:'north',targetSide:'west',label:'',style:'normal',direction:'forward',routing:'orthogonal'});
  return m;
}
test('split keeps arrow semantics, line style, outer pins, manual points and attachment order',()=>{
 const m=fixture(),before=structuredClone(m),plan=planConnectorSplit(m,'existing',path,step);
 assert.deepEqual(m,before,'preview is read-only');assert.equal(plan.fraction,.5);
 const result=applyConnectorSplit(m,'existing',plan,'after');validateModel(m);
 const a=m.edges[0],b=m.edges[1];
 assert.equal(a.id,'existing');assert.equal(a.target,'Node1');assert.equal(b.source,'Node1');assert.equal(b.target,'B');
 assert.equal(a.sourceSide,'east');assert.equal(a.targetSide,null);assert.equal(b.sourceSide,null);assert.equal(b.targetSide,'west');
 assert.equal(a.label,'');assert.equal(a.notes,undefined);assert.equal(a.labelPosition,undefined);
 assert.equal(b.label,'HTTPS');assert.equal(b.notes,'Owner: Ops');assert.equal(b.description,'Ingress');
 assert.ok(Math.abs(b.labelPosition.fraction-.66)<.0001);assert.equal(b.labelPosition.offsetNormal,8);
 assert.deepEqual(a.waypoints,[{x:170,y:228}]);assert.deepEqual(b.waypoints,[{x:545,y:228}]);
 for(const e of [a,b]){assert.equal(e.direction,'both');assert.equal(e.style,'dashed');assert.equal(e.color,'#286087');}
 assert.deepEqual(m.nodes[1].attachmentOrder.west,[result.targetEdgeId+':target','peer:target']);
 assert.deepEqual(m.edges[2],before.edges[1]);
});
test('split picks a clear nearby section, rehomes context when requested, and never moves another node',()=>{
 const m=fixture();m.nodes.push(node('Obstacle',300,201));m.edges[0].waypoints=[];const before=m.nodes.map(n=>[n.id,n.x,n.y]);
 const plan=planConnectorSplit(m,'existing',path,step,{near:{x:420,y:260}});
 assert.ok(Math.abs(plan.point.x-420)<=112);assert.ok(plan.node.x>=424||plan.node.x+plan.node.width<=276||plan.node.y+plan.node.height<=177||plan.node.y>=281);
 applyConnectorSplit(m,'existing',plan,'before');assert.equal(m.edges[0].label,'HTTPS');assert.equal(m.edges[1].label,'');
 assert.deepEqual(m.nodes.slice(0,-1).map(n=>[n.id,n.x,n.y]),before);
});
test('split does not silently remove waypoints, overlap adjacent nodes or create a self-loop',()=>{
 const m=fixture();m.nodes[1].x=175;m.edges[0].waypoints=[];m.nodes.push({...node('Wall',-180,-60),width:600,height:600});const before=structuredClone(m);
 assert.throws(()=>planConnectorSplit(m,'existing',[{x:100,y:228},{x:175,y:228}],step),/No room/);
 assert.deepEqual(m,before);
 m.edges[0].target='A';assert.throws(()=>planConnectorSplit(m,'existing',path,step),/self-loop/);
});
