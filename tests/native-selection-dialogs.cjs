const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8172';
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:1440,height:930}});
 page.setDefaultTimeout(8000);
 if(process.env.BASELINE_CONTROLS)await page.route('**/controls.mjs*',route=>route.fulfill({path:process.env.BASELINE_CONTROLS,contentType:'text/javascript'}));
 const q=s=>page.locator(s),errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto(base+'/viewer.html');await q('#loading').waitFor({state:'hidden'});
 await q('#file-input').setInputFiles({name:'test.imagined.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({
   format:'studio-imagined',version:1,title:'Context menu test',diagram:{
   zones:[{id:'Z',label:'Container',x:350,y:0,width:260,height:200}],nodes:[{id:'A',label:'Shape',x:0,y:50,width:120,height:70}],connections:[]}
 }))});
 await q('.diagram-node[data-object-id=A]').click();
 await q('#desktop-context').evaluate(el=>{const bar=el.closest('.toolbar');bar.style.width=(el.getBoundingClientRect().left-bar.getBoundingClientRect().left+46)+'px';});
 const selection=q('#desktop-selection-more'),host=q('#editing-overlay'),color=host.locator('[data-command=fill-color]');
 await selection.click();await color.hover();
 assert.equal(await host.getAttribute('role'),'menu','hovering Fill colour must not replace the menu');
 assert.equal(await color.locator('.menu-chevron').count(),0);
 assert.equal(await color.getAttribute('aria-haspopup'),'dialog');
 const fit=host.locator('[data-command=fit-label]');await fit.hover();
 assert.equal(await fit.getAttribute('aria-haspopup'),null);
 assert.equal(await host.getAttribute('role'),'menu');
 const shape=host.locator('[data-command=shape]');
 await shape.hover();await q('#editing-flyout').waitFor();
 await color.hover();assert.equal(await q('#editing-flyout').count(),0);
 assert.equal(await host.getAttribute('role'),'menu');
 await color.click();await q('#edit-backgroundColor').waitFor();
 assert.equal(await host.getAttribute('role'),'dialog');
 await q('#edit-backgroundColor').fill('#aa4411');
 await page.keyboard.press('Escape');
 assert.equal(await selection.evaluate(el=>el===document.activeElement),true);
 assert.doesNotMatch(await q('.diagram-node[data-object-id=A] .node-shape').getAttribute('style'),/#aa4411/);
 await selection.click();await color.focus();await page.keyboard.press('ArrowRight');
 assert.equal(await host.getAttribute('role'),'menu');
 await page.keyboard.press('Enter');await q('#edit-backgroundColor').fill('#aa4411');
 await q('#btn-edit-apply').click();
 assert.match(await q('.diagram-node[data-object-id=A] .node-shape').getAttribute('style'),/#aa4411/);
 await q('.diagram-zone[data-object-id=Z]>.zone-header').click({position:{x:8,y:8}});
 await selection.click();const padding=host.locator('[data-command=padding]');
 await padding.hover();assert.equal(await host.getAttribute('role'),'menu');
 assert.equal(await padding.locator('.menu-chevron').count(),0);
 await padding.click();await q('#edit-padding-top').waitFor();await page.keyboard.press('Escape');
 assert.deepEqual(errors,[]);
 console.log('PASS fill and padding stay in the menu on hover, open on activation, and true shape flyouts still work');
}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1;});
