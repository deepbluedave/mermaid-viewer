const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
(async()=>{
 const {emptyModel}=await import('../core.mjs');
 const model=emptyModel();
 model.nodes=[
  {id:'A',label:'Mast',description:'Mast description',showDescription:true,shape:'rectangle',x:100,y:130,width:170,height:70,parentId:null,backgroundColor:'#aabbcc'},
  {id:'B',label:'Relay',description:'Relay description',showDescription:false,shape:'rectangle',x:400,y:130,width:170,height:70,parentId:null,backgroundColor:'#ccddee'},
  {id:'C',label:'Archive',description:'Archive description',shape:'rectangle',x:700,y:130,width:170,height:70,parentId:null}
 ];
 const edge=(id,source,target,style,color)=>({id,label:id,source,target,direction:'forward',style,color,routing:'orthogonal',sourceSide:null,targetSide:null});
 model.edges=[edge('E','A','B','dashed','#576677'),edge('F','B','C','normal','#667788')];
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});page.setDefaultTimeout(8000);
  await page.addInitScript(()=>{window.showOpenFilePicker=undefined;window.showSaveFilePicker=undefined;});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(base+'/viewer.html');
  const chooser=page.waitForEvent('filechooser');await page.locator('#btn-open').click();await (await chooser).setFiles({name:'shared-properties.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(model))});
  await page.locator('[data-tree-id=A] .tree-object').waitFor();
  async function snapshot(){const d=page.waitForEvent('download');await page.locator('#btn-save').click();const file=await d;const chunks=[];for await(const x of await file.createReadStream())chunks.push(x);return JSON.parse(Buffer.concat(chunks).toString());}
  async function command(name){await page.locator('#btn-edit-menu').click();await page.locator('#editing-overlay [data-command='+name+']').click();}
  async function node(id,more=false){await page.locator('[data-tree-id='+id+'] .tree-object').click({modifiers:more?['Shift']:[]});}
  async function line(id,more=false){const p=await page.locator('.edge-line[data-edge-id='+id+']').evaluate(el=>{const p=el.getPointAtLength(el.getTotalLength()*.32).matrixTransform(el.getScreenCTM());return{x:p.x,y:p.y};});if(more)await page.keyboard.down('Shift');await page.mouse.click(p.x,p.y);if(more)await page.keyboard.up('Shift');}
  await node('A');await node('B',true);
  const desc=page.getByRole('checkbox',{name:'Show description'}),fill=page.getByRole('textbox',{name:'Fill color',exact:true});
  assert.equal(await desc.evaluate(e=>e.indeterminate),true);
  assert.equal(await fill.getAttribute('placeholder'),'Mixed');
  const before=await snapshot();
  await fill.fill('#224466');await fill.press('Tab');
  let changed=await snapshot();
  assert.deepEqual(changed.nodes.map(x=>x.backgroundColor),['#224466','#224466',undefined]);
  assert.deepEqual(changed.edges,before.edges);
  await command('undo');assert.deepEqual((await snapshot()).nodes,before.nodes);
  await command('redo');assert.deepEqual((await snapshot()).nodes,changed.nodes);
  await page.getByRole('button',{name:'Reset fill color to theme'}).click();
  assert.deepEqual((await snapshot()).nodes.map(x=>x.backgroundColor),[undefined,undefined,undefined]);
  await desc.click();changed=await snapshot();
  assert.deepEqual(changed.nodes.map(x=>x.showDescription),[true,true,undefined]);
  assert.deepEqual(changed.nodes.map(x=>x.description),before.nodes.map(x=>x.description),'display toggle does not rewrite individual descriptions');
  await command('undo');assert.equal(await desc.evaluate(e=>e.indeterminate),true);
  await line('E');await line('F',true);
  const style=page.getByLabel('Line style',{exact:true});
  assert.equal(await desc.count(),0);assert.equal(await fill.count(),0);assert.equal(await style.inputValue(),'');
  await style.selectOption('thick');assert.deepEqual((await snapshot()).edges.map(x=>x.style),['thick','thick']);
  await node('A');await line('E',true);
  assert.equal(await desc.count(),0);assert.equal(await style.count(),0);assert.equal(await page.getByRole('textbox',{name:'Stroke color',exact:true}).count(),1);
  assert.deepEqual(errors,[]);console.log('PASS: shared Properties on multi-node, multi-connection and mixed selections');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
