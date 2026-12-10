import assert from 'node:assert/strict';
import test from 'node:test';
import {fitPresentation,transformPresentation} from '../presentation-view.mjs';

test('fit centers the visible diagram while preserving aspect and margins',()=>{
  const box={x:-130,y:80,width:700,height:600},width=380,height=620;
  const {scale,x,y}=fitPresentation(box,width,height);
  assert.ok(x+box.x*scale>0&&x+(box.x+box.width)*scale<width);
  assert.ok(y+box.y*scale>0&&y+(box.y+box.height)*scale<height);
  assert.equal(x+(box.x+box.width/2)*scale,width/2);
  assert.equal(y+(box.y+box.height/2)*scale,height/2);
});
test('pointer zoom and pinch preserve the diagram point under the gesture',()=>{
  const before={x:20,y:40,scale:2},from={x:100,y:200},to={x:120,y:280};
  const after=transformPresentation(before,40,from,to);
  assert.deepEqual(after,{scale:8,x:-200,y:-360});
  assert.deepEqual(before,{x:20,y:40,scale:2});
});
