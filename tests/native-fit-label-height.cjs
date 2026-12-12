const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
(async()=>{
 const {emptyModel}=await import('../core.mjs');const m=emptyModel();
 m.settings.fontSize=17;m.settings.authoredLayout=true;
 m.nodes=[
  {id:'A',label:'**Guarded action**\nWrite only after approval',shape:'rounded',textFormat:'markdown',labelIcon:'lucide:lock',x:100,y:115,width:170,height:220,manualSize:{width:170,height:220},parentId:null},
  {id:'B',label:'Neighbour',shape:'rectangle',x:400,y:115,width:150,height:80,manualSize:{width:150,height:80},parentId:null},
 ];
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  const ctx=await browser.newContext({viewport:{width:1440,height:950},acceptDownloads:true});const page=await ctx.newPage();page.setDefaultTimeout(7000);
  await page.addInitScript(()=>{window.showOpenFilePicker=undefined;window.showSaveFilePicker=undefined;});
  await page.goto(base+'/viewer.html');
  const chooser=page.waitForEvent('filechooser');await page.locator('#btn-open').click();
  await (await chooser).setFiles({name:'fixed-width.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(m))});
  const q=s=>page.locator(s),a=q('.diagram-node[data-object-id=A]');await a.waitFor();
  async function snapshot(){
   const dl=page.waitForEvent('download');await q('#btn-save').click();const chunks=[];
   for await(const chunk of await (await dl).createReadStream())chunks.push(chunk);
   return JSON.parse(Buffer.concat(chunks).toString());
  }
  async function select(){await a.locator('.node-shape').click();}
  function verify(b,after){
   const [n,neighbour]=after.nodes;
   assert.deepEqual([n.x,n.y,n.width],[b.nodes[0].x,b.nodes[0].y,b.nodes[0].width]);
   assert.ok(n.height<b.nodes[0].height);
   assert.deepEqual(n.manualSize,{width:n.width,height:n.height});
   assert.deepEqual(neighbour,b.nodes[1]);
  }
  const before=await snapshot();await select();
  await q('#btn-fit-label-height').click();const after=await snapshot();verify(before,after);
  assert.equal(await a.evaluate(g=>{
    const bounds=g.querySelector('.node-shape').getBBox(),label=g.querySelector('text').getBBox();
    return label.x>bounds.x && label.x+label.width<bounds.x+bounds.width && label.y>bounds.y && label.y+label.height<bounds.y+bounds.height;
  }),true);
  await q('#btn-undo').click();assert.deepEqual((await snapshot()).nodes,before.nodes);
  await select();await q('#btn-command-palette').click();await q('#command-search').fill('fit label height');
  await q('#editing-overlay .command-results button').filter({hasText:'Fit label height'}).click();assert.deepEqual((await snapshot()).nodes,after.nodes);
  console.log('PASS: Properties and command search preserve width and position; label is inside the box; Undo restores the original.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
