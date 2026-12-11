// DIAGRAM_URL=http://127.0.0.1:8000 CHROMIUM_PATH=/path/to/chromium node tests/native-node-context.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

(async()=>{
 const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'node-context-proof-'));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1700,height:1050},acceptDownloads:true});
  const errors=[];
  const check=p=>{p.on('pageerror',e=>errors.push(e.message));p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});};
  check(page);
  const file=path.join(__dirname,'../diagrams/examples/sabsa-card-agent.mermaid-project.json');
  await page.goto(base+'/viewer.html');
  await page.locator('#btn-quick-present:enabled').waitFor();
  await page.locator('#file-input').setInputFiles(file);
  await page.getByText('58 nodes · 0 edges · 0 zones').waitFor();
  await page.locator('#btn-fit').click();
  const el=(root,id='Physical_WHEN')=>page.locator(root+' [data-node-context="'+id+'"]');
  const context=page.locator('#context-card');
  const info=el('#world');
  assert.equal(await el('#world','HeadWHAT').count(),0);
  await info.hover();
  await context.waitFor();
  assert.match(await context.innerText(),/Description[\s\S]+Notes[\s\S]+release/i);
  await page.mouse.move(4,4);
  await context.waitFor({state:'hidden'});
  await info.focus();
  await context.waitFor();
  await page.keyboard.press('Enter');
  assert.equal(await context.getAttribute('role'),'dialog');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'context-card');
  await page.keyboard.press('Escape');
  await context.waitFor({state:'hidden'});
  assert.equal(await info.evaluate(n=>n===document.activeElement),true);
  await info.click();
  await context.waitFor();
  await context.getByRole('button',{name:'Close node context'}).click();
  await context.waitFor({state:'hidden'});
  assert.equal(await page.locator('.diagram-node.selected').count(),0);
  await page.locator('#btn-review-workspace').click();
  await info.hover();
  await context.waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#btn-review-workspace').click();

  await page.locator('#btn-quick-present').click();
  const presented=page.locator('#present-context-card');
  await el('#present-world').hover();
  await presented.waitFor();
  await el('#present-world').click();
  assert.equal(await presented.getAttribute('role'),'dialog');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#present-dialog').isVisible(),true);
  await page.locator('#present-exit').click();

  const send=async(id,name)=>{
   await page.locator('#btn-quick-export').click();
   if(id.startsWith('export-html'))await page.locator('[data-command=html-exports]:visible').press('ArrowRight');
   const download=page.waitForEvent('download');
   await page.locator('[data-command="'+id+'"]:visible').click();
   const file=path.join(temp,name);await (await download).saveAs(file);return file;
  };
  const html=await send('export-html-review','rich.html');
  const plain=await send('export-html','plain.html');
  const svg=await send('export-svg','plain.svg');
  assert.doesNotMatch(await fs.readFile(plain,'utf8'),/<script|data-node-context/);
  assert.doesNotMatch(await fs.readFile(svg,'utf8'),/node-context/);
  const offline=await browser.newContext({viewport:{width:1540,height:1000},offline:true});
  const review=await offline.newPage();check(review);
  const remote=[];review.on('request',req=>{if(/^https?:/.test(req.url()))remote.push(req.url());});
  await review.goto(pathToFileURL(html).href);
  const rich=review.locator('[data-node-context="Logical_WHAT"]');
  const richCard=review.locator('#context-card');
  const marks=await rich.evaluate(el=>{
   const glyph=el.querySelector('span'),style=getComputedStyle(glyph),source=el.parentElement.querySelector('.hotspot[href*="rfc9396"]');
   const sr=source.getBoundingClientRect(),badgeBounds=el.getBoundingClientRect();
   return {dotWidth:glyph.getBoundingClientRect().width,hitWidth:badgeBounds.width,background:style.backgroundColor,color:style.color,
    sourceMark:getComputedStyle(source,'::after').backgroundImage.includes('data:image/svg+xml'),target:source.target,
    infoHit:document.elementFromPoint(badgeBounds.x+badgeBounds.width/2,badgeBounds.y+badgeBounds.height/2)?.closest('button')===el,
    sourceHit:document.elementFromPoint(sr.right-6,sr.top+6)?.closest('a')===source};
  });
  assert.deepEqual(marks,{dotWidth:11,hitWidth:18,background:'rgb(23, 60, 98)',color:'rgb(255, 255, 255)',sourceMark:true,target:'_blank',infoHit:true,sourceHit:true});
  if(process.env.HTML_BADGE_SCREENSHOT)await review.screenshot({path:process.env.HTML_BADGE_SCREENSHOT});
  await rich.hover();await richCard.waitFor();
  assert.match(await richCard.innerText(),/structured authorisation/i);
  assert.equal(await richCard.getByRole('link').getAttribute('target'),'_blank');
  await rich.click();
  assert.equal(await richCard.getAttribute('role'),'dialog');
  await review.setViewportSize({width:400,height:760});
  const cardBox=await richCard.boundingBox();
  assert.ok(cardBox&&cardBox.x>=0&&cardBox.x+cardBox.width<=400);
  await review.keyboard.press('Escape');await richCard.waitFor({state:'hidden'});
  assert.deepEqual(remote,[]);
  await offline.close();
  const touch=await browser.newContext({viewport:{width:400,height:760},isMobile:true,hasTouch:true,offline:true});
  const phone=await touch.newPage();check(phone);
  await phone.goto(pathToFileURL(html).href);
  await phone.locator('[data-node-context="Logical_WHAT"]').tap();
  assert.equal(await phone.locator('#context-card').getAttribute('role'),'dialog');
  await phone.getByRole('button',{name:'Close node context'}).tap();
  await phone.locator('#context-card').waitFor({state:'hidden'});
  await touch.close();


  const portable={format:'studio-imagined',version:1,title:'Font sizing proof',diagram:{fontSize:19,zones:[],connections:[],nodes:[{id:'A',label:'Sized without resizing',x:20,y:20,width:400,height:100}]}};
  await page.locator('#file-input').setInputFiles({name:'font.imagined.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(portable))});
  await page.getByText('1 nodes · 0 edges · 0 zones').waitFor();
  assert.equal(await page.locator('#font-size').inputValue(),'19');
  assert.equal(await page.locator('[data-object-id=A] .node-shape').getAttribute('width'),'400');
  assert.deepEqual(errors,[]);
  console.log('Passed: Studio, Review, Presentation, offline rich export, static exports and standalone font size.');
 } finally {await browser.close();await fs.rm(temp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
