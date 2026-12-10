// Run against an integration build served over HTTP; pass environment DIAGRAM_URL if needed.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox'],headless:true});
  try{
    const p=await browser.newPage({viewport:{width:1366,height:840}});
    const unexpected=[];p.on('pageerror',e=>unexpected.push(e.message));
    await p.goto(base+'/viewer.html');await p.locator('#loading').waitFor({state:'hidden'});
    const q=s=>p.locator(s),point=async(selector)=>{const b=await q(selector).boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2};};
    async function drag(from,to){
      await p.mouse.move(from.x,from.y);await p.mouse.down();await p.mouse.move(to.x,to.y,{steps:12});await p.mouse.up();
    }
    await q('#btn-hide-hierarchy').click();await q('#btn-close-properties').click();
    const canvas=await q('#viewport').boundingBox();
    const at=(x,y)=>({x:canvas.x+x,y:canvas.y+y});
    await q('#viewport').focus();await p.keyboard.press('n');await p.mouse.click(at(290,270).x,at(290,270).y);
    const handle='[data-connect-create="Node1"]';
    const count=async(nodes,edges)=>{
      assert.equal(await q('#world .diagram-node').count(),nodes);
      assert.equal(await q('#world .diagram-edge').count(),edges);
    };
    const chooser=p.getByRole('dialog',{name:'Connect to a new node'});
    await count(1,0);
    await drag(await point(handle),at(585,290));
    await chooser.waitFor();await q('.connected-preview-marker').waitFor();await count(1,0);await p.keyboard.press('Escape');await chooser.waitFor({state:'hidden'});await q('.connected-preview-marker').waitFor({state:'hidden'});await count(1,0);
    assert.equal(await q(handle).evaluate(el=>el===document.activeElement),true);
    await q(handle).press('Enter');await chooser.waitFor();assert.equal(await chooser.getByRole('button',{name:'Zone',exact:true}).count(),0);
    await p.keyboard.press('Escape');
    await drag(await point(handle),at(585,290));await chooser.waitFor();
    if(process.env.CONNECT_SCREENSHOT)await p.screenshot({path:process.env.CONNECT_SCREENSHOT});
    const s3=chooser.locator('[data-insert-tile="node:icon:logos:aws-s3"]').first();
    await s3.click();await q('.connected-preview-marker').waitFor({state:'hidden'});await count(2,1);
    assert.equal(await q('#world [data-object-id="Node2"] [data-icon]').getAttribute('data-icon'),'logos:aws-s3');
    assert.equal(await q('#world .diagram-node.selected').getAttribute('data-object-id'),'Node2');
    await q('#btn-undo').click();await count(1,0);
    await q('#btn-redo').click();await count(2,1);
    await q('#world .diagram-node[data-object-id="Node1"]').click();
    await drag(await point(handle),await point('#world .diagram-node[data-object-id="Node2"]'));
    await count(2,2);assert.equal(await chooser.isVisible(),false);
    await q('#btn-undo').click();await count(2,1);
    await q('button[data-tool="connect"]').click();
    await p.mouse.click(at(290,270).x,at(290,270).y);
    await p.mouse.click(at(585,290).x,at(585,290).y);
    await count(2,2);assert.equal(await chooser.isVisible(),false);
    assert.deepEqual(unexpected,[]);
    console.log('Connect-and-create passed: drag, keyboard, Escape, AWS icon, atomic undo/redo and traditional Connect.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
