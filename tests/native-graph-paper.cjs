const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
const node=(id,label,x,y)=>({id,label,x,y,width:140,height:60,shape:'rounded',backgroundColor:'#fcc151',...(id==='A'?{labelIcon:'studio:agent'}:{})});
const p=(...pairs)=>pairs.map(([x,y])=>({x,y}));
const drawing={format:'studio-imagined',version:1,title:'Graph Paper test',diagram:{
 zones:[{id:'Z',label:'Test zone',x:400,y:20,width:260,height:250}],
 nodes:[node('A','Station boards',30,90),node('B','Journey planners',30,200),{...node('C','Delivery receipts',470,145),parentId:'Z'}],
 connections:[
  {id:'First',source:'A',target:'C',sourceSide:'east',targetSide:'west',points:p([170,120],[340,120],[340,175],[470,175]),label:'Receipts',color:'#bf1233'},
  {id:'Second',source:'B',target:'C',sourceSide:'east',targetSide:'west',points:p([170,230],[340,230],[340,175],[470,175]),color:'#db2482'}
 ]
}};
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:1500,height:950}});page.setDefaultTimeout(8000);
 await page.addInitScript(()=>{window.tools={};Object.defineProperty(document,'modelContext',{value:{registerTool(t){window.tools[t.name]=t;}}});});
 const q=s=>page.locator(s),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const call=(name,args={})=>page.evaluate(({name,args})=>window.tools[name].execute(args),{name,args});
 const open=(data)=>q('#file-input').setInputFiles({name:'graph.imagined.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 const toggle=async()=>{await q('#btn-view-menu').click();await page.getByRole('menuitemcheckbox',{name:'Graph Paper view'}).click();};
 await page.goto(base+'/viewer.html');await q('#loading').waitFor({state:'hidden'});
 await open(drawing);await q('.diagram-node[data-object-id=C]').waitFor();
 assert.equal(await q('[data-collapse]').count(),0);
 const readGeometry=()=>q('.edge-line').evaluateAll(list=>list.map(el=>el.getAttribute('d')));
 const geometry=await readGeometry(),before=await call('get_diagram');
 await toggle();
 assert.equal(await q('.graph-paper-scene').count(),1);
 assert.deepEqual(await readGeometry(),geometry);
 assert.equal(await q('.graph-port').count(),3);
 assert.ok(await q('.graph-bend').count()>=3);
 assert.equal(await q('.graph-shared-hit').count(),1);
 await q('.graph-shared-hit').hover({force:true});
 assert.match(await q('[data-graph-inspector]').innerText(),/First: Station boards → Delivery receipts[\s\S]*Second: Journey planners → Delivery receipts/);
 await q('.graph-shared-hit').focus();
 assert.equal(await q('[data-graph-inspector]').isVisible(),true);
 assert.equal(await q('.edge-label').getAttribute('data-label-placement'),'Studio-placed label');
 assert.equal(await q('.label-icon').evaluate(el=>getComputedStyle(el).visibility),'hidden');
 assert.match(await q('.zone-header').evaluate(el=>getComputedStyle(el).fill),/graph-paper-hatch/);
 const after=await call('get_diagram');assert.equal(after.revision,before.revision);assert.deepEqual(after.model,before.model);
 const exported=await call('export_diagram',{format:'svg'});assert.match(JSON.stringify(exported),/Station boards/);assert.doesNotMatch(JSON.stringify(exported),/graph-paper/);
 await toggle();assert.equal(await q('.graph-paper-scene').count(),0);assert.deepEqual(await readGeometry(),geometry);
 assert.equal(await q('.label-icon').evaluate(el=>getComputedStyle(el).visibility),'visible');
 const opted=structuredClone(drawing);opted.diagram.zones[0].collapsible=true;
 await open(opted);await q('[data-collapse]').first().waitFor({state:'visible'});
 if(process.env.RAIL_FIXTURE){
   const rail=JSON.parse(fs.readFileSync(process.env.RAIL_FIXTURE,'utf8'));await open(rail);
   await q('.diagram-node').first().waitFor();
   await page.waitForFunction(()=>document.querySelectorAll('.diagram-node').length===45);
   await toggle();
   assert.equal(await q('.edge-line').count(),67);
   assert.equal(await q('.zone-header').count(),6);
   assert.equal(await q('.edge-label[data-label-placement]').count(),53);
   assert.ok(await q('.graph-shared-hit').count()>0);
   if(process.env.GRAPH_SCREENSHOT){
     const receipts=q('.graph-shared-hit[data-shared-description*="C52:"][data-shared-description*="C53:"][data-shared-description*="C54:"]').first();
     const bounds=await receipts.boundingBox();
     await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
     await page.mouse.wheel(0,-760);
     await page.waitForFunction(()=>parseInt(document.querySelector('#zoom-text').textContent,10)>50);
     const level=await receipts.boundingBox();
     await page.mouse.move(level.x+level.width/2,level.y+level.height/2);
     assert.match(await q('[data-graph-inspector]').innerText(),/Station boards/);
     await q('#viewport').screenshot({path:process.env.GRAPH_SCREENSHOT});
   }
 }
 assert.deepEqual(errors,[]);
 console.log('PASS Graph Paper toggle, route/label overlays, accessible shared runs, unchanged history/export, collapse defaults and optional dense rail fixture');
}finally{await browser.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
