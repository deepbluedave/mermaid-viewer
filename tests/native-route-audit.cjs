// Native browser regression against real routing and the public AWS gallery.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
const fixture={
 version:1, settings:{direction:'LR',layout:'adaptive',grid:false,guides:true,fontSize:13,view:{x:0,y:0,scale:1}},
 nodes:[{id:'A',label:'Source',x:50,y:260,width:100,height:60,shape:'rectangle'},{id:'B',label:'Target',x:600,y:260,width:100,height:60,shape:'rectangle'}],
 zones:[{id:'OtherZone',label:'Unrelated zone',x:275,y:155,width:180,height:165}],
 edges:[{id:'manual',source:'A',target:'B',label:'Manual test route',direction:'forward',style:'normal',routing:'orthogonal',waypoints:[{x:230,y:261},{x:365,y:261},{x:495,y:261}]}]
};
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});try{
 const page=await b.newPage({viewport:{width:1363,height:900}});page.setDefaultTimeout(8000);
 await page.addInitScript(()=>{window.auditToolkit={};Object.defineProperty(document,'modelContext',{value:{registerTool(t){window.auditToolkit[t.name]=t;}}});});
 const q=(s)=>page.locator(s),click=s=>q(s).click();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/viewer.html');await q('#loading').waitFor({state:'hidden'});
 const call=async(name,args={})=>page.evaluate(({name,args})=>window.auditToolkit[name].execute(args),{name,args});
 await q('#file-input').setInputFiles({name:'route-audit.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
 await q('[data-object-id=A]').first().waitFor({state:'visible'});
 const before=await call('get_diagram');
 await click('#btn-review-workspace');await click('#btn-command-palette');await q('#command-search').fill('route readability');
 await page.getByRole('button',{name:/Check route readability/}).click();await q('#route-audit-panel').waitFor({state:'visible'});
 const audit=await call('check_route_readability');
 assert.ok(audit.total>0,JSON.stringify(audit));const warning=q('.route-audit-list button[data-kind="unrelated-zone"]');
 assert.match(await warning.first().innerText(),/Unrelated zone/);await warning.first().click();
 assert.equal(await q('.route-audit-marker path').count(),2);assert.equal(await warning.first().getAttribute('aria-pressed'),'true');
 const after=await call('get_diagram');assert.equal(after.revision,before.revision);assert.deepEqual(after.model,before.model);
 await click('#btn-quick-trace');assert.equal(await q('#route-audit-panel').isVisible(),false);assert.equal(await q('.route-audit-marker').count(),0);
 await click('#trace-close');await click('#btn-review-workspace');await click('#btn-examples');
 await page.getByText('AWS architectures',{exact:true}).last().click();
 await page.getByRole('button',{name:'Open example copy: AWS: Three-AZ web workload'}).click();
 await q('.diagram-node[data-object-id="EC2B"]').waitFor();
 const aws=await call('check_route_readability');
 console.log('PASS route check highlight, exact kept geometry, Trace handoff and real AWS report',aws.total,aws.findings.map(f=>[f.kind,f.edgeId,f.zoneId]));
 assert.deepEqual(errors,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
