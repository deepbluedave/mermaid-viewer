const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=(process.env.DIAGRAM_URL||'http://127.0.0.1:8149')+'/viewer.html';
const shape=(id,x,y)=>({id,label:id,x,y,width:100,height:24});
const edge=(id,source,target,y,label)=>({id,source,target,sourceSide:'east',targetSide:'west',points:[{x:100,y},{x:500,y}],label,direction:'none'});
const fixture={format:'studio-imagined',version:1,title:'Label clearance test',diagram:{zones:[],nodes:[
  shape('A',0,93),shape('B',500,93),shape('C',0,108),shape('D',500,108),shape('E',0,123),shape('F',500,123)
],connections:[edge('top','A','B',105,''),edge('middle','C','D',120,'If fail'),edge('bottom','E','F',135,'')]}};
const distance=(id,box,edges)=>Math.min(...edges.filter(e=>e.id!==id).flatMap(e=>e.points.slice(1).map((p,i)=>{
 const q=e.points[i];
 return Math.hypot(Math.max(0,Math.min(p[0],q[0])-box.x-box.w,box.x-Math.max(p[0],q[0])),
   Math.max(0,Math.min(p[1],q[1])-box.y-box.h,box.y-Math.max(p[1],q[1])))-e.stroke/2;
})));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try {
   async function sample(drawing,baseline){
     const page=await browser.newPage({viewport:{width:1500,height:950}});
     const errors=[];page.on('pageerror',error=>errors.push(error.message));
     if(baseline)await page.route('**/labels.mjs*',route=>route.fulfill({contentType:'text/javascript',path:process.env.LABEL_BASELINE}));
     await page.goto(url);
     await page.locator('#loading').waitFor({state:'hidden'});
     await page.locator('#file-input').setInputFiles({name:'fixture.imagined.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(drawing))});
     await page.locator('.diagram-node').first().waitFor();
     await page.locator('#btn-view-menu').click();
     await page.getByRole('menuitemcheckbox',{name:'Graph Paper view'}).click();
     const v=await page.evaluate(()=>{
       return {edges:[...document.querySelectorAll('.edge-line')].map(el=>({
         id:el.dataset.edgeId,stroke:parseFloat(el.style.strokeWidth),points:[...el.getAttribute('d').matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)].map(m=>[+m[1],+m[2]])
       })),labels:[...document.querySelectorAll('.edge-label')].map(el=>{
         const id=el.dataset.objectId,{e:x,f:y}=el.transform.baseVal.getItem(0).matrix,box=el.querySelector('rect');
         return {id,text:el.querySelector('text').textContent,x:x+box.x.baseVal.value,y:y+box.y.baseVal.value,w:box.width.baseVal.value,h:box.height.baseVal.value,leader:!!el.querySelector('line')};
       })};
     });
     assert.deepEqual(errors,[]);
     await page.close();
     return v;
   }
   const updated=await sample(fixture,false),target=updated.labels.find(x=>x.id==='middle');
   assert.ok(distance(target.id,target,updated.edges)>=12);
   assert.equal(target.leader,true);
   if(process.env.RAIL_FIXTURE&&process.env.LABEL_BASELINE){
     const rail=JSON.parse(fs.readFileSync(process.env.RAIL_FIXTURE,'utf8'));
     const before=await sample(rail,true),after=await sample(rail,false);
     assert.deepEqual(after.edges,before.edges,'exact points and line styles unchanged');
     const m=new Map(before.labels.map(l=>[l.id,l]));
     const changes=after.labels.map(l=>[l.id,l.text,distance(l.id,m.get(l.id),before.edges),distance(l.id,l,after.edges),l.leader]).filter(x=>x[2]!==x[3]||x[1]==='If fail');
     const crew=changes.find(x=>x[0]==='C29');
     assert.ok(crew[3]>=12&&crew[3]>crew[2],'the cramped rail crew-check label finds a clearer position');
     console.log(JSON.stringify(changes));
   }
   console.log('PASS automatic labels leave space near unrelated strokes, with unchanged route geometry');
 } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
