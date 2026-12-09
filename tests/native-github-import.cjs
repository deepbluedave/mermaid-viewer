// Actual editor and WebMCP against a deterministic public API response.
// Run with DIAGRAM_URL and optionally CHROMIUM_PATH/PLAYWRIGHT_MODULE.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
const repo='https://github.com/dave/studio', projectUrl=repo+'/blob/main/maps/layout.json', mmdUrl=repo+'/blob/main/maps/scene.mmd';
const project={
 version:1,nodes:[
  {id:'A',label:'Original shape',description:'Example description',notes:'The original notes.',x:110,y:130,width:170,height:80,parentId:null,shape:'rectangle',backgroundColor:'#abcdef'},
  {id:'B',label:'Boundary',x:590,y:130,width:130,height:80,parentId:null,shape:'diamond'}
 ],edges:[{id:'route',label:'Manually routed',source:'A',target:'B',direction:'forward',style:'normal',routing:'orthogonal',sourceSide:'east',targetSide:'west',waypoints:[{x:410,y:270}]}],zones:[],
 settings:{direction:'LR',layout:'adaptive',grid:false,guides:true,fontSize:13,view:{x:0,y:0,scale:1}}
};
const mmd='flowchart LR\n C[Mermaid source] --> D[Result]\n';
function payload(path,contents){const buffer=Buffer.from(contents);return{type:'file',name:path.split('/').pop(),path,sha:'f'.repeat(40),size:buffer.length,encoding:'base64',content:buffer.toString('base64')};}
(async()=>{
 const flags=['--no-sandbox','--enable-features=WebMCPTesting','--enable-blink-features=WebMCP,WebMCPTesting'];
 const extra=process.env.CHROMIUM_HELPER?(await import(process.env.CHROMIUM_HELPER)).default.args.filter(flag=>flag!=='--single-process'):[];
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:[...extra,...flags]});
 try{
  const page=await browser.newPage({viewport:{width:1360,height:850},...(process.env.TEST_HTTPS_PROXY?{proxy:{server:process.env.TEST_HTTPS_PROXY,bypass:"localhost,127.0.0.1"}}:{})});
  if(process.env.TEST_LIVE_GITHUB==='1')page.on('requestfailed',r=>console.log('Request failed:',r.failure()?.errorText,r.url()));
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.route('https://api.github.com/repos/dave/studio**',async route=>{
   const path=new URL(route.request().url()).pathname;
   if(path.endsWith('/limited.mmd')){await route.fulfill({status:429,headers:{'access-control-allow-origin':'*'},body:'{}'});return;}
   const fixture={
    '/repos/dave/studio':{private:false,default_branch:'main'},
    '/repos/dave/studio/contents':[{type:'dir',name:'maps',path:'maps'}],
    '/repos/dave/studio/contents/maps':[{type:'file',name:'layout.json',path:'maps/layout.json'},{type:'file',name:'scene.mmd',path:'maps/scene.mmd'}],
    '/repos/dave/studio/contents/maps/layout.json':payload('maps/layout.json',JSON.stringify(project)),
    '/repos/dave/studio/contents/maps/scene.mmd':payload('maps/scene.mmd',mmd)
   }[path];
   await route.fulfill({status:fixture?200:404,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(fixture||{})});
  });
  await page.goto(base+'/viewer.html');
  await page.waitForFunction(()=>document.body.dataset.webmcp==='available');
  async function call(name,args={}){
   return page.evaluate(async({name,args})=>{const context=document.modelContext;const tool=(await context.getTools()).find(t=>t.name===name);if(!tool)throw Error(name+' is not registered');return JSON.parse(await context.executeTool(tool,args));},{name,args});
  }
  async function lookup(link){
   await page.locator('#btn-project-menu').click();
   await page.locator('[data-command=open-github]').click();
   await page.locator('#github-link').fill(link);
   await page.getByRole('button',{name:'Look up link'}).click();
  }
  const initial=await call('get_diagram');
  const inspected=await call('inspect_github_diagram',{url:repo});
  assert.equal(inspected.entries[0].name,'maps');
  assert.equal((await call('get_diagram')).revision,initial.revision);
  await lookup(repo);
  await page.getByRole('button',{name:'Folder: maps'}).click();
  await page.getByRole('button',{name:'File: layout.json'}).click();
  await page.getByRole('button',{name:'Open editable copy'}).click();
  await page.waitForFunction(()=>document.querySelector('#file-name').textContent==='layout.json');
  const opened=await call('get_diagram');
  assert.equal(opened.file.connected,false);
  assert.equal(opened.model.nodes[0].x,110);
  assert.equal(opened.model.nodes[0].width,170);
  assert.equal(opened.model.nodes[0].backgroundColor,'#abcdef');
  assert.equal(opened.model.nodes[0].notes,'The original notes.');
  assert.deepEqual(opened.model.edges[0].waypoints,project.edges[0].waypoints);
  const edit=await call('edit_diagram',{expectedRevision:opened.revision,operations:[{action:'update',id:'A',properties:{notes:'Unsaved edit.'}}]});
  const dirty=await call('open_github_diagram',{expectedRevision:edit.revision,url:mmdUrl});
  assert.match(dirty.error,/unsaved changes/);
  await lookup(mmdUrl);
  await page.getByRole('button',{name:'Open editable copy'}).click();
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.equal((await call('get_diagram')).model.nodes[0].notes,'Unsaved edit.');
  await lookup(mmdUrl);
  await page.getByRole('button',{name:'Open editable copy'}).click();
  await page.getByRole('button',{name:'Discard changes',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#file-name').textContent==='scene.mermaid-project.json');
  const mermaid=await call('get_diagram');
  assert.equal(mermaid.model.nodes.find(n=>n.id==='C').label,'Mermaid source');
  assert.equal(mermaid.file.connected,false);
  // Mermaid imports are unsaved editable copies. WebMCP replaces a clean copy
  // only, so use the UI guard to discard, and reopen another via native WebMCP.
  await page.locator('#btn-project-menu').click();
  await page.locator('[data-command=new]').click();
  await page.getByRole('button',{name:'Discard changes',exact:true}).click();
  const clean=await call('get_diagram');
  const remote=await call('open_github_diagram',{expectedRevision:clean.revision,url:projectUrl});
  assert.equal(remote.origin.format,'json');
  assert.equal(remote.model.nodes[0].notes,'The original notes.');
  const quota=await call('open_github_diagram',{expectedRevision:remote.revision,url:repo+'/blob/main/limited.mmd'});
  assert.match(quota.error,/limiting anonymous/);
  assert.equal((await call('get_diagram')).revision,remote.revision);
  await page.setViewportSize({width:390,height:760});
  await lookup(projectUrl);
  const dialog=await page.locator('#github-dialog').boundingBox();
  assert(dialog.x>=0&&dialog.x+dialog.width<=390);
  await page.getByRole('button',{name:'Open editable copy'}).waitFor();
  await page.getByRole('button',{name:'Close',exact:true}).click();
  assert.equal((await call('get_diagram')).revision,remote.revision);
  assert.deepEqual(errors,[]);
  console.log('PASS GitHub browse, JSON roundtrip, dirty/quota protection, mobile dialog, Mermaid import and native WebMCP');
  if(process.env.TEST_LIVE_GITHUB==='1'){
   const actual=await call('inspect_github_diagram',{url:'https://github.com/deepbluedave/mermaid-viewer/blob/main/diagrams/architecture.mmd'});
   assert.equal(actual.format,'mermaid',JSON.stringify(actual));
   const current=await call('get_diagram');
   const live=await call('open_github_diagram',{expectedRevision:current.revision,url:actual.url});
   assert(live.model?.nodes?.length>0,JSON.stringify(live));
   console.log('PASS live anonymous public GitHub fetch and native WebMCP import');
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
