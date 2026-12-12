import test from 'node:test';
import assert from 'node:assert/strict';
import {toolbarCapacity} from '../contextual-icons.mjs';
test('selection toolbar reserves an overflow slot only if not all tools fit',()=>{
 const fit=space=>toolbarCapacity(5,space,34,4);
 assert.equal(fit(186),5);
 assert.equal(fit(185),3);
 assert.equal(fit(151),3);
 assert.equal(fit(148),3);
 assert.equal(fit(147),2);
 assert.equal(fit(34),0);
 assert.equal(fit(0),0);
 assert.equal(toolbarCapacity(0,0,34,4),0);
});
