const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
const p=(x,y)=>({x,y}),n=(id,x,y)=>({id,label:id,x,y,width:100,height:72,shape:'rectangle'});
const fixture={title:'Test routing recovery',format:'studio-imagined',version:1,diagram:{
 nodes:[n('A',20,20),n('B',245,200),n('C',430,20),n('D',655,200),n('E',850,20),n('F',1075,200)],zones:[],
 connections:[
  {id:'Good',source:'A',target:'B',sourceSide:'south',targetSide:'north',points:[p(70,92),p(70,145),p(295,145),p(295,200)]},
  {id:'OffPort',source:'C',target:'D',sourceSide:'south',targetSide:'north',points:[p(480,91),p(705,91),p(705,200)]},
  {id:'Reversed',source:'E',target:'F',sourceSide:'south',targetSide:'north',points:[p(900,92),p(900,67),p(1125,67),p(1125,200)]},
 ]}};
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try {
 const page=await b.newPage({viewport:{width:1650,height:1150},acceptDownloads:true});page.setDefaultTimeout(9000);
 await page.addInitScript(()=>{window.showOpenFilePicker=undefined;window.showSaveFilePicker=undefined;});
 await page.goto(base+'/viewer.html');await page.waitForFunction(()=>!document.querySelector('#file-input')?.disabled);
 const filename=process.env.IMAGINED_FILE;
 const supplied=filename?JSON.parse(fs.readFileSync(filename)):fixture;
 const expected=filename?['C8','C14','C15','C24','C25','C34','C66','C67']:['OffPort','Reversed'];
 const useFile=()=>page.locator('#file-input').setInputFiles(filename||{name:'route-check.imagined.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(supplied))});
 const dlg=page.getByRole('dialog',{name:'Connector routes need attention'});
 const tabCount=await page.locator('#diagram-tab-list [role=tab]').count();
 await useFile();await dlg.waitFor();
 assert.deepEqual((await dlg.locator('li').allTextContents()).map(s=>s.split(' · ')[0]),expected);
 await page.keyboard.press('Escape');await dlg.waitFor({state:'hidden'});
 assert.equal(await page.locator('#diagram-tab-list [role=tab]').count(),tabCount);
 await useFile();await dlg.getByRole('button',{name:'Reroute and open copy'}).click();
 await page.waitForFunction(n=>document.querySelector('#status').textContent.includes('Automatically routed '+n+' connectors'),expected.length);
 assert.equal(await page.locator('#diagram-tab-list [role=tab]').count(),tabCount+1);
 await page.waitForFunction(c=>document.querySelector('#counts').textContent.includes(c),supplied.diagram.nodes.length+' nodes · '+supplied.diagram.connections.length+' edges');
 const {validateModel}=await import('../core.mjs'),{openDrawingEnvelope}=await import('../drawing-skill.mjs');
 const source=openDrawingEnvelope(supplied,undefined,{repairRouteEnds:true,rerouteInvalidPaths:true}).model;
 const dl=page.waitForEvent('download');await page.locator('#btn-save').click();
 const chunks=[];for await(const x of await (await dl).createReadStream())chunks.push(x);
 const saved=validateModel(JSON.parse(Buffer.concat(chunks).toString()));
 assert.deepEqual(saved.nodes,source.nodes);assert.deepEqual(saved.zones,source.zones);assert.deepEqual(saved.edges,source.edges);
 const d=await page.locator('.edge-line[data-edge-id="'+expected[0]+'"]').getAttribute('d');assert.ok(d?.length>12);
 console.log('PASS: all affected routes listed; Escape preserves current tab; opt-in opens detached editable file with unrelated geometry intact.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
