// Start a local HTTP server at the repository root, then run this with Playwright.
const assert=require('node:assert/strict');
let chromium;
try{({chromium}=require('playwright'));}catch{({chromium}=require('/opt/codex/runtimes/cua/lib/node_modules/playwright'));}
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
const {readFileSync}=require('node:fs');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox'],headless:true});try{
const p=await b.newPage({viewport:{width:1700,height:900},acceptDownloads:true});
const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto(base+'/viewer.html');await p.waitForSelector('#loading',{state:'hidden'});
const q=s=>p.locator(s), click=s=>q(s).click({timeout:4000});
const context=async command=>{const direct='#desktop-'+command;if(await q(direct).isVisible())await click(direct);else{await click('#desktop-selection-more');await click('#editing-overlay [data-command="'+command+'"]');}};

const absent=async s=>assert.equal(await q(s).isVisible(),false,s);
const view=await q('#viewport').boundingBox();const place=(x,y)=>p.mouse.click(view.x+x,view.y+y);
await click('#btn-hide-hierarchy');await click('#btn-close-properties');await absent('#source-panel');await absent('#properties-panel');
await click('#btn-insert');await click('#btn-insert-icons');await q('#icon-picker-search').fill('aws ec2');await click('#icon-picker-results [data-icon="logos:aws-ec2"]');await place(360,235);
const node=n=>q('.diagram-node[data-object-id="Node'+n+'"]');
assert.equal(await node(1).locator('[data-icon]').getAttribute('data-icon'),'logos:aws-ec2');
await context('pick-node-icon');await q('#icon-picker-search').fill('aws lambda');await click('#icon-picker-results [data-icon="logos:aws-lambda"]');assert.equal(await node(1).locator('[data-icon]').getAttribute('data-icon'),'logos:aws-lambda');
await click('#btn-undo');assert.equal(await node(1).locator('[data-icon]').getAttribute('data-icon'),'logos:aws-ec2');
await click('#btn-insert');await q('.insert-tiles[aria-label="Recent insertions"] [data-insert-tile="node:icon:logos:aws-ec2"]').waitFor();
const tile=await q('.insert-tiles[aria-label="AWS starters"] [data-insert-tile="node:icon:logos:aws-s3"]').boundingBox();
await p.mouse.move(tile.x+tile.width/2,tile.y+tile.height/2);await p.mouse.down();await p.mouse.move(view.x+750,view.y+310,{steps:12});
await q('.placement-preview').waitFor({timeout:3500});await p.mouse.up();
assert.equal(await node(2).locator('[data-icon]').getAttribute('data-icon'),'logos:aws-s3');
let a=await node(1).boundingBox(),d=await node(2).boundingBox();
await p.keyboard.down('Shift');await p.mouse.click(a.x+a.width/2,a.y+a.height/2);await p.keyboard.up('Shift');
await context('align');await click('.editing-overlay [data-command="arrange"][aria-label="Top"]');
const stateXY=async(n)=> (await node(n).getAttribute('transform')).match(/translate\(([^,]+),([^\)]+)\)/).slice(1).map(Number);
assert.equal((await stateXY(1))[1],(await stateXY(2))[1]);
await click('button[data-tool="connect"]');
a=await node(1).boundingBox();d=await node(2).boundingBox();
await p.mouse.click(a.x+a.width/2,a.y+a.height/2);await p.mouse.click(d.x+d.width/2,d.y+d.height/2);
await context('route-tools');assert.equal(await q('.editing-overlay [data-command="waypoint"]').isVisible(),true);await p.keyboard.press('Escape');
await click('#btn-view-menu');await click('#editing-overlay [data-command=trace-flow]');await q('#trace-source').selectOption('Node1');await q('#trace-target').selectOption('Node2');
assert.match(await q('#trace-summary').textContent(),/1 connection/);
await click('#trace-close');await click('#btn-edit-menu');await click('#editing-overlay [data-command=find-diagram]');assert.equal(await q('#find-dialog').isVisible(),true);await p.keyboard.press('Escape');
await click('#btn-view-menu');await click('#editing-overlay [data-command=presentation]');assert.equal(await q('#present-dialog').isVisible(),true);await click('#present-exit');
await click('#btn-format-menu');await click('#editing-overlay [data-command=theme]');assert.equal(await q('.theme-card').count()>1,true);await p.keyboard.press('Escape');
await click('#btn-quick-export');assert.equal(await q('#editing-overlay [data-command="preview-pptx"]').isVisible(),true);
 await click('[data-command="preview-pptx"]');
const [dl]=await Promise.all([p.waitForEvent('download',{timeout:15000}),click('#pptx-save')]);
const path=await dl.path();assert.match(dl.suggestedFilename(),/editable.*\.pptx|\.pptx$/i);assert.equal(readFileSync(path).subarray(0,2).toString(),'PK');
assert.deepEqual(errors,[]);console.log('Native AWS workflow passed');
for(const w of [1920,1801,1700,1601,1551,1440,1361,1280,1150,1101,1081,1024,1001,951,921,851,390]){
 await p.setViewportSize({width:w,height:840});
 const r=await p.evaluate(()=>{const x=document.querySelector('.topbar');const els=[...x.querySelectorAll('button')].filter(e=>e.getClientRects().length).sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left);const a=els.map(e=>[e.id||e.dataset.tool,e.getBoundingClientRect().left,e.getBoundingClientRect().right,e.getBoundingClientRect().top]);return {over:a.filter((e,i)=>e[2]>innerWidth||a.slice(i+1).some(k=>k[3]===e[3]&&k[1]+.5<e[2])).map(e=>e[0]),right:Math.ceil(Math.max(...a.map(e=>e[2])))}});
 console.log(w,r);assert.deepEqual(r.over,[]);
 if(w===1440)await p.screenshot({path:'/tmp/desktop-toolbar-1440.png'});
}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
