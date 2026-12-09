// Real pointer/keyboard sessions against the application, with a WebMCP
// registration shim for browsers without a document.modelContext entry point.
const assert = require('node:assert/strict');
let playwright;
try {playwright=require('playwright');} catch {try {playwright=require('playwright-core');} catch {playwright=require('/opt/codex/runtimes/cua/lib/node_modules/playwright');}}
const url=(process.env.DIAGRAM_URL||'http://127.0.0.1:8000')+'/viewer.html';
const fixture={version:1,settings:{direction:'TD',layout:'adaptive',grid:false,view:{x:0,y:0,scale:1}},zones:[],edges:[],
  nodes:[
    {id:'A',label:'Source',shape:'rounded',parentId:null,x:0,y:0,width:140,height:70,backgroundColor:'#3160ba',borderStyle:'dashed'},
    {id:'B',label:'Target one',shape:'rectangle',parentId:null,x:220,y:0,width:150,height:70,notes:'Keep this note'},
    {id:'C',label:'Target two',shape:'rectangle',parentId:null,x:430,y:0,width:150,height:70}
  ]};
(async()=>{
  const browser=await playwright.chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
  try {
    const page=await browser.newPage({viewport:{width:1500,height:900}});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      window.tools={};Object.defineProperty(navigator,'modelContext',{value:{registerTool(tool){window.tools[tool.name]=tool;}}});
    });
    await page.goto(url);
    await page.waitForFunction(()=>window.tools.copy_appearance);
    await page.locator('#file-input').setInputFiles({name:'paint.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
    const node=id=>page.locator(`.diagram-node[data-object-id="${id}"]`);
    const brush=page.getByRole('button',{name:'Format Painter'});
    const call=(name,args)=>page.evaluate(({name,args})=>window.tools[name].execute(args),{name,args});
    const read=()=>call('get_diagram',{});
    const target=async id=>(await read()).model.nodes.find(n=>n.id===id);
    await node('A').click();
    await brush.click();
    assert.equal(await brush.getAttribute('aria-pressed'),'true');
    await node('B').click();
    assert.equal(await brush.getAttribute('aria-pressed'),'false');
    assert.equal((await target('B')).backgroundColor,'#3160ba');
    assert.equal((await target('B')).notes,'Keep this note');
    await page.locator('#btn-undo').click();
    assert.equal((await target('B')).backgroundColor,undefined);
    await brush.dblclick();
    assert.equal(await brush.getAttribute('data-locked'),'true');
    await node('B').focus();
    await page.keyboard.press('Enter');
    await node('C').click();
    assert.equal(await brush.getAttribute('aria-pressed'),'true');
    assert.equal((await target('B')).backgroundColor,'#3160ba');
    assert.equal((await target('C')).shape,'rounded');
    await page.keyboard.press('Escape');
    assert.equal(await brush.getAttribute('aria-pressed'),'false');
    await page.locator('#btn-undo').click();
    await page.locator('#btn-undo').click();
    const {revision}=await read();
    const updated=await call('copy_appearance',{expectedRevision:revision,sourceId:'A',targetIds:['B','C']});
    assert.deepEqual(updated.affected,['B','C']);
    const stale=await call('copy_appearance',{expectedRevision:revision,sourceId:'A',targetIds:['B']});
    assert.match(stale.error,/Stale/);
    await page.locator('#btn-undo').click();
    assert.equal((await target('B')).backgroundColor,undefined);
    assert.equal((await target('C')).backgroundColor,undefined);
    await page.setViewportSize({width:390,height:844});
    await page.locator('#btn-fit').click();
    const brushBounds=await brush.boundingBox();
    assert(brushBounds.width>=44&&brushBounds.x>=0&&brushBounds.x+brushBounds.width<=390,'mobile brush stays on-screen and touch-sized');
    assert.deepEqual(errors,[]);
    console.log('PASS: pointer painter, keyboard target, lock, Escape, undo, revision-checked WebMCP batch, mobile button');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
