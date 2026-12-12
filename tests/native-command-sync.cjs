const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{
 const p=await browser.newPage({viewport:{width:900,height:850},acceptDownloads:true});
 p.setDefaultTimeout(8000);
 const q=s=>p.locator(s),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
   window.fileCalls=[];
   window.showOpenFilePicker=async()=>{window.fileCalls.push('open');throw new DOMException('Test cancellation','AbortError');};
   window.showSaveFilePicker=async()=>{window.fileCalls.push('save-as');throw new DOMException('Test cancellation','AbortError');};
 });
 await p.goto(base+'/viewer.html');await q('#loading').waitFor({state:'hidden'});
 const item=(id,label,x,y,width=160,height=64)=>({id,label,x,y,width,height});
 await q('#file-input').setInputFiles({name:'search.imagined.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({
   format:'studio-imagined',version:1,title:'Command search test',diagram:{
     nodes:[item('A','Intake',0,0),item('B','Approval',260,0)],
     zones:[item('Z','Review boundary',520,-60,240,180)],
     connections:[{id:'AB',source:'A',target:'B',sourceSide:'east',targetSide:'west',points:[{x:160,y:32},{x:260,y:32}],label:'Send'}]
   }
 }))});
 const tree=name=>p.getByRole('button',{name:'Select '+name,exact:true});
 const more=q('#desktop-selection-more'), searchField=q('#command-search');
 const toolbar=()=>q('#desktop-context [data-desktop-command]:visible').evaluateAll(es=>es.map(e=>e.dataset.desktopCommand));
 const search=async phrase=>{
   if(!await searchField.isVisible())await q('#btn-command-palette').click();
   await searchField.fill(phrase);
   return q('.command-results button');
 };
 const find=(id)=>q('.command-results [data-command="'+id+'"]');
 const use=async (phrase,id)=>{
   await search(phrase);
   const button=find(id);await button.waitFor();assert.equal(await button.isEnabled(),true,id);
   await button.click();
 };
 async function assertTools(expected){
   await p.waitForFunction(()=>[...document.querySelectorAll('#desktop-context button')].some(e=>e.getClientRects().length>0));
   const direct=await toolbar();
   let extras=[];
   if(await more.isVisible()){
     await more.click();
     extras=await q('#editing-overlay [data-command]:visible').evaluateAll(es=>es.map(e=>e.dataset.command));
     await p.keyboard.press('Escape');
   }
   assert.deepEqual([...direct,...extras],expected);
   assert.ok(await q('.topbar').evaluate(el=>el.scrollWidth<=innerWidth),'toolbar fits');
 }
 // Start at 900px, not just after resizing down from wide desktop.
 await tree('Intake').click();
 const nodeCommands=['shape','pick-node-icon','fill-color','text-color','fit-label'];
 await assertTools(nodeCommands);
 for(const w of [851,1024,1080,1081,1440,900]){
   await p.setViewportSize({width:w,height:850});
   await assertTools(nodeCommands);
 }
 await search('fill');assert.equal(await q('.command-results button').first().getAttribute('data-command'),'fill-color');
 await p.keyboard.press('Enter');
 await q('#edit-backgroundColor').fill('#aabbcc');await q('#btn-edit-apply').click();
 await assertTools(nodeCommands);
 assert.equal(await q('#desktop-fill-color .context-swatch').getAttribute('fill'),'#aabbcc');
 await use('text color','text-color');await q('#edit-fontColor').fill('#112233');await q('#btn-edit-apply').click();
 assert.equal(await q('#desktop-text-color .context-swatch').getAttribute('fill'),'#112233');
 await q('#hierarchy-flows .flow-row').click();
 await assertTools(['style','arrows','route-tools']);
 await use('stroke','style');await q('#editing-overlay [data-command=set-style]').filter({hasText:'Dashed'}).click();
 await use('line style','style');assert.equal(await q('#editing-overlay [data-command=set-style]').filter({hasText:'Dashed'}).getAttribute('aria-checked'),'true');await p.keyboard.press('Escape');
 await tree('Review boundary').click();
 await assertTools(['fit-zone','fill-color','text-color','padding']);
 await use('fill','fill-color');await q('#edit-backgroundColor').waitFor();await p.keyboard.press('Escape');
 await tree('Intake').click();await tree('Approval').click({modifiers:['Shift']});
 await assertTools(['align','distribute','match-size']);
 await use('line up','align');await q('#editing-overlay [data-command=arrange]').first().waitFor();await p.keyboard.press('Escape');
 await search('open');assert.equal(await q('.command-results button').first().getAttribute('data-command'),'open');await p.keyboard.press('Enter');
 await p.waitForFunction(()=>window.fileCalls.includes('open'));
 await use('save as','save-as');await p.waitForFunction(()=>window.fileCalls.includes('save-as'));
 await search('units');assert.equal(await find('graph-units').isDisabled(),true);await p.keyboard.press('Escape');
 await use('graph paper','graph-paper');await q('.graph-paper-scene').waitFor();
 await use('ruler','graph-units');await q('#graph-units-dialog').waitFor();await q('#graph-units-cancel').click();
 await q('#btn-review-workspace').click();
 for(const term of ['fill','open file','auto layout']){assert.equal(await (await search(term)).count(),0);}
 await use('route readability','route-audit');await q('.route-audit-panel').waitFor();
 await search('native pptx');assert.equal(await q('.command-results button').first().getAttribute('data-command'),'preview-pptx');
 await p.keyboard.press('Enter');await q('#pptx-preview').waitFor({state:'visible'});
 assert.deepEqual(errors,[]);
 console.log('PASS compact selection tool reachability and command search execution in Edit and Review');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
