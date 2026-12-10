const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});page.setDefaultTimeout(10000);
  await page.addInitScript(()=>{window.showOpenFilePicker=undefined;window.showSaveFilePicker=undefined;});
  await page.goto(base+'/viewer.html');
  const chosen=page.waitForEvent('filechooser');await page.locator('#btn-open').click();
  await (await chosen).setFiles({name:'native-fixture.mmd',mimeType:'text/plain',buffer:Buffer.from('flowchart LR\n A[Weather mast] -->|Readings| B{Verified?}\n B --> C[Call the station]')});
  await page.locator('[data-object-id=A].diagram-node').waitFor();
  async function download(name){
   await page.locator('#btn-project-menu').click();await page.locator('#editing-overlay [data-command=export]').press('Enter');
   const option=page.getByRole('menuitem',{name,exact:true});await option.waitFor();
   const [file]=await Promise.all([page.waitForEvent('download'),option.press('Enter')]);
   const chunks=[];for await(const chunk of await file.createReadStream())chunks.push(chunk);
   const b=Buffer.concat(chunks),parts=new Map();
   let i=0;while(b.readUInt32LE(i)===0x04034b50){const names=b.readUInt16LE(i+26),data=b.readUInt32LE(i+18),start=i+30+names+b.readUInt16LE(i+28);parts.set(b.subarray(i+30,i+30+names).toString(),b.subarray(start,start+data));i=start+data;}
   return parts;
  }
  const parts=await download('PowerPoint – editable shapes'),slide=parts.get('ppt/slides/slide1.xml').toString();
  assert(![...parts.keys()].some(s=>s.startsWith('ppt/media/')));
  assert.match(slide,/<p:grpSp>/);assert.match(slide,/<a:custGeom>/);assert.match(slide,/<a:tailEnd type="triangle"/);
  for(const label of ['Weather mast','Verified?','Readings'])assert(slide.includes(label));
  assert.match(slide,/<p:txBody>/);
  const copy=await download('PowerPoint – exact picture');assert(copy.has('ppt/media/diagram.svg')&&copy.has('ppt/media/diagram.png'));
  assert.match(copy.get('ppt/slides/slide1.xml').toString(),/<p:pic>/);
  assert.equal(await page.locator('#error-banner').isHidden(),true);
  console.log('PASS: both PowerPoint menus produce independent, valid slide modes');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
