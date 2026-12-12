const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8156';
const fixture={format:'studio-imagined',version:1,title:'Townhouse dimensions test',diagram:{
 zones:[{id:'Floor',label:'Ground floor',x:0,y:0,width:1500,height:400}],
 nodes:[{id:'Room',label:'Kitchen',x:650,y:65,width:400,height:230,parentId:'Floor'}],
 connections:[]
}};
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:1500,height:950}});page.setDefaultTimeout(9000);
 await page.addInitScript(()=>{window.measureTools={};Object.defineProperty(document,'modelContext',{value:{registerTool(t){window.measureTools[t.name]=t;}}});});
 const q=s=>page.locator(s),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const call=(name,args={})=>page.evaluate(({name,args})=>window.measureTools[name].execute(args),{name,args});
 const open=(data,name='floor.imagined.json')=>q('#file-input').setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 const toggle=async()=>{await q('#btn-view-menu').click();await page.getByRole('menuitemcheckbox',{name:'Graph Paper view'}).click();};
 await page.goto(base+'/viewer.html');await q('#loading').waitFor({state:'hidden'});
 await open(fixture);await q('.diagram-node[data-object-id=Room]').waitFor();
 assert.equal(await q('#btn-graph-units').isVisible(),false);
 await toggle();assert.equal(await q('#graph-unit-rulers').isVisible(),false);
 const before=(await call('get_diagram')).model;
 async function setUnits(unit,value){
   await q('#btn-graph-units').click();
   await q('#graph-unit-name').selectOption(unit);
   if(unit)await q('#graph-unit-amount').fill(String(value));
   await page.getByRole('button',{name:'Apply scale'}).click();
 }
 await setUnits('m',100);
 assert.ok(await q('#graph-unit-rulers').isVisible());
 const after=(await call('get_diagram')).model;
 assert.deepEqual(after.settings.graphUnits,{unit:'m',unitsPer:100});
 assert.deepEqual(after.nodes,before.nodes);
 assert.deepEqual(after.zones,before.zones);
 assert.deepEqual(after.edges,before.edges);
 await q('.diagram-zone[data-object-id=Floor] > rect.zone-header').click({position:{x:7,y:9}});
 assert.match(await q('#graph-units-summary').innerText(),/Selected: 15 × 4 m/);
 let beforeTicks=await q('.graph-units-x').innerText();
 await q('#btn-zoom-in').click({clickCount:3});
 assert.notEqual(await q('.graph-units-x').innerText(),beforeTicks);
 if(process.env.MEASURE_SCREENSHOT)await q('#viewport').screenshot({path:process.env.MEASURE_SCREENSHOT});
 const project=JSON.parse((await call('export_diagram',{format:'json'})).content);
 assert.deepEqual(project.settings.graphUnits,{unit:'m',unitsPer:100});
 assert.doesNotMatch((await call('export_diagram',{format:'svg'})).content,/graph-units-rulers/);
 await toggle();assert.equal(await q('#graph-unit-rulers').isVisible(),false);
 await toggle();assert.equal(await q('#graph-unit-rulers').isVisible(),true);
 await setUnits('',null);assert.equal(await q('#graph-unit-rulers').isVisible(),false);
 await q('#btn-undo').click();assert.equal(await q('#graph-unit-rulers').isVisible(),true);
 await q('#btn-new-tab').click();assert.equal(await q('#graph-unit-rulers').isVisible(),false);
 await open(project,'roundtrip.mermaid-project.json');await q('#graph-unit-rulers').waitFor();
 await q('#btn-graph-units').click();await q('#graph-unit-name').selectOption('ft');await q('#graph-units-cancel').click();
 assert.deepEqual((await call('get_diagram')).model.settings.graphUnits,{unit:'m',unitsPer:100});
 assert.deepEqual(errors,[]);
 console.log('PASS optional units, calibrated rulers and dimensions, zoom, native project roundtrip, tab isolation, undo and unmodified SVG');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
