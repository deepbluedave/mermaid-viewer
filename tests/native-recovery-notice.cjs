// Exercise real pointer dispatch, not element.click(), which bypasses canvas capture.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  for(const action of ['Restore recovery','Discard recovery']){
   const page=await browser.newPage();
   await page.addInitScript(()=>{
     const tab='native-recovery-test';
     sessionStorage.setItem('diagram-studio.tab',tab);
     localStorage.setItem('diagram-studio.recovery.v1.'+tab,JSON.stringify({
       version:1,time:Date.now(),filename:'recovery-test.json',sourceDraft:null,
       content:JSON.stringify({version:1,settings:{direction:'TD',layout:'adaptive',grid:false,view:{x:0,y:0,scale:1}},
        nodes:[{id:'A',label:'Recovered diagram',x:100,y:160,width:180,height:60,shape:'rectangle',parentId:null}],edges:[],zones:[]})
     }));
   });
   await page.goto(base+'/viewer.html');
   const badge=page.getByRole('button',{name:'Recovery available'});
   await badge.waitFor();
   assert.equal(await page.locator('#file-notice').isHidden(),true);
   await badge.click();
   await page.getByRole('button',{name:'Close',exact:true}).click();
   assert.equal(await page.locator('#file-notice').isHidden(),true);
   assert.equal(await badge.isVisible(),true,'closing keeps browser copy');
   await badge.click();
   const control=page.getByRole('button',{name:action,exact:true});
   await control.click({timeout:5000});
   await page.waitForFunction(()=>document.querySelector('#file-notice').hidden,null,{timeout:3500});
   const nodes=page.locator('.diagram-node');
   if(action==='Restore recovery'){
    await nodes.first().waitFor();assert.match(await nodes.first().textContent(),/Recovered diagram/);
    assert.match(await page.locator('#file-state').textContent(),/Unsaved changes/);
   }else assert.equal(await nodes.count(),0);
   await page.close();
  }
  console.log('PASS: real mouse clicks restore and discard only their respective recovery copies.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
