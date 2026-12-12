// The full desktop workflow on the sourced Three-AZ AWS gallery project.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:1363,height:936},acceptDownloads:true});page.setDefaultTimeout(10000);
 const q=s=>page.locator(s),click=s=>q(s).click(),err=[];
 page.on('pageerror',e=>err.push(e.message));
 await page.goto(base+'/viewer.html');await q('#loading').waitFor({state:'hidden'});
 await click('#btn-examples');await page.getByText('AWS architectures',{exact:true}).last().click();
 await page.getByRole('button',{name:'Open example copy: AWS: Three-AZ web workload'}).click();
 const ec2=q('.diagram-node[data-object-id="EC2B"]');await ec2.waitFor({state:'visible'});
 await click('#btn-hide-hierarchy');await click('#btn-close-properties');await click('#btn-fit');
 await ec2.click();
 const checkToolbar=async()=>assert.deepEqual(await page.evaluate(()=>{
  const buttons=[...document.querySelectorAll('.topbar button')].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return{id:e.id||e.dataset.tool,x:r.x,right:r.right,y:r.y};}).sort((a,b)=>a.x-b.x);
  return buttons.filter((a,i)=>a.right>innerWidth||buttons.slice(i+1).some(b=>Math.abs(a.y-b.y)<2&&b.x<a.right-.5)).map(a=>a.id);
 }),[]);
 const widths=[2560,2101,1920,1851,1601,1600,1551,1440,1420,1363,1361,1280,1221,1201,1180,1150,1101,1081,1024,1001,951,921,851,390];
 const sweep=async mode=>{
   for(const w of widths){
    await page.setViewportSize({width:w,height:936});
    try{await checkToolbar();}catch(e){throw new Error(mode+' at '+w+' px: '+e.message);}
   }
   await page.setViewportSize({width:1363,height:936});await click('#btn-fit');
 };
 await sweep('single node');
 await q('.diagram-node[data-object-id="EC2A"]').click({modifiers:['Shift']});assert.equal(await q('.diagram-node.selected').count(),2);
 await sweep('multi-selection');
 await click('#btn-toggle-left');await q('#hierarchy-flows .flow-row').first().click();
 assert.equal(await q('.diagram-edge.selected').count(),1);
 await click('#btn-hide-hierarchy');await sweep('connector');
 await ec2.click();
 const edgeCount=()=>q('.diagram-edge').count(),nodeCount=()=>q('.diagram-node').count();
 const n=await nodeCount(),e=await edgeCount();
 const hit=q('[data-connect-create="EC2B"]');await hit.waitFor();
 const h=await hit.boundingBox(),v=await q('#viewport').boundingBox(),end={x:v.x+v.width-95,y:v.y+115};
 await page.mouse.move(h.x+h.width/2,h.y+h.height/2);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:18});await page.mouse.up();
 const chooser=page.getByRole('dialog',{name:/connect|next node/i});await chooser.waitFor();
 if(process.env.WORKFLOW_PICKER_PNG)await page.screenshot({path:process.env.WORKFLOW_PICKER_PNG});
 const s3=chooser.locator('[data-insert-tile="node:icon:logos:aws-s3"]').first();await s3.click();
 assert.equal(await nodeCount(),n+1);assert.equal(await edgeCount(),e+1);
 const added=q('.diagram-node.selected'),addedId=await added.getAttribute('data-object-id');assert.equal(await added.locator('[data-icon]').getAttribute('data-icon'),'logos:aws-s3');
 await click('#btn-undo');assert.equal(await nodeCount(),n);assert.equal(await edgeCount(),e);
 await click('#btn-redo');assert.equal(await nodeCount(),n+1);assert.equal(await edgeCount(),e+1);
 await click('#btn-review-workspace');assert.equal(await q('#properties-panel').isVisible(),false);
 await click('#btn-quick-trace');await q('#trace-source').selectOption('EC2B');await q('#trace-target').selectOption(addedId);
 assert.match(await q('#trace-summary').innerText(),/1 connection/);
 if(process.env.WORKFLOW_REVIEW_PNG)await page.screenshot({path:process.env.WORKFLOW_REVIEW_PNG});
 await click('#trace-close');
 await click('#btn-quick-export');
 await click('[data-command="preview-pptx"]');
 const [download]=await Promise.all([page.waitForEvent('download'),click('#pptx-save')]);
 const slide=execFileSync('unzip',['-p',await download.path(),'ppt/slides/slide1.xml'],{encoding:'utf8'});
 assert.match(slide,/<p:sp[ >]/);assert.match(slide,/Amazon EC2/);
 await click('#btn-review-workspace');
 assert.equal(await q('#properties-panel').isVisible(),false);assert.equal(await q('#source-panel').isVisible(),false);
 assert.deepEqual(err,[]);
 console.log('PASS Three-AZ at laptop width: native Connect → S3, undo/redo, Review trace, editable-shape slide and both original panel preferences. No toolbar overlap at 24 widths for nodes, connectors and multiple selections.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
