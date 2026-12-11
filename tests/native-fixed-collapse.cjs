const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1450,height:950}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    window.tools=new Map();
    Object.defineProperty(document,'modelContext',{value:{registerTool(t){window.tools.set(t.name,t);}}});
  });
  const q=s=>page.locator(s),call=(name,args)=>page.evaluate(({name,args})=>window.tools.get(name).execute(args),{name,args});
  const view=()=>page.evaluate(()=>({
    rectangles:[...document.querySelectorAll('#world .diagram-zone')].map(e=>[e.dataset.objectId,...[...e.querySelectorAll(':scope > rect')].map(n=>['x','y','width','height'].map(k=>n.getAttribute(k)))]),
    nodes:[...document.querySelectorAll('#world .diagram-node')].map(e=>[e.dataset.objectId,e.getAttribute('transform')]),
    paths:[...document.querySelectorAll('#world [data-edge-id]')].map(e=>[e.dataset.edgeId,e.getAttribute('d'),e.getAttribute('data-authored-path')]),
    labels:[...document.querySelectorAll('#world .edge-label')].map(e=>[e.dataset.objectId,e.getAttribute('transform')]),
    camera:document.querySelector('#world').getAttribute('transform')
  }));
  const zone=(id,x,y,width,height,parentId)=>({id,label:id,x,y,width,height,...(parentId?{parentId}:{})});
  const fixture={
    zones:[zone('Floor',20,20,850,550),zone('LivingRoom',44,84,306,410,'Floor'),zone('Hall',383,84,176,410,'Floor')],
    nodes:[zone('Sofa',84,160,136,58,'LivingRoom'),zone('Chair',201,319,96,65,'LivingRoom'),zone('Console',423,319,103,65,'Hall'),zone('Desk',620,155,153,66,'Floor')],
    connections:[
      {id:'Door',source:'LivingRoom',target:'Hall',sourceSide:'east',targetSide:'west',points:[{x:350,y:214},{x:383,y:214}],label:'Door'},
      {id:'SeatFlow',source:'Sofa',target:'Desk',sourceSide:'east',targetSide:'west',points:[{x:220,y:188},{x:620,y:188}],label:'Hidden when folded'}
    ]
  };
  await page.goto(base+'/viewer.html');
  await page.waitForFunction(()=>window.tools.has('submit_llm_imagined_diagram'));
  const read=()=>call('get_diagram',{}),current=await read();
  const submit=await call('submit_llm_imagined_diagram',{expectedRevision:current.revision,title:'Blueprint collapse',diagram:fixture});assert.equal(submit.ok,true);
  const a=await view();
  await q('#world [data-collapse=LivingRoom]').click();
  const folded=await view();
  assert.deepEqual(folded.nodes,a.nodes.filter(n=>!['Chair','Sofa'].includes(n[0])));
  assert.deepEqual(folded.rectangles,a.rectangles);
  assert.deepEqual(folded.paths,a.paths.filter(e=>e[0]!=='SeatFlow'));
  assert.deepEqual(folded.labels,a.labels.filter(e=>e[0]!=='SeatFlow'));
  assert.equal(folded.camera,a.camera);
  await q('#world [data-collapse=LivingRoom]').click();
  assert.deepEqual(await view(),a);
  await q('#btn-undo').click();assert.deepEqual(await view(),folded);
  await q('#btn-redo').click();assert.deepEqual(await view(),a);
  const next=await read();const agent=await call('edit_diagram',{expectedRevision:next.revision,operations:[{action:'collapse',id:'LivingRoom',enabled:true}]});assert.deepEqual(agent.affected,['LivingRoom']);
  assert.deepEqual(await view(),folded);
  assert.deepEqual(errors,[]);
  console.log('PASS fixed-layout collapse through canvas and WebMCP: identical walls, visible labels, routes and camera; hidden content restored exactly; undo and redo.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
