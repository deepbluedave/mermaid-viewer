const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--enable-features=WebMCPTesting','--enable-blink-features=WebMCP,WebMCPTesting']});
 try{
  const desktop=await b.newPage({viewport:{width:1400,height:900}});
  const errors=[];desktop.on('pageerror',e=>errors.push(e.message));
  await desktop.goto(base+'/viewer.html');
  const tool=async(name,args={})=>desktop.evaluate(async({name,args})=>{const ctx=document.modelContext;
   if(!ctx?.getTools)throw Error('Native WebMCP is unavailable');
   const one=(await ctx.getTools()).find(t=>t.name===name);
   if(!one)throw Error(name+' not registered');return JSON.parse(await ctx.executeTool(one,args));
  },{name,args});
  await desktop.waitForFunction(async()=>Boolean((await document.modelContext?.getTools?.())?.some(t=>t.name==='explore_designs')));
  const fresh=await tool('get_diagram'),catalogue=await tool('explore_designs');
  assert.equal(catalogue.examples.length,7);
  assert.deepEqual(await tool('get_diagram'),fresh,'discovering the guide leaves the editor unchanged');
  assert.equal((await tool('explore_designs',{purpose:'process'})).examples[0].title,'Stormwatch');
  const choose=async name=>desktop.getByRole('button',{name:'Open example copy: '+name}).click();
  await desktop.getByRole('button',{name:'Examples',exact:true}).click();
  const summaries=desktop.locator('.example-group>summary');
  assert.equal(await summaries.count(),3);
  assert.equal(await desktop.locator('.example-group[open]').count(),0);
  assert.equal(await desktop.locator('#examples-dialog').evaluate(e=>e.scrollHeight>e.clientHeight+1),false);
  await summaries.nth(1).focus();await desktop.keyboard.press('Enter');
  assert.equal(await desktop.locator('.example-group[open]').count(),1);
  assert.equal(await desktop.locator('.example-group[open] .example-card').count(),2);
  assert.equal(await desktop.locator('.example-group[open] img').first().evaluate(e=>e.getBoundingClientRect().height),105);
  await desktop.keyboard.press('Enter');assert.equal(await desktop.locator('.example-group[open]').count(),0);
  // Cards off the viewport load lazily; verify the images in each category as it is opened.
  for(const id of ['aws-architecture','kanban-workflows','design-patterns']){
   await desktop.locator('#example-category').selectOption(id);
   const shown=desktop.locator('#example-cards .example-group:visible');
   const discovered=await tool('explore_designs',{category:id});
   assert.deepEqual(await shown.locator('h4').allTextContents(),discovered.examples.map(e=>e.title));
   for(const img of await shown.locator('img').all()){
    await img.scrollIntoViewIfNeeded();
    await img.evaluate(e=>e.decode());assert.ok(await img.evaluate(e=>e.naturalWidth>0));
   }
  }
  await desktop.locator('#example-category').selectOption('');
  const labels=await desktop.locator('#example-cards h4').allTextContents();
  assert.deepEqual(labels,catalogue.examples.map(e=>e.title));
  await choose('Stormwatch');await desktop.locator('.diagram-node[data-object-id=Mast]').waitFor();
  const first=await tool('get_diagram');
  assert.equal(first.file.connected,false);assert(first.model.nodes.some(n=>n.id==='Mast'&&n.attributes.length>0));
  await tool('edit_diagram',{expectedRevision:first.revision,operations:[{action:'update',id:'Mast',properties:{notes:'Keep this unsaved note'}}]});
  const dirty=await tool('get_diagram');assert.equal(dirty.file.dirty,true);
  await desktop.getByRole('button',{name:'Examples',exact:true}).click();
  assert.equal((await tool('explore_designs')).examples.length,7,'read-only discovery works even when the gallery is open');
  await choose('The Reading Room');await desktop.locator('#file-dialog').getByRole('button',{name:'Cancel',exact:true}).click();
  assert.deepEqual((await tool('get_diagram')).model,dirty.model,'cancel protects unsaved source');
  await desktop.getByRole('button',{name:'Examples',exact:true}).click();await choose('The Reading Room');
  await desktop.locator('#file-dialog').getByRole('button',{name:'Discard changes',exact:true}).click();
  await desktop.locator('.diagram-node[data-object-id=Choice]').waitFor();assert.equal((await tool('get_diagram')).file.connected,false);
  for(const id of ['aws-architecture','kanban-workflows']){
   const discovered=await tool('explore_designs',{category:id});
   for(const example of discovered.examples){
    await desktop.getByRole('button',{name:'Examples',exact:true}).click();
    await desktop.locator('#example-category').selectOption(id);
    await choose(example.title);
    await desktop.waitForFunction(name=>document.querySelector('#file-dialog')?.open||document.querySelector('#file-name')?.textContent?.includes(name),example.id,{timeout:7000});
    if(await desktop.locator('#file-dialog').isVisible())await desktop.locator('#file-dialog').getByRole('button',{name:'Discard changes',exact:true}).click();
    await desktop.waitForFunction(name=>document.querySelector('#file-name')?.textContent?.includes(name),example.id,{timeout:7000});
    const current=await tool('get_diagram');
    assert.equal(current.file.connected,false);
    assert.ok(current.model.nodes.length>=10);
   }
  }
  assert.deepEqual(errors,[]);
  const narrow=await b.newPage({viewport:{width:375,height:780},hasTouch:true});
  await narrow.goto(base+'/viewer.html');await narrow.getByRole('button',{name:'Examples',exact:true}).tap();
  const bounds=await narrow.locator('#examples-dialog').boundingBox();assert(bounds.x>=0&&bounds.x+bounds.width<=376);
  assert.equal(await narrow.locator('.example-group[open]').count(),0);
  assert.equal(await narrow.locator('#examples-dialog').evaluate(e=>e.scrollHeight>e.clientHeight+1),false);
  for(const el of await narrow.locator('.example-group>summary').all()){
   const b=await el.boundingBox();assert.ok(b.y>=bounds.y&&b.y+b.height<=bounds.y+bounds.height);
  }
  await narrow.locator('#example-category').selectOption('kanban-workflows');
  assert.equal(await narrow.locator('.example-group:visible .example-card').count(),2);
  await narrow.locator('#example-category').selectOption('design-patterns');
  await narrow.getByRole('button',{name:'Open example copy: The Field Notes Boundary'}).tap();
  await narrow.locator('.diagram-node[data-object-id=Notebook]').waitFor();
  console.log('PASS: native WebMCP catalogue, desktop/mobile opens, previews and unsaved-change guard');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
