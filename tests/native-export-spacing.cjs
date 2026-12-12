const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8184';
const fixture={format:'studio-imagined',version:1,title:'Export spacing',diagram:{
 fontSize:19,zones:[
  {id:'Z',label:'PRIVATE SESSION STORE · app network',x:0,y:0,width:240,height:240,backgroundColor:'#e1e8f0'},
  {id:'Y',label:'Adjacent zone',x:248,y:0,width:220,height:240},
  {id:'Tiny',label:'A deliberately long name for a very narrow zone',x:488,y:0,width:48,height:150}],
 nodes:[
  {id:'Icon',label:'**Browser**\nPublic client',textFormat:'markdown',x:20,y:65,width:200,height:75,shape:'rectangle',labelIcon:'studio:agent',parentId:'Z'},
  {id:'Other',label:'Service',x:270,y:65,width:175,height:75,parentId:'Y'}],connections:[]
}};
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{
 const p=await browser.newPage({viewport:{width:1490,height:980},acceptDownloads:true});p.setDefaultTimeout(10000);
 await p.addInitScript(()=>{window.exportTools={};Object.defineProperty(document,'modelContext',{value:{registerTool(t){window.exportTools[t.name]=t;}}});});
 const q=s=>p.locator(s),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const call=(name,args={})=>p.evaluate(({name,args})=>window.exportTools[name].execute(args),{name,args});
 const open=input=>q('#file-input').setInputFiles({name:'case.imagined.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(input))});
 await p.goto(base+'/viewer.html');await q('#loading').waitFor({state:'hidden'});
 await open(fixture);await q('.diagram-node[data-object-id=Icon]').waitFor();
 const fit=async()=>p.evaluate(()=>{
   return [...document.querySelectorAll('.zone-title')].map(g=>{
     const zone=g.dataset.objectId,frame=document.querySelector('.diagram-zone[data-object-id="'+zone+'"]>rect');
     const text=g.querySelector('text'),a=frame.getBBox(),b=text.getBBox(),c=g.querySelector('.zone-label-backing').getBBox();
     return {zone,inside:[b,c].every(v=>!v.width||v.x>=a.x-.5&&v.x+v.width<=a.x+a.width+.5),title:g.querySelector('title')?.textContent,text:text.textContent};
   });
 });
 const fitBefore=await fit();
 assert.ok(fitBefore.every(x=>x.inside));
 assert.match(fitBefore.find(t=>t.zone==='Tiny').text,/…/);assert.equal(fitBefore.find(t=>t.zone==='Tiny').title,fixture.diagram.zones[2].label);
 assert.equal(fitBefore.find(t=>t.zone==='Z').text,fixture.diagram.zones[0].label);
 const layout=await call('get_diagram');
 assert.equal(layout.model.zones.find(n=>n.id==='Z').width,240);
 const exported=(await call('export_diagram',{format:'svg'})).content;
 const measured=await p.evaluate(async sv=>{
   const root=new DOMParser().parseFromString(sv,'image/svg+xml').documentElement;
   const g=root.querySelector('.diagram-node[data-object-id=Icon]');
   const size=root.viewBox.baseVal.width,height=root.viewBox.baseVal.height;
   const {fitSlide}=await import('./pptx-export.mjs');
   const f=fitSlide(size,height),scale=f.cx/size;
   const expected=f.x+Math.round((20+Number(g.querySelector('text>tspan').getAttribute('x'))-root.viewBox.baseVal.x)*scale);
   const {editableSlide}=await import('./pptx-shapes.mjs');
   const raw=editableSlide({text:sv,width:size,height}).shapes;
   const tx=raw.match(/name="BrowserPublic client text"[\s\S]*?<a:off x="(-?\d+)"/);
   return {expected,actual:Number(tx?.[1]),anchor:Number(g.querySelector('text>tspan').getAttribute('x')),
     glyphRight:Number(g.querySelector('.label-icon').getAttribute('x'))+Number(g.querySelector('.label-icon').getAttribute('width'))};
 },exported);
 assert.equal(measured.anchor-measured.glyphRight,8);
 assert.equal(measured.actual,measured.expected,'PowerPoint starts text at the original anchor instead of consuming the 8-unit gap');
 if(process.env.OAUTH_EXPORT_FIXTURE){
   await open(JSON.parse(fs.readFileSync(process.env.OAUTH_EXPORT_FIXTURE,'utf8')));
   await p.waitForFunction(()=>document.querySelectorAll('.diagram-node').length===19);
   assert.ok((await fit()).every(x=>x.inside));
   await q('#btn-quick-export').click();await q('#editing-overlay [data-command=preview-pptx]').click();
   await q('#pptx-preview').waitFor({state:'visible'});
   const [download]=await Promise.all([p.waitForEvent('download'),q('#pptx-save').click()]);
   if(process.env.PPTX_OUTPUT)await download.saveAs(process.env.PPTX_OUTPUT);
   await q('#pptx-preview').waitFor({state:'hidden'});
   if(process.env.STUDIO_OUTPUT)await q('#viewport').screenshot({path:process.env.STUDIO_OUTPUT});
 }
 assert.deepEqual(errors,[]);
 console.log('PASS Studio/SVG headers stay inside their frames, exact icon gap survives in editable PowerPoint, and optional OAuth export');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
