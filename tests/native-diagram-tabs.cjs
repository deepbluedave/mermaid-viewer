// Run against the local Studio server, in Chromium (not a DOM mock).
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=(process.env.DIAGRAM_URL||'http://127.0.0.1:8000')+'/viewer.html';
const fixture=name=>({version:1,settings:{view:{x:16,y:30,scale:1},grid:false,guides:true,direction:'LR',layout:'adaptive'},
  nodes:['Node','Result'].map((prefix,i)=>({id:i?'Other':'Common',label:prefix+' '+name,x:110+390*i,y:125,width:170,height:80,shape:'rounded',parentId:null})),
  zones:[],edges:[{id:'Route',source:'Common',target:'Other',label:'Go',direction:'forward',style:'normal',routing:'orthogonal'}]});
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{
  const page=await browser.newPage({viewport:{width:1500,height:950},acceptDownloads:true});page.setDefaultTimeout(12000);const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    Object.defineProperty(window,'showOpenFilePicker',{value:undefined});Object.defineProperty(window,'showSaveFilePicker',{value:undefined});
    const tools=new Map();window.diagramTestTools=tools;
    Object.defineProperty(navigator,'modelContext',{value:{registerTool(tool){tools.set(tool.name,tool);}}});
  });
  const q=s=>page.locator(s),button=(name,opts={})=>page.getByRole('button',{name,exact:true,...opts}),click=s=>q(s).click();
  const tab=name=>page.getByRole('tab',{name,exact:true}),active=name=>tab(name).and(q('[aria-selected=true]')).waitFor();
  const count=async n=>{await page.waitForFunction(n=>document.querySelectorAll('#diagram-tab-list [role=tab]').length===n,n);};
  const load=async name=>q('#file-input').setInputFiles({name:name+'.mermaid-project.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture(name)))});
  const chart=async text=>assert.match(await q('#world').textContent(),new RegExp(text));
  const read=()=>page.evaluate(()=>window.diagramTestTools.get('get_diagram').execute({}));
  const node=()=>q('#world .diagram-node[data-object-id=Common]');
  const changed=async name=>{await node().click();await page.keyboard.press('Delete');await active(name+' · Unsaved changes');assert.equal(await node().count(),0);};
  await page.goto(base);await active('Untitled');await load('Alpha');await active('Alpha');await chart('Node Alpha');await count(1);
  await page.waitForFunction(()=>window.diagramTestTools.has('get_diagram'));
  const revisionAlpha=(await read()).revision;
  await changed('Alpha');await click('#btn-zoom-in');const view=await q('#world').getAttribute('transform');
  await load('Beta');await active('Beta');await chart('Node Beta');await count(2);assert.ok(await q('#btn-undo').isDisabled());
  const stale=await page.evaluate(revision=>window.diagramTestTools.get('edit_diagram').execute({expectedRevision:revision,operations:[{type:'delete',id:'Common'}]}),revisionAlpha);
  assert.match(stale.error,/stale diagram revision/i);await chart('Node Beta');
  await tab('Alpha · Unsaved changes').click();assert.equal(await node().count(),0);assert.equal(await q('#world').getAttribute('transform'),view);
  await page.keyboard.press('Control+z');await chart('Node Alpha');assert.equal(await q('#world').getAttribute('transform'),view);
  await tab('Beta').click();await button('Review').click();await click('#btn-zoom-out');const review=await q('#world').getAttribute('transform');
  await tab('Alpha').click();assert.match(await q('#status').textContent(),/Showing Alpha/);await button('Review').waitFor();await tab('Beta').click();await button('Back to Edit').waitFor();assert.equal(await q('#world').getAttribute('transform'),review);
  await page.keyboard.press('ArrowLeft');await active('Alpha');
  await button('New diagram tab').click();await count(3);await active('Untitled');assert.equal(await q('#world [data-object-id]').count(),0);
  await tab('Alpha').click();await changed('Alpha');await tab('Untitled').click();await button('Close Alpha').click();
  await page.getByRole('heading',{name:'Unsaved changes'}).waitFor();await button('Cancel').click();await active('Untitled');await count(3);
  await button('Close Alpha').click();const [download]=await Promise.all([page.waitForEvent('download'),button('Save and continue').click()]);
  const saved=JSON.parse(await fs.readFile(await download.path(),'utf8'));assert.deepEqual(saved.nodes.map(n=>n.label),['Result Alpha']);await count(2);await active('Untitled');
  await tab('Beta').click();await q('#file-input').setInputFiles({name:'Bogus.json',mimeType:'application/json',buffer:Buffer.from('not a diagram')});
  await q('#error-banner').waitFor();await active('Beta');await count(2);await chart('Node Beta');await button('Back to Edit').click();
  await q('#file-input').setInputFiles({name:'Bogus.mmd',mimeType:'text/plain',buffer:Buffer.from('invalid Mermaid flowchart')});
  await q('#error-banner').waitFor();await active('Beta');await count(2);await chart('Node Beta');
  // Unapplied source remains in the originating tab and survives browser recovery.
  await click('#btn-view-menu');await click('[data-command=source]');
  const draft='flowchart LR\n  P[Draft never applied]';await q('#editor').fill(draft);await active('Beta · Unsaved changes');
  await tab('Untitled').click();assert.notEqual(await q('#editor').inputValue(),draft);
  await load('Gamma');await active('Gamma');await changed('Gamma');await tab('Beta · Unsaved changes').click();assert.equal(await q('#editor').inputValue(),draft);
  await button('Close Beta').click();await page.getByRole('heading',{name:'Unsaved changes'}).waitFor();assert.ok(await button('Save and continue').isDisabled());await button('Cancel').click();await active('Beta · Unsaved changes');
  await button('Examples').click();await page.getByText('AWS architectures',{exact:true}).last().click();await page.getByRole('button',{name:'Open example copy: AWS: Three-AZ web workload'}).click();
  await active('AWS: Three-AZ web workload');assert.equal(await tab('Beta · Unsaved changes').count(),1);assert.equal(await tab('Gamma · Unsaved changes').count(),1);
  if(process.env.TABS_PNG)await page.screenshot({path:process.env.TABS_PNG});
  page.once('dialog',dialog=>dialog.accept());await page.reload();await active('Untitled');
  for(let i=0;i<2;i++){await click('#file-notice-toggle');await button('Restore recovery').click();}
  await count(2);await tab('Beta · Unsaved changes').click();assert.equal(await q('#editor').inputValue(),draft);await tab('Gamma · Unsaved changes').click();await chart('Result Gamma');assert.equal(await node().count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS diagram tabs: active-only WebMCP and stale revision rejection, three diagrams, undo and zoom isolation, per-tab Review/keyboard, guarded drafts and saves, invalid rollback, Examples, two isolated recovery copies.');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
