// Start a local HTTP server in the project root. Override DIAGRAM_URL,
// PLAYWRIGHT_PATH or CHROMIUM_PATH to use an existing browser test setup.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:1363,height:936},acceptDownloads:true});
    await page.addInitScript(()=>{
      window.reviewTestTools={};
      Object.defineProperty(document,'modelContext',{value:{registerTool(tool){window.reviewTestTools[tool.name]=tool;}}});
    });
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    const q=sel=>page.locator(sel),button=(name)=>page.getByRole('button',{name,exact:true});
    await page.goto(base+'/viewer.html');
    await q('#loading').waitFor({state:'hidden'});
    await button('Examples').click();await page.getByText('AWS architectures',{exact:true}).last().click();
    await button('Open example copy: AWS: Three-AZ web workload').click();
    const node=q('.diagram-node').first();await node.waitFor({state:'visible'});
    const canvas=q('#viewport'),view=()=>q('#world').getAttribute('transform');
    const savedView=await view(),objTransform=await node.getAttribute('transform'),before=(await canvas.boundingBox()).width;
    const snapshot=()=>q('#file-state').innerText();
    await page.waitForFunction(()=>window.reviewTestTools?.get_diagram);
    const call=(name,input)=>page.evaluate(({name,input})=>window.reviewTestTools[name].execute(input),{name,input});
    const initial=await call('get_diagram',{});
    const stateBefore=await snapshot();
    assert.equal(await q('#properties-panel').isVisible(),true);
    assert.equal(await q('#source-panel').isVisible(),true);

    await button('Review').click();
    assert.equal(await button('Back to Edit').isVisible(),true);
    assert.equal(await q('#properties-panel').isVisible(),false);
    assert.equal(await q('#source-panel').isVisible(),false);
    assert.equal(await q('#left-panel-dock').isVisible(),false);
    assert.equal(await q('#right-panel-dock').isVisible(),false);
    assert.equal(await q('#btn-insert').isVisible(),false);
    assert.ok((await canvas.boundingBox()).width-before>400);
    for(const text of ['Find','Trace','Fit diagram','Present','Export ▾'])assert.equal(await button(text).isVisible(),true,text);
    const fitView=await view();assert.notEqual(fitView,savedView);

    const scene=q('#diagram-scene');
    const area=await canvas.boundingBox(),n=await node.boundingBox();
    await page.mouse.move(n.x+n.width/2,n.y+n.height/2);
    await page.mouse.down();await page.mouse.move(n.x+n.width/2+24,n.y+n.height/2+15,{steps:8});await page.mouse.up();
    assert.notEqual(await view(),fitView,'drag pans even when started on an object');
    assert.equal(await node.getAttribute('transform'),objTransform,'cannot move the object');
    await page.mouse.move(area.x+area.width/2,area.y+area.height/2);
    await page.mouse.wheel(0,-145);
    await page.waitForFunction(old=>document.querySelector('#world').getAttribute('transform')!==old,fitView);
    await button('Fit diagram').click();assert.equal(await view(),fitView);
    await node.dblclick();
    await page.keyboard.press('Delete');await page.keyboard.press('Control+z');await page.keyboard.press('Control+v');
    await page.keyboard.press('n');
    assert.equal(await q('#editing-overlay').isVisible(),false);
    assert.equal(await q('.diagram-node').count(),19);
    assert.equal(await q('.diagram-edge').count(),11);
    assert.equal(await scene.locator('[data-resize],[data-connect],[data-collapse]').count(),0);
    assert.equal(await snapshot(),stateBefore);
    const reviewState=await call('get_diagram',{});
    assert.match(reviewState.blocked,/Return to Edit/);
    const attempted=await call('edit_diagram',{expectedRevision:reviewState.revision,operations:[{action:'add_node',id:'ShouldNotBeAdded'}]});
    assert.match(attempted.error,/Return to Edit/);
    const exported=await call('export_diagram',{format:'json'});
    assert.deepEqual(JSON.parse(exported.content),initial.model);

    await button('Find').click();assert.equal(await q('#find-dialog').isVisible(),true);
    await page.keyboard.press('Escape');
    await button('Trace').click();
    const source=q('#trace-source'),target=q('#trace-target');
    const optionFor=(field,text)=>field.locator('option').filter({hasText:text}).first().getAttribute('value');
    await source.selectOption(await optionFor(source,'Users'));
    await target.selectOption(await optionFor(target,'Amazon EC2'));
    assert.match(await q('#trace-summary').innerText(),/2 connections/);
    await button('Close trace').click();
    await button('Present').click();assert.equal(await q('#present-dialog').isVisible(),true);
    await q('#present-exit').click();assert.equal(await button('Back to Edit').isVisible(),true);
    await button('Export ▾').click();
 await q('[data-command="preview-pptx"]').click();
    const [download]=await Promise.all([page.waitForEvent('download'),q('#pptx-save').click()]);
    assert.equal(fs.readFileSync(await download.path()).subarray(0,2).toString(),'PK');

    await button('Back to Edit').click();assert.equal(await view(),savedView);
    assert.equal(await q('#properties-panel').isVisible(),true);
    assert.equal(await q('#source-panel').isVisible(),true);
    await button('Hide Hierarchy').click();
    await button('Review').click();await button('Back to Edit').click();
    assert.equal(await q('#properties-panel').isVisible(),true);
    assert.equal(await q('#source-panel').isVisible(),false);
    await button('Review').click();
    await page.setViewportSize({width:390,height:844});
    assert.equal(await button('Review').isVisible(),false);
    await page.setViewportSize({width:1280,height:840});
    assert.equal(await q('#properties-panel').isVisible(),true);
    assert.equal(await q('#source-panel').isVisible(),false);
    await button('Review').click();assert.equal(await button('Trace').isVisible(),true);
    await button('Back to Edit').click();
    // Collapse the outermost container, then inspect a hidden node without reopening it.
    const frame=q('[data-collapse="Region"]');
    const frameId=await frame.getAttribute('data-collapse');
    await frame.click();
    await button('Review').click();await button('Find').click();
    await q('#diagram-find-query').fill('Amazon EC2');
    await q('#find-dialog [data-result-id]').first().click();
    await button('Show containing object').click();
    assert.equal(await q('#world [data-object-id="'+frameId+'"].selected').count(),1);
    assert.match(await q('#status').innerText(),/inside a collapsed container/);
    await button('Back to Edit').click();
    assert.match(await q('[data-collapse="'+frameId+'"]').getAttribute('aria-label'),/^Expand /);
    assert.deepEqual(errors,[]);
    console.log('Review workspace: canvas, read-only behavior, viewport and panels, Find/Trace/Present, editable PPTX, responsive exit passed.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
