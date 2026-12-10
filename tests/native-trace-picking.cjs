const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:1363,height:936}});
    page.setDefaultTimeout(8500);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      const tools={};Object.defineProperty(document,'modelContext',{value:{registerTool(t){tools[t.name]=t;}}});window.traceTestTools=tools;
    });
    const q=s=>page.locator(s),btn=name=>page.getByRole('button',{name,exact:true}),click=selector=>q(selector).click();
    await page.goto(base+'/viewer.html');await q('#loading').waitFor({state:'hidden'});
    await btn('Examples').click();
    await page.getByText('AWS architectures',{exact:true}).last().click();
    await btn('Open example copy: AWS: Three-AZ web workload').click();
    const node=id=>q('.diagram-node[data-object-id="'+id+'"]');
    await node('Users').waitFor();
    await click('#btn-review-workspace');
    const snapshot=()=>page.evaluate(()=>window.traceTestTools.get_diagram.execute({}));
    const before=await snapshot();
    await click('#btn-quick-trace');
    await click('#trace-pick');assert.match(await q('#trace-pick-hint').textContent(),/starting/);
    const makePoint=async loc=>{const r=await loc.boundingBox();return{x:r.x+r.width*.5,y:r.y+r.height*.5};};
    const users=await makePoint(node('Users'));
    await page.mouse.move(users.x,users.y);await page.mouse.down();await page.mouse.move(users.x+42,users.y+36,{steps:6});await page.mouse.up();
    assert.equal(await q('#trace-source').inputValue(),'','drag pans without selecting its start');
    await node('Users').click();assert.equal(await q('#trace-source').inputValue(),'Users');assert.match(await q('#trace-pick-hint').textContent(),/destination/);
    await node('Users').click();assert.match(await q('#trace-pick-hint').textContent(),/different/);
    await node('EC2B').click();
    assert.equal(await q('#trace-target').inputValue(),'EC2B');
    assert.match(await q('#trace-summary').textContent(),/2 connections/);
    assert.match(await q('#trace-narrative').textContent(),/Users.*Elastic Load Balancing.*Amazon EC2.*AZ B/);
    assert.equal(await q('.diagram-edge.trace-active').count(),2);
    const recorded=await snapshot();assert.equal(recorded.revision,before.revision);assert.deepEqual(recorded.model,before.model);
    await click('#trace-pick');await page.keyboard.press('Escape');
    assert.equal(await q('#trace-pick').getAttribute('aria-pressed'),'false');
    assert.equal(await q('#trace-target').inputValue(),'EC2B','cancellation does not erase existing endpoints');
    await q('#trace-target-search').fill('ec2 az c');
    const filtered=await q('#trace-target option').allTextContents();
    assert(filtered.some(x=>x.includes('EC2C'))&&!filtered.some(x=>x.includes('EC2A')));
    await q('#trace-target-search').press('Enter');
    assert.equal(await q('#trace-target').inputValue(),'EC2C');
    assert.match(await q('#trace-narrative').textContent(),/AZ C/);
    await click('#trace-pick');await node('Users').focus();await page.keyboard.press('Enter');
    assert.equal(await q('#trace-source').inputValue(),'Users');
    await node('EC2A').focus();await page.keyboard.press('Enter');
    assert.equal(await q('#trace-target').inputValue(),'EC2A');
    await click('#trace-close');assert.equal(await q('.trace-active,.trace-awaiting').count(),0);
    assert.deepEqual(errors,[]);
    if(process.env.TRACE_SCREENSHOT){await click('#btn-quick-trace');await page.screenshot({path:process.env.TRACE_SCREENSHOT});}
    console.log('PASS: Three-AZ Review canvas clicks/keyboard, drag pan, cancellation, zone-aware search, narrator, no model edit.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
