import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fitLabelHeight} from '../fit-label-height.mjs';
const card=(patch={})=>({id:'A',x:120,y:140,width:160,height:210,shape:'rounded',label:'One line',...patch});
test('fits the wrapped label at the current width without moving it',()=>{
 const n=card({label:'Make sure the approval belongs to the right person',labelIcon:'studio:human',textFormat:'markdown'});
 assert.ok(fitLabelHeight(n,17)); assert.deepEqual([n.x,n.y,n.width],[120,140,160]);
 assert.ok(n.height<210&&n.height>50);
 assert.deepEqual(n.manualSize,{width:160,height:n.height});assert.equal(fitLabelHeight(n,17),false);
});
test('grows for the displayed description instead of using the hidden label',()=>{
 const n=card({height:54,label:'A',description:'One\nTwo\nThree\nFour',showDescription:true});
 assert.ok(fitLabelHeight(n,17));assert.equal(n.height,120);
 assert.deepEqual([n.x,n.y,n.width],[120,140,160]);
});
test('does not silently widen for long words or change non-box shapes',()=>{
 for(const [n,error] of [[card({label:'CapacityWithoutAWordBoundary'.repeat(3)}),/wider/],[card({shape:'circle'}),/rectangular/],[card({container:true}),/container/]]){
  const before=structuredClone(n);assert.throws(()=>fitLabelHeight(n,17),error);assert.deepEqual(n,before);
 }
});
