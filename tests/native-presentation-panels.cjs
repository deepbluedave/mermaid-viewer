const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=(process.env.DIAGRAM_URL||'http://127.0.0.1:8000')+'/viewer.html';
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--enable-features=WebMCPTesting','--enable-blink-features=WebMCP,WebMCPTesting']});
 try{
  async function open(page,touch=false){
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(url);
   await page.getByRole('button',{name:'Examples',exact:true}).click();
   await page.getByRole('button',{name:'Open example copy: Stormwatch'}).click();
   await page.locator('#canvas [data-object-id=Mast]').waitFor();
   const command=async(name)=>{await page.getByRole('menuitem',{name:'View',exact:true}).click();await page.locator(name==='Mermaid source'?'[data-command=source]':'[data-command=presentation]').click({timeout:5000});};
   const width=()=>page.locator('#viewport').evaluate(e=>e.clientWidth);
   const documentState=()=>page.evaluate(async()=>{const ctx=document.modelContext;return JSON.parse(await ctx.executeTool((await ctx.getTools()).find(t=>t.name==='get_diagram'),{}));});
   if(!touch){
    const initialWidth=await width();
    await page.locator('#btn-toggle-left').click();const expanded=await width();assert.ok(expanded>initialWidth+170);
    await page.locator('#btn-toggle-right').click();assert.ok(await width()>expanded+200);
    await page.locator('#btn-toggle-left').click();
    assert.ok(await page.locator('#hierarchy-content').isVisible());
    await command('Mermaid source');assert.ok(await page.locator('#editor').isVisible());
    const source=await page.locator('#editor').inputValue();
    await page.locator('#editor').fill(source+'\n%% retain this unapplied draft');
    await page.locator('#btn-toggle-left').click();await page.locator('#btn-toggle-left').click();
    assert.match(await page.locator('#editor').inputValue(),/retain this unapplied draft/);
    await page.locator('#btn-discard').click();await page.locator('#btn-toggle-left').click();
    await page.locator('#btn-toggle-right').click();assert.ok(await page.locator('#properties').isVisible());
    await page.locator('#viewport').focus();await page.keyboard.press('Control+a');
   }else{
    assert.equal(await page.locator('#btn-toggle-left').getAttribute('aria-expanded'),'false');
    await page.locator('#btn-toggle-left').tap();assert.ok(await page.locator('#source-panel').isVisible());
    await page.locator('#btn-toggle-left').tap();assert.equal(await page.locator('#source-panel').isVisible(),false);
    await page.locator('#btn-mobile-properties').tap();assert.ok(await page.locator('#properties-panel').isVisible());
   }
   const before=await documentState();
   const editorTransform=await page.locator('#world').getAttribute('transform');
   await command('Presentation Mode');
   const dialog=page.getByRole('dialog',{name:'Presentation Mode'});
   assert.ok(await dialog.isVisible());
   const box=await dialog.boundingBox(),vp=page.viewportSize();assert.equal(box.width,vp.width);assert.equal(box.height,vp.height);
   assert.equal(await dialog.locator('.editor-only,.selected').count(),0);
   assert.equal(await dialog.locator('#present-arrowhead').count(),1);
   const camera=page.locator('#present-world'),start=await camera.getAttribute('transform');
   if(touch){
     const client=await page.context().newCDPSession(page),rect=await page.locator('#present-canvas').boundingBox();
     const y=Math.floor(rect.y+rect.height/2);
     const point=(id,x)=>({id,x,y});
     await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(1,130),point(2,250)]});
     await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(1,90),point(2,285)]});
     await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   }else{
     const rect=await page.locator('#present-canvas').boundingBox();
     await page.mouse.move(rect.width/2,rect.y+rect.height/2);await page.mouse.down();await page.mouse.move(rect.width/2+70,rect.y+rect.height/2-35,{steps:4});await page.mouse.up();
     await page.keyboard.press('Delete');await page.keyboard.press('n');await page.keyboard.press('ArrowRight');
   }
   assert.notEqual(await camera.getAttribute('transform'),start);
   await dialog.getByRole('button',{name:'Fit diagram'}).click();assert.equal(await camera.getAttribute('transform'),start);
   const shown=await documentState();assert.match(shown.blocked,/Exit Presentation Mode/);assert.deepEqual(shown.model,before.model);
   if(!touch&&await dialog.getByRole('button',{name:'Full screen',exact:true}).isVisible()){
    await dialog.getByRole('button',{name:'Full screen',exact:true}).click();
    await page.waitForFunction(()=>Boolean(document.fullscreenElement));
    const button=dialog.getByRole('button',{name:'Exit full screen',exact:true});
    await button.click({timeout:4000});
    await page.waitForFunction(()=>!document.fullscreenElement);
   }
   if(touch)await dialog.getByRole('button',{name:'Back to editor'}).tap();else await page.keyboard.press('Escape');
   await dialog.waitFor({state:'hidden'});
   const after=await documentState();assert.deepEqual(after.model,before.model);assert.deepEqual(after.selection,before.selection);assert.equal(after.revision,before.revision);assert.equal(after.file.dirty,before.file.dirty);
   assert.equal(await page.locator('#world').getAttribute('transform'),editorTransform);
   assert.equal(await page.evaluate(()=>document.activeElement.id),'btn-view-menu');
   assert.deepEqual(errors,[]);
  }
  await open(await b.newPage({viewport:{width:1440,height:900}}));
  await open(await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}),true);
  console.log('Presentation editing isolation, pan/zoom, fullscreen and panel toggles verified on desktop and mobile.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
