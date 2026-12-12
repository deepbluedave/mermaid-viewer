const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';

(async()=>{
 const {emptyModel}=await import('../core.mjs');
 const {themes}=await import('../themes.mjs');
 const m=emptyModel();
 m.settings.theme='blueprint';
 m.nodes=[
  {id:'A',label:'Weather mast',shape:'rectangle',x:80,y:115,width:145,height:70,parentId:null,backgroundColor:'#123456',fontColor:'#abcdef',borderColor:'#112233',borderWidth:3,notes:'Keep me'},
  {id:'B',label:'Radio relay',shape:'rectangle',x:440,y:115,width:145,height:70,parentId:null}
 ];
 m.zones=[{id:'Z',label:'Field sensors',x:45,y:55,width:600,height:235,parentId:null,backgroundColor:'#eeeeaa',fontColor:'#112244',borderColor:'#445566'}];
 m.edges=[{id:'E',label:'Readings',source:'A',target:'B',style:'dashed',direction:'forward',routing:'orthogonal',sourceSide:'east',targetSide:'west',color:'#887766',fontColor:'#223344',labelBackgroundColor:'#ffeedd',borderWidth:4,labelPosition:{fraction:.5,offsetAlong:0,offsetNormal:25}}];
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  for(const width of [1440,390]){
   const ctx=await browser.newContext({viewport:{width,height:850},acceptDownloads:true,hasTouch:width<500});
   const page=await ctx.newPage();page.setDefaultTimeout(7500);
   await page.addInitScript(()=>{window.showOpenFilePicker=undefined;window.showSaveFilePicker=undefined;});
   await page.goto(base+'/viewer.html');
   const chooser=page.waitForEvent('filechooser');
   await page.locator('#btn-open').click();
   await (await chooser).setFiles({name:'colored-weather-station.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(m))});
   await page.locator('.edge-line[data-edge-id=E]').waitFor({state:'attached'});
   async function snapshot(){
    const download=page.waitForEvent('download');await page.locator('#btn-save').click();const file=await download;
    const chunks=[];for await(const chunk of await file.createReadStream())chunks.push(chunk);
    return JSON.parse(Buffer.concat(chunks).toString());
   }
   async function picker(){
    await page.locator(width<=850?'#btn-diagram-menu':'#btn-format-menu').click();await page.locator('#editing-overlay [data-command=theme]').click();
   }
   const path=()=>page.locator('.edge-line[data-edge-id=E]').getAttribute('d');
   const replace=page.getByRole('checkbox',{name:'Replace custom colors in this diagram'}),close=page.locator('#btn-theme-close');
   const before=await snapshot(),route=await path();
   await picker();assert.equal(await replace.isChecked(),false);
   const box=await page.locator('#editing-overlay').boundingBox();assert(box.x>=0&&box.x+box.width<=width+1);
   await replace.check();await close.click();assert.deepEqual(await snapshot(),before,'closing applies nothing');
   await picker();assert.equal(await replace.isChecked(),false);await page.locator('.theme-card[data-theme=paper]').click();await close.click();
   const paper=await snapshot();assert.deepEqual(paper,{...before,settings:{...before.settings,theme:'paper'}});
   await picker();await replace.check();await page.locator('.theme-card[data-theme=paper]').click();assert.equal(await replace.isChecked(),false);await close.click();
   const after=await snapshot(),expected=structuredClone(paper);
   for(const item of [...expected.nodes,...expected.zones,...expected.edges])for(const key of ['backgroundColor','fontColor','borderColor','color','labelBackgroundColor'])delete item[key];
   assert.deepEqual(after,expected,'only color fields are removed');assert.equal(await path(),route,'route is unchanged');
   const ink=themes.find(t=>t.id==='paper').ink;
   assert.match(await page.locator('.edge-line[data-edge-id=E]').getAttribute('style'),new RegExp(ink,'i'));
   await page.locator('#btn-edit-menu').click();await page.locator('#editing-overlay [data-command=undo]').click();assert.deepEqual(await snapshot(),paper,'one Undo restores every override');
   await page.locator('#btn-edit-menu').click();await page.locator('#editing-overlay [data-command=redo]').click();assert.deepEqual(await snapshot(),expected);
   await ctx.close();console.log('PASS: theme color replacement at '+width+'px');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
