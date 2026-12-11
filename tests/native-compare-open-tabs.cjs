const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
const fixture={version:1,settings:{view:{x:20,y:25,scale:1},grid:false,guides:true,direction:'LR',layout:'adaptive'},
 nodes:[
  {id:'Intake',label:'Request intake',x:120,y:140,width:200,height:90,shape:'rounded',parentId:null},
  {id:'Gate',label:'Approval',x:560,y:140,width:185,height:90,shape:'rounded',parentId:null}
 ],zones:[],edges:[{id:'Check',source:'Intake',target:'Gate',label:'Review',direction:'forward',style:'normal',routing:'orthogonal'}]};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:920}});
  page.setDefaultTimeout(10000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   window.testTools=new Map();
   Object.defineProperty(navigator,'modelContext',{value:{registerTool(tool){window.testTools.set(tool.name,tool);}}});
  });
  const q=s=>page.locator(s),btn=name=>page.getByRole('button',{name,exact:true});
  const tab=name=>page.getByRole('tab',{name,exact:true});
  const read=()=>page.evaluate(()=>window.testTools.get('get_diagram').execute({}));
  const load=name=>q('#file-input').setInputFiles({name:name+'.mermaid-project.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
  const show=async()=>{await btn('Review').click();await btn('Compare').click();};
  const hide=async()=>{await btn('Close').click();await q('#compare-dialog').waitFor({state:'hidden'});await btn('Back to Edit').click();};
  await page.goto(base+'/viewer.html');await q('#loading').waitFor({state:'hidden'});
  await load('Today');await tab('Today').waitFor();
  await page.waitForFunction(()=>window.testTools.has('get_diagram'));
  await show();assert.equal(await q('#compare-tabs').isVisible(),false);assert.equal(await q('#compare-file').evaluate(e=>document.activeElement===e),true);
  await hide();
  await q('#world .diagram-node[data-object-id=Gate]').click();await page.keyboard.press('Delete');
  await tab('Today · Unsaved changes').waitFor();
  await q('#btn-view-menu').click();await q('[data-command=source]').click();
  const rawDraft='flowchart LR\n  Different[Not applied]';await q('#editor').fill(rawDraft);
  await load('Proposed');await tab('Proposed').waitFor();
  const before=await read();
  await show();
  assert.equal(await q('#compare-tab').evaluate(e=>document.activeElement===e),true);
  assert.deepEqual(await q('#compare-tab option').allTextContents(),['Choose a diagram tab…','Today · Tab 1 · Source draft not applied']);
  assert.equal(await btn('Compare tabs').isDisabled(),true);
  await q('#compare-tab').selectOption({label:'Today · Tab 1 · Source draft not applied'});
  await btn('Compare tabs').click();await q('#compare-output').waitFor();
  assert.match(await q('#compare-summary').innerText(),/^2 added · 0 removed · 0 changed · 0 layout only$/);
  assert.match(await q('#compare-rows').innerText(),/Approval/);
  assert.doesNotMatch(await q('#compare-rows').innerText(),/Not applied/);
  assert.match(await q('#compare-baseline-name').innerText(),/^Today · Tab 1/);
  await hide();const after=await read();
  assert.deepEqual(after.model,before.model);assert.deepEqual(after.selection,before.selection);
  assert.equal(await tab('Proposed').getAttribute('aria-selected'),'true');
  await tab('Today · Unsaved changes').click();assert.equal(await q('#editor').inputValue(),rawDraft);assert.equal(await q('#world .diagram-node[data-object-id=Gate]').count(),0);
  await page.keyboard.press('Control+z');assert.equal(await q('#world .diagram-node[data-object-id=Gate]').count(),1);
  assert.deepEqual(errors,[]);
  console.log('PASS open-tab comparison: no extra picker with one tab; validated canvas reflects unsaved edits; raw source excluded; no tab switch, overwrite or lost Undo.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
