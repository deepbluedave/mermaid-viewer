// Run against a local server with Playwright installed. Optional browser path:
// DIAGRAM_URL=http://127.0.0.1:8000 CHROMIUM_PATH=/path/to/chromium node tests/native-find.cjs
const assert=require('node:assert/strict');
const {readFile}=require('node:fs/promises');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const endpoint=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
const node=(id,label,x,y,parentId=null)=>({id,label,shape:'rectangle',x,y,width:120,height:54,parentId});
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1360,height:800}});
  page.setDefaultTimeout(6000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  // Exercise the actual browser registration/host integration when native WebMCP
  // isn't enabled. The stub provides only the browser registration contract.
  await page.addInitScript(()=>{const tools={};Object.defineProperty(document,'modelContext',{value:{registerTool(t){tools[t.name]=t.execute;}}});window.diagramTools=tools;window.showOpenFilePicker=undefined;window.showSaveFilePicker=undefined;});
  const call=(name,input={})=>page.evaluate(({name,input})=>window.diagramTools[name](input),{name,input});
  const fixture={version:1,settings:{direction:'TD',layout:'adaptive',grid:false,view:{x:20,y:20,scale:1}},nodes:[
    {...node('N','Deeply hidden',1800,150,'A'),notes:'Hidden note phrase'},
    node('B','Public node',100,100)
  ],zones:[{id:'A',label:'Section A',parentId:null,x:1740,y:80,width:300,height:230,collapsed:true}],edges:[]};
  const selectFile=payload=>page.locator('#file-input').setInputFiles({name:'find-demo.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(payload))});
  await page.goto(endpoint+'/viewer.html');await page.waitForFunction(()=>document.body.dataset.webmcp==='available');
  await selectFile(fixture);await page.waitForFunction(()=>document.querySelector('#file-name').textContent==='find-demo.json');
  await page.getByRole('button',{name:'Select Public node'}).click();
  await page.getByRole('button',{name:'Add attribute'}).click();await page.getByLabel('Name',{exact:true}).fill('Owner');await page.getByLabel('Value',{exact:true}).fill('IAM');
  await page.getByRole('button',{name:'Save attribute'}).click();assert.equal((await call('get_diagram')).model.nodes[1].attributes[0].value,'IAM');
  await page.locator('#btn-undo').click();assert.equal((await call('get_diagram')).model.nodes[1].attributes,undefined);
  await page.locator('#btn-redo').click();assert.equal((await call('get_diagram')).model.nodes[1].attributes[0].value,'IAM');
  await page.getByRole('button',{name:'Add attribute'}).click();await page.getByLabel('Name',{exact:true}).fill('OWNER');await page.getByRole('button',{name:'Save attribute'}).click();
  assert.match(await page.locator('.attribute-form [role=alert]').textContent(),/unique/);await page.locator('.attribute-form').getByRole('button',{name:'Cancel'}).click();

  const before=await call('get_diagram');
  await page.locator('#btn-view-menu').click();await page.getByRole('menuitem',{name:/Find in diagram/}).click();
  const search=page.getByRole('searchbox',{name:'Search the diagram'});
  assert.equal(await search.evaluate(n=>document.activeElement===n),true);
  await search.fill('hidden note');await search.press('Enter');await page.locator('#find-scene-preview .diagram-node.selected[data-object-id=N]').waitFor();
  assert.equal(await page.locator('#find-scene-preview .diagram-node.selected').count(),1);
  await page.keyboard.press('Escape');await page.locator('#find-dialog').waitFor({state:'hidden'});await page.locator('#find-scene-preview').waitFor({state:'detached'});
  const after=await call('get_diagram');assert.deepEqual(after.model,before.model);assert.equal(after.revision,before.revision);assert.deepEqual(after.selection,before.selection);
  const matches=await call('find_in_diagram',{query:'owner:iam'});assert.deepEqual(matches.matches.map(x=>x.id),['B']);
  await page.keyboard.press('Control+Shift+F');await search.fill('hidden note');await search.press('Enter');await page.getByRole('button',{name:'Expand and select'}).click();
  await page.locator('#world .diagram-node.selected[data-object-id=N]').waitFor();
  await page.locator('#btn-undo').click();assert.equal((await call('get_diagram')).model.zones[0].collapsed,true);

  let current=await call('get_diagram');
  await call('edit_diagram',{expectedRevision:current.revision,operations:[{action:'update',id:'N',properties:{attributes:[{name:'Evidence',value:'Preliminary'}]}}]});
  const stale=await call('edit_diagram',{expectedRevision:current.revision,operations:[{action:'update',id:'N',properties:{attributes:null}}]});assert.equal(stale.ok,false);
  assert.equal((await call('find_in_diagram',{query:'Evidence: preliminary'})).matches[0].id,'N');
  const project=await call('export_diagram',{format:'json'});assert.equal(JSON.parse(project.content).nodes[0].attributes[0].name,'Evidence');
  const downloadPromise=page.waitForEvent('download');await page.locator('#btn-save').click();const download=await downloadPromise;
  await page.locator('#file-input').setInputFiles({name:'reopened.json',mimeType:'application/json',buffer:await readFile(await download.path())});
  await page.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#file-name').textContent==='reopened.json');
  assert.deepEqual((await call('get_diagram')).model.nodes[0].attributes,[{name:'Evidence',value:'Preliminary'}]);
  await page.setViewportSize({width:390,height:700});
  await page.locator('#btn-view-menu').click();await page.getByRole('menuitem',{name:/Find in diagram/}).click();
  await search.fill('Public node');await search.press('Enter');await page.locator('#find-scene-preview .diagram-node.selected[data-object-id=B]').waitFor();
  const bounds=await page.locator('#find-dialog').boundingBox();assert(bounds.width<=390&&bounds.x>=0);
  assert.deepEqual(errors,[]);
  console.log('Find and metadata browser smoke passed (desktop, small viewport, native controls and registered WebMCP handlers).');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
