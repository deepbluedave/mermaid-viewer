// Serve this checkout and use a fresh Chromium profile.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox'],headless:true});try{
 const page=await b.newPage({viewport:{width:1363,height:936},acceptDownloads:true});
 await page.addInitScript(()=>{delete window.showSaveFilePicker;});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const q=s=>page.locator(s), click=s=>q(s).click();
 const badge=async expect=>{await page.waitForFunction(text=>document.querySelector('#document-summary').textContent===text,expect);};
 await page.goto(base+'/viewer.html');await badge('New diagram · No unsaved edits');
 await click('#btn-examples');await page.getByText('AWS architectures',{exact:true}).last().click();
 await page.getByRole('button',{name:'Open example copy: AWS: Three-AZ web workload'}).click();
 await badge('Example copy · No unsaved edits');
 assert.equal(await q('#document-title').textContent(),'AWS: Three-AZ web workload');
 await click('#btn-hide-hierarchy');await click('#btn-close-properties');await click('#btn-fit');await click('#btn-zoom-in');
 await badge('Example copy · No unsaved edits');
 const first=q('.diagram-node[data-object-id=Users]'); await click('#btn-fit');
 await first.click();await page.keyboard.press('ArrowRight');
 await badge('Example copy · Unsaved edits');
 await click('#btn-undo');await badge('Example copy · No unsaved edits');
 const [dl]=await Promise.all([page.waitForEvent('download'),click('#btn-save')]);
 assert.match(dl.suggestedFilename(),/aws-multi-az.*\.json$/);
 await badge('Example copy · Copy downloaded');
 await click('#btn-project-menu');await click('[data-command="new"]');await badge('New diagram · No unsaved edits');
 await page.setViewportSize({width:1024,height:800});
 assert.equal(await q('#document-identity').isVisible(),false);
 assert.deepEqual(errors,[]);console.log('PASS example provenance, camera moves, edit/undo, real local copy download and new project');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
