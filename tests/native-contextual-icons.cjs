const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8177';
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{
 const p=await browser.newPage({viewport:{width:1440,height:850}});
 p.setDefaultTimeout(8000);
 const q=s=>p.locator(s),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'/viewer.html');await q('#loading').waitFor({state:'hidden'});
 await q('#file-input').setInputFiles({name:'toolbar.imagined.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({
 format:'studio-imagined',version:1,title:'Selection toolbar',diagram:{zones:[],nodes:[{id:'A',label:'A shape worth labelling',x:0,y:0,width:180,height:90}],connections:[]}
 }))});
 const a=q('.diagram-node[data-object-id=A]'),more=q('#desktop-selection-more');
 await a.click();
 const commands=()=>q('#desktop-context [data-desktop-command]:visible').evaluateAll(list=>list.map(el=>el.dataset.desktopCommand));
 assert.deepEqual(await commands(),['shape','pick-node-icon','fill-color','text-color','fit-label']);
 assert.equal(await more.isVisible(),false);
 await q('#desktop-shape').click();await q('#editing-overlay [data-command=set-shape]').first().waitFor();await p.keyboard.press('Escape');
 await q('#desktop-pick-node-icon').click();await q('#icon-picker-search').waitFor();await p.keyboard.press('Escape');
 await q('#desktop-fill-color').click();assert.equal(await q('#edit-fontColor').count(),0);
 await q('#edit-backgroundColor').fill('#aabbcc');await q('#btn-edit-apply').click();
 assert.equal(await q('#desktop-fill-color .context-swatch').getAttribute('fill'),'#aabbcc');
 await q('#desktop-text-color').click();assert.equal(await q('#edit-backgroundColor').count(),0);
 await q('#edit-fontColor').fill('#112233');await q('#btn-edit-apply').click();
 assert.equal(await q('#desktop-text-color .context-swatch').getAttribute('fill'),'#112233');
 assert.equal(await q('#desktop-fill-color .context-swatch').getAttribute('fill'),'#aabbcc');
 await q('#desktop-fit-label').click();
 assert.equal(await q('#desktop-fit-label').isVisible(),true);
 if(process.env.TOOLBAR_SCREENSHOT)await p.screenshot({path:process.env.TOOLBAR_SCREENSHOT});
 await q('#desktop-context').evaluate(el=>{const bar=el.closest('.toolbar');bar.style.width=(el.getBoundingClientRect().left-bar.getBoundingClientRect().left+145)+'px';});
 await more.waitFor();
 const visible=await commands();assert.ok(visible.length>0&&visible.length<5);
 await more.click();
 const overflow=await q('#editing-overlay [data-command]').evaluateAll(list=>list.map(el=>el.dataset.command));
 assert.ok(overflow.includes('fit-label'));
 assert.equal(overflow.some(action=>visible.includes(action)),false);
 assert.equal(overflow.length+visible.length,5);
 await p.keyboard.press('Escape');
 await q('#desktop-context').evaluate(el=>{el.closest('.toolbar').style.width='';});await more.waitFor({state:'hidden'});
 for(const w of [1280,1024,900,851]){
   await p.setViewportSize({width:w,height:850});
   const geometry=await q('.topbar').evaluate(el=>{
     const rect=button=>button.getBoundingClientRect(),actions=[...el.querySelectorAll('.desktop-command-icon,.desktop-review button')].filter(b=>b.getClientRects().length);
     return actions.every((b,i)=>rect(b).right<=innerWidth&&actions.slice(i+1).every(o=>rect(b).right<=rect(o).left||rect(o).right<=rect(b).left));
   });
   assert.equal(geometry,true,'selection buttons do not overlap at '+w);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS direct shape, icon, fill, text and fit controls, and nonduplicating responsive overflow');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
