// Start a local HTTP server at the repository root and set CHROMIUM_PATH if needed.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
(async()=>{
 const base=process.env.DIAGRAM_URL||'http://127.0.0.1:8000';
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1550,height:930},acceptDownloads:true});
  page.setDefaultTimeout(8000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const q=s=>page.locator(s), command=(name,root)=> (root||page).locator('[data-command="'+name+'"]'),menu=name=>page.getByRole('menu',{name,exact:true});
  await page.goto(base+'/viewer.html');
  await q('#btn-quick-export:enabled').waitFor();
  const payload=(name,label)=>({name:name+'.imagined.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({
   format:'studio-imagined',version:1,title:name,diagram:{zones:[],connections:[],
    nodes:[{id:'Card',label,x:30,y:30,width:370,height:115,description:'Role: '+label,notes:'A note for '+label}]}
  }))});
  await q('#file-input').setInputFiles([payload('First','First example'),payload('Second','Second example')]);
  await page.getByRole('tab').filter({hasText:'Second'}).waitFor();
  const openedTabs=await page.getByRole('tab').allTextContents();
  const bytes=async(promise,trigger)=>{const [d]=await Promise.all([promise,trigger()]);return d;};
  const download=trigger=>bytes(page.waitForEvent('download'),trigger);
  const ppt=async()=>{await q('#btn-quick-export').click();const ex=menu('Export');
   assert.equal(await ex.locator('[data-command*=pptx]').count(),1);
   assert.equal(await command('html-exports',ex).count(),1);
   await command('preview-pptx',ex).click();await q('#pptx-save:enabled').waitFor();
  };
  const xml=(d,file)=>execFileSync('unzip',['-p',d,file],{encoding:'utf8'});
  await ppt();
  await q('#pptx-include-notes').check();
  await q('#pptx-format').selectOption('picture');
  await q('#pptx-open-deck').click();
  assert.equal(await q('#pptx-preview').isVisible(),false);
  assert.equal(await q('#deck-format').inputValue(),'picture');
  assert.equal(await q('#deck-notes').isChecked(),true);
  await q('#deck-format').selectOption('editable');
  await q('#deck-back').click();
  await q('#pptx-save:enabled').waitFor();
  assert.equal(await q('#pptx-format').inputValue(),'editable');
  assert.equal(await q('#pptx-include-notes').isChecked(),true);
  const single=await download(()=>q('#pptx-save').click());
  assert.match(xml(await single.path(),'ppt/slides/slide1.xml'),/<p:sp>/);
  assert.match(xml(await single.path(),'ppt/notesSlides/notesSlide1.xml'),/A note for/);
  await ppt();await q('#pptx-format').selectOption('picture');
  const picture=await download(()=>q('#pptx-save').click());
  assert.match(xml(await picture.path(),'ppt/slides/slide1.xml'),/<p:pic>/);
  await ppt();await q('#pptx-open-deck').click();await q('#deck-all').click();await q('#deck-notes').check();
  await q('#deck-tabs').getByRole('button',{name:/Move Second up/}).click();
  const deck=await download(()=>q('#deck-save').click());
  assert.match(xml(await deck.path(),'ppt/slides/slide1.xml'),/Second example/);
  assert.match(xml(await deck.path(),'ppt/slides/slide2.xml'),/First example/);
  assert.match(xml(await deck.path(),'ppt/notesSlides/notesSlide2.xml'),/A note for First example/);
  assert.deepEqual(await page.getByRole('tab').allTextContents(),openedTabs);
  // The File menu uses the same options, with working keyboard navigation through both submenus.
  await q('#btn-project-menu').click();
  await command('export',menu('File')).press('ArrowRight');
  await command('html-exports',menu('Export')).press('ArrowRight');
  const htmlMenu=menu('HTML export');
  assert.equal(await htmlMenu.getByRole('menuitem').count(),2);
  await page.keyboard.press('ArrowLeft');await command('html-exports',menu('Export')).press('ArrowRight');
  const plain=await download(()=>command('export-html',htmlMenu).press('Enter'));
  assert.doesNotMatch(await fs.readFile(await plain.path(),'utf8'),/project-json|data-node-context/);
  await q('#btn-quick-export').click();await command('html-exports',menu('Export')).press('ArrowRight');
  const rich=await download(()=>command('export-html-review',menu('HTML export')).click());
  assert.match(await fs.readFile(await rich.path(),'utf8'),/project-json/);
  await q('#btn-command-palette').click();await q('#command-search').fill('PowerPoint');
  assert.equal(await q('.command-results button').count(),1);
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:390,height:844});
  await q('#btn-project-menu').click();await command('export',menu('File')).click();
  await command('html-exports',menu('Export')).click();
  const narrow=await menu('HTML export').boundingBox();
  assert.ok(narrow&&narrow.x>=0&&narrow.x+narrow.width<=390);
  await page.keyboard.press('Escape');await command('preview-pptx',menu('Export')).click();
  assert.equal(await q('#pptx-open-deck').isVisible(),true);
  await q('#pptx-close').click();
  assert.deepEqual(errors,[]);
  console.log('Passed: grouped Quick Export and File menus, keyboard navigation, single slide modes, notes, ordered deck and both HTML outputs.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
