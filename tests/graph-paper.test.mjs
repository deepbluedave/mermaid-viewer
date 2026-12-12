import test from 'node:test';
import assert from 'node:assert/strict';
import {sharedRuns} from '../graph-paper.mjs';
import {emptyModel,isCollapsible} from '../core.mjs';
import {makeImaginedProject} from '../imagined-diagram.mjs';
import {applyOperations} from '../editor-commands.mjs';

const path=(id,...xy)=>[id,xy.map(([x,y])=>({x,y}))];
test('shared-run spans stop at branches, exclude crossings and deduplicate a backtracking edge',()=>{
  const routes=[path('a',[0,2],[20,2],[15,2]),path('b',[12,2],[0,2]),path('c',[4,2],[8,2]),path('cross',[6,1],[6,3]),path('touch',[20,2],[25,2]),path('diagonal',[0,2],[12,9])];
  assert.deepEqual(sharedRuns(routes),[
    {horizontal:true,fixed:2,start:0,end:4,ids:['a','b']},
    {horizontal:true,fixed:2,start:4,end:8,ids:['a','b','c']},
    {horizontal:true,fixed:2,start:8,end:12,ids:['a','b']}
  ]);
  assert.deepEqual(sharedRuns([path('a',[3,0],[3,2],[3,5]),path('b',[3,6],[3,1])]),
    [{horizontal:false,fixed:3,start:1,end:5,ids:['a','b']}]);
});
test('agent zones default to fixed, allow opt-in, and keep native project defaults intact',()=>{
  const z={id:'Zone',label:'Zone',x:0,y:0,width:250,height:200};
  const content={zones:[z],nodes:[{id:'A',label:'A',x:50,y:60,width:90,height:60,parentId:'Zone'}],connections:[]};
  const off=makeImaginedProject('Default',content).model;
  assert.equal(isCollapsible(off,off.zones[0]),false);
  const on=makeImaginedProject('Explicit',{...content,zones:[{...z,collapsible:true}]}).model;
  assert.equal(isCollapsible(on,on.zones[0]),true);
  const existing=emptyModel();existing.zones.push(z);
  const next=applyOperations(existing,[{action:'add_zone',id:'New',x:500},{action:'add_zone',id:'Optional',x:900,properties:{collapsible:true}},{action:'add_node',id:'Node',x:1300},{action:'container',id:'Node',enabled:true}]).model;
  assert.deepEqual(next.zones.map(zone=>isCollapsible(next,zone)),[true,false,true]);
  assert.equal(isCollapsible(next,next.nodes[0]),false);
  const enabled=applyOperations(next,[{action:'update',id:'Node',properties:{collapsible:true}}]).model;
  assert.equal(isCollapsible(enabled,enabled.nodes[0]),true);
});
