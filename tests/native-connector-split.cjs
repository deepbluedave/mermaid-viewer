// Serve the repository over HTTP; all work is in an ephemeral browser context.
const assert=require('node:assert/strict');
const {readFile}=require('node:fs/promises');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});try{
  const p=await b.newPage({viewport:{width:1363,height:936},acceptDownloads:true});p.setDefaultTimeout(6500);
  await p.addInitScript(()=>{window.showSaveFilePicker=undefined;});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));const q=s=>p.locator(s);
  await p.goto(base+'/viewer.html');await q('#loading').waitFor({state:'hidden'});
  await p.getByRole('button',{name:'Examples',exact:true}).click();await p.getByText('AWS architectures',{exact:true}).last().click();
  await p.getByRole('button',{name:'Open example copy: AWS: Three-AZ web workload'}).click();
  await q('[data-object-id=EC2B]').first().waitFor();
  await q('#btn-hide-hierarchy').click();await q('#btn-close-properties').click();await q('#btn-fit').click();
  const nodeCount=()=>q('#world .diagram-node').count(), edgeCount=()=>q('#world .diagram-edge').count();
  const snapshot=async()=>{const [d]=await Promise.all([p.waitForEvent('download'),q('#btn-save').click()]);return JSON.parse(await readFile(await d.path(),'utf8'));};
  const untouched=await snapshot(),beforeN=await nodeCount(),beforeE=await edgeCount();
  const title='Insert step into connector',dialog=p.getByRole('dialog',{name:title,exact:true});
  const ingress=q('.edge-label').filter({hasText:'HTTPS'}).first();
  async function open(){await ingress.click({button:'right'});await p.getByRole('menuitem',{name:'Insert step here…',exact:true}).click();await dialog.waitFor();}
  await open();
  await dialog.getByRole('textbox',{name:'Step name'}).fill('Ingress check');
  await q('.split-step-preview').waitFor();
  assert.equal(await nodeCount(),beforeN);assert.equal(await edgeCount(),beforeE);
  await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.equal(await q('.split-step-preview').count(),0);
  assert.deepEqual(await snapshot(),untouched);
  await open();await dialog.getByRole('textbox',{name:'Step name'}).fill('Ingress check');
  await dialog.getByRole('combobox',{name:/keep the original/i}).selectOption('after');
  await dialog.getByRole('button',{name:'Insert step',exact:true}).click();
  assert.equal(await nodeCount(),beforeN+1);assert.equal(await edgeCount(),beforeE+1);
  const split=await snapshot(),step=split.nodes.find(n=>n.label==='Ingress check'),edge=untouched.edges.find(e=>e.label==='HTTPS');
  assert.ok(step);
  const first=split.edges.find(e=>e.id===edge.id),second=split.edges.find(e=>e.source===step.id);
  assert.equal(first.label,'');assert.equal(first.target,step.id);assert.equal(second.label,'HTTPS');assert.equal(second.target,edge.target);
  assert.equal(first.sourceSide,edge.sourceSide);assert.equal(second.targetSide,edge.targetSide);
  for(const old of untouched.nodes){const next=split.nodes.find(n=>n.id===old.id);assert.deepEqual([next.x,next.y,next.width,next.height],[old.x,old.y,old.width,old.height]);}
  const zoneGeometry=m=>m.zones.map(({id,x,y,width,height})=>[id,x,y,width,height]);assert.deepEqual(zoneGeometry(split),zoneGeometry(untouched));
  await q('#btn-undo').click();assert.equal(await nodeCount(),beforeN);assert.equal(await edgeCount(),beforeE);assert.deepEqual(await snapshot(),untouched);
  await q('#btn-redo').click();assert.equal(await nodeCount(),beforeN+1);assert.equal(await edgeCount(),beforeE+1);
  await q('#btn-review-workspace').click();await q('.edge-label').filter({hasText:'HTTPS'}).first().click({button:'right'});
  assert.equal(await dialog.isVisible(),false);assert.equal(await nodeCount(),beforeN+1);assert.deepEqual(errors,[]);
  console.log('PASS AWS Three-AZ HTTPS: preview/cancel, choose downstream context, no unrelated geometry change, single Undo/Redo and Review lockout.');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
