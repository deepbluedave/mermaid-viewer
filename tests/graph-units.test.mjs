import test from 'node:test';
import assert from 'node:assert/strict';
import {validGraphUnits,graphUnitGrid,rulerTicks,formatGraphUnit} from '../graph-units.mjs';
import {emptyModel,validateModel} from '../core.mjs';

test('calibrated grid and ruler share an origin and exact units across panning and zoom',()=>{
 assert.deepEqual(graphUnitGrid(100,1),{step:.2,pixels:20});
 assert.deepEqual(graphUnitGrid(100,.2),{step:1,pixels:20});
 assert.deepEqual(graphUnitGrid(24,1.25),{step:1,pixels:30});
 assert.deepEqual(rulerTicks(120,300,20,.2,0),[{position:20,value:-1},{position:120,value:0},{position:220,value:1}]);
 assert.deepEqual(rulerTicks(-40,300,20,1,42),[{position:60,value:5},{position:160,value:10},{position:260,value:15}]);
 assert.equal(formatGraphUnit(.20000000000000003),'0.2');
});
test('scale is optional and survives native JSON validation with invalid inputs rejected',()=>{
 const m=emptyModel();
 assert.equal(validateModel(m).settings.graphUnits,undefined);
 m.settings.graphUnits={unit:'m',unitsPer:100};
 assert.deepEqual(validateModel(JSON.parse(JSON.stringify(m))).settings.graphUnits,m.settings.graphUnits);
 for(const value of [null,{},[],{unit:'kg',unitsPer:100},{unit:'m',unitsPer:'100'},{unit:'m',unitsPer:0},{unit:'ft',unitsPer:Infinity},{unit:'in',unitsPer:24,other:1}]){
  assert.equal(validGraphUnits(value),false);
  m.settings.graphUnits=value;
  assert.throws(()=>validateModel(m),/Graph Paper scale/);
 }
});
