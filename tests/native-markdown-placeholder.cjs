const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8179';
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{
 const p=await browser.newPage({viewport:{width:1440,height:850}});
 p.setDefaultTimeout(8000);
 const q=s=>p.locator(s),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const data=label=>({format:'studio-imagined',version:1,title:'Placeholder test',diagram:{zones:[],nodes:[{id:'Step5',label,textFormat:'markdown',x:50,y:50,width:300,height:90}],connections:[]}});
 const file=(name,project)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
 const open=(name,project)=>q('#file-input').setInputFiles(file(name,project));
 await p.goto(base+'/viewer.html');await q('#loading').waitFor({state:'hidden'});
 await open('placeholder.imagined.json',data('**Token exchange**\nBearer <access_token>'));
 const step=q('.diagram-node[data-object-id=Step5]');
 await step.waitFor();
 assert.match(await step.textContent(),/Bearer \[access_token\]/);
 assert.match(await q('#status').textContent(),/Made 1 Markdown placeholder/);
 assert.equal(await q('#error-banner').isVisible(),false);
 const tabs=await q('#diagram-tab-list [role=tab]').count();
 await open('still-rejected.imagined.json',data('<em>Plain sample</em>'));
 await q('#error-banner').waitFor({state:'visible'});
 assert.match(await q('#error-message').textContent(),/Step5\.label: Markdown/);
 assert.equal(await q('#diagram-tab-list [role=tab]').count(),tabs);
 assert.match(await step.textContent(),/Bearer \[access_token\]/);
 await q('#file-input').setInputFiles([file('one.imagined.json',data('Token <access_token>')),file('two.imagined.json',data('Context <session_id>'))]);
 await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('Made 2 Markdown placeholders'));
 if(process.env.OAUTH_FIXTURE){
   await open('oauth-test.imagined.json',JSON.parse(fs.readFileSync(process.env.OAUTH_FIXTURE,'utf8')));
   await p.waitForFunction(()=>document.querySelectorAll('.diagram-node').length===19);
   assert.equal(await q('.diagram-zone').count(),5);
   assert.equal(await q('.diagram-edge').count(),8);
   assert.match(await step.textContent(),/Bearer \[access_token\]/);
   assert.equal(await q('#error-banner').isVisible(),false);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS placeholder repair on normal and batch Studio Open; unsupported markup still names its field and leaves the tab unchanged');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
