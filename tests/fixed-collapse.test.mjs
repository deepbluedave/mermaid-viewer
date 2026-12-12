import test from 'node:test';
import assert from 'node:assert/strict';
import {validateModel,toMermaid,setNodeContainer,isCollapsible} from '../core.mjs';
import {presentationModel} from '../presentation.mjs';
import {makeImaginedProject} from '../imagined-diagram.mjs';
import {applyOperations} from '../editor-commands.mjs';
import {DiagramRouter} from '../routing.mjs';
import {AvoidLib} from '../vendor/libavoid/dist/index-node.mjs';

const node=(id,label,x,y,width,height,parentId)=>({id,label,x,y,width,height,...(parentId?{parentId}:{})});
const e=(id,source,target,x,y,x2)=>({id,source,target,sourceSide:'east',targetSide:'west',points:[{x,y},{x:x2,y}]});
const make=()=>makeImaginedProject('Plan',{
 zones:[node('Floor','Floor',0,0,900,700),{...node('Room','Living room',50,110,290,230,'Floor'),collapsible:true},{...node('Closet','Closet',75,244,115,42,'Room'),collapsible:true},node('Hall','Hall',375,110,178,490,'Floor')],
 nodes:[node('Seat','Seat',85,167,120,64,'Room'),node('Box','Box',88,250,45,25,'Closet'),node('Entry','Entry',390,455,100,66,'Hall'),node('Bath','Bath',610,174,100,66,'Floor')],
 connections:[e('Door','Room','Hall',340,224,375),e('SeatExit','Seat','Bath',205,190,610)]
}).model;
const stripFold=m=>{const c=structuredClone(m);for(const o of [...c.nodes,...c.zones])delete o.collapsed;return c;};
test('folding authored rooms preserves literal bounds and hides only children and their edges',()=>{
 const before=make(),folded=applyOperations(before,[{action:'collapse',id:'Room',enabled:true}]).model;
 assert.deepEqual(stripFold(folded),before);
 const shown=presentationModel(folded);
 assert.deepEqual(shown.zones.map(n=>n.id),['Floor','Room','Hall']);
 assert.deepEqual(shown.nodes.map(n=>n.id),['Entry','Bath']);
 assert.deepEqual(shown.edges.map(e=>e.id),['Door']);
 assert.deepEqual(shown.zones.find(n=>n.id==='Room'),folded.zones.find(n=>n.id==='Room'));
 assert.deepEqual(stripFold(applyOperations(folded,[{action:'collapse',id:'Room',enabled:false}]).model),before);
});
await AvoidLib.load(new URL('../vendor/libavoid/dist/libavoid.wasm',import.meta.url).pathname);
test('authored fold has no effect on routed geometry, even with later automatic connectors',()=>{
 const before=make();
 before.edges.push({id:'Auto',source:'Entry',target:'Bath',label:'',routing:'orthogonal',direction:'forward',style:'normal'});
 const r=new DiagramRouter(AvoidLib.getInstance());
 try{
  const original=r.route(before);
  const folded=applyOperations(before,[{action:'collapse',id:'Room',enabled:true}]).model;
  assert.equal(r.route(folded),original);
  r.dispose();assert.deepEqual(r.route(folded),original);
 }finally{r.dispose();}
});
test('regular diagrams still use the compact view without mutating stored geometry',()=>{
 const model=make();delete model.settings.authoredLayout;model.edges.forEach(e=>delete e.authoredPath);
 const folded=applyOperations(model,[{action:'collapse',id:'Room',enabled:true}]).model;
 assert.deepEqual(stripFold(folded),model);
 const shown=presentationModel(folded);
 const box=shown.zones.find(n=>n.id==='Room');
 assert.ok(box.width<290&&box.height<230);
 assert.equal(shown.edges.find(e=>e.id==='SeatExit').source,'Room');
});

test('turning off collapse expands a previously folded zone with unchanged contents, positions and authored routes',()=>{
 const before=make(),folded=applyOperations(before,[{action:'collapse',id:'Room',enabled:true}]).model;
 const only=(m)=>{const c=stripFold(m);delete c.zones.find(n=>n.id==='Room').collapsible;return c;};
 const next=applyOperations(folded,[{action:'update',id:'Room',properties:{collapsible:false}}]).model;
 const room=next.zones.find(n=>n.id==='Room');
 assert.equal(isCollapsible(before,before.zones[1]),true);
 assert.equal(room.collapsible,false);
 assert.equal(room.collapsed,undefined);
 assert.deepEqual(only(next),before);
 assert.deepEqual(presentationModel(next),next);
 assert.deepEqual(validateModel(JSON.parse(JSON.stringify(next))),next);
 assert.match(toMermaid(next),/"collapsible":false/);
 assert.throws(()=>applyOperations(next,[{action:'collapse',id:'Room',enabled:true}]),/stays expanded/);
 assert.deepEqual(applyOperations(next,[{action:'update',id:'Room',properties:{collapsible:true}}]).model,before);
});

test('container nodes can stay expanded independently of zone and nested preferences',()=>{
 const m=make(),seat=m.nodes.find(n=>n.id==='Seat'),box=m.nodes.find(n=>n.id==='Box');
 setNodeContainer(m,seat.id,true,{expand:false});delete seat.containerSize;delete seat.manualSize;
 box.parentId=seat.id;
 for(const e of m.edges)delete e.authoredPath;
 const next=applyOperations(m,[
  {action:'collapse',id:'Closet',enabled:true},
  {action:'update',id:seat.id,properties:{collapsible:false}}
 ]).model;
 assert.equal(next.zones.find(z=>z.id==='Closet').collapsed,true);
 assert.equal(next.nodes.find(n=>n.id===box.id).parentId,seat.id);
 assert.equal(next.nodes.find(n=>n.id===seat.id).container,true);
 assert.ok(presentationModel(next).nodes.some(n=>n.id===box.id));
 assert.throws(()=>applyOperations(next,[{action:'update',id:box.id,properties:{collapsible:false}}]),/Choose a container/);
 setNodeContainer(next,seat.id,false,{expand:false});assert.equal(next.nodes.find(n=>n.id===seat.id).collapsible,undefined);
});
