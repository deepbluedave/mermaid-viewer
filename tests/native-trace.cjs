const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const base = process.env.DIAGRAM_URL || 'http://127.0.0.1:8000';

(async () => {
  const browser = await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH,
    args:['--no-sandbox']
  });
  try {
    const page = await browser.newPage({viewport:{width:1280,height:800}});
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      const tools = {};
      Object.defineProperty(document, 'modelContext', {value:{registerTool(t){tools[t.name]=t;}}});
      window.traceTestTools = tools;
    });
    await page.goto(base + '/viewer.html');
    await page.getByText('Agent tools ready').waitFor({state:'visible'});
    await page.getByRole('menuitem',{name:'View',exact:true}).click();
    await page.getByRole('menuitemcheckbox',{name:'Mermaid source',exact:true}).click();
    await page.locator('#editor').fill('flowchart LR\n  Entry --> Gateway\n  Gateway --> Database\n  Gateway --> Audit');
    await page.getByRole('button',{name:'Apply source',exact:true}).click();
    await page.getByText('Source applied.',{exact:true}).waitFor({state:'visible'});
    const before = await page.evaluate(() => window.traceTestTools.get_diagram.execute({}));
    await page.getByRole('menuitem',{name:'View',exact:true}).click();
    await page.getByRole('menuitem',{name:'Trace a flow…'}).click();
    await page.getByLabel('Source',{exact:true}).selectOption('Entry');
    await page.getByLabel('Target',{exact:true}).selectOption('Database');
    await page.getByText('2 connections in the flow.',{exact:true}).waitFor({state:'visible'});
    assert.equal(await page.locator('.diagram-edge.trace-active').count(),2);
    assert.equal(await page.locator('[data-object-id="Audit"].trace-dimmed').count(),1);
    const query = await page.evaluate(() => window.traceTestTools.trace_flow.execute({sourceId:'Entry',targetId:'Database'}));
    assert.equal(query.revision,before.revision);
    assert.equal(query.edgeIds.length,2);
    assert.deepEqual(new Set(query.nodeIds),new Set(['Entry','Gateway','Database']));
    const rendered = await page.locator('.diagram-edge.trace-active').evaluateAll(els=>els.map(el=>el.dataset.objectId));
    assert.deepEqual(new Set(rendered),new Set(query.edgeIds));
    const svg = await page.evaluate(() => window.traceTestTools.export_diagram.execute({format:'svg'}));
    assert.doesNotMatch(svg.content,/trace-active|trace-dimmed/);
    await page.getByLabel('Source',{exact:true}).selectOption('Database');
    await page.getByText('Choose two different objects.',{exact:true}).waitFor();
    await page.getByLabel('Target',{exact:true}).selectOption('Entry');
    await page.getByText('No route follows the arrows from source to target.',{exact:true}).waitFor();
    assert.equal(await page.locator('.trace-dimmed').count(),0);
    await page.getByRole('button',{name:'Close trace',exact:true}).focus();
    await page.keyboard.press('Escape');
    await page.locator('#trace-panel').waitFor({state:'hidden'});
    assert.equal(await page.getByRole('menuitem',{name:'View',exact:true}).evaluate(el=>el===document.activeElement),true);
    await page.setViewportSize({width:390,height:740});
    await page.getByRole('menuitem',{name:'View',exact:true}).click();
    await page.getByRole('menuitem',{name:'Trace a flow…'}).click();
    const bounds = await page.locator('#trace-panel').boundingBox();
    assert(bounds.x>=0&&bounds.x+bounds.width<=390);
    await page.getByRole('button',{name:'Close trace',exact:true}).click();
    const after = await page.evaluate(() => window.traceTestTools.get_diagram.execute({}));
    assert.deepEqual(after.model,before.model);
    assert.equal(after.revision,before.revision);
    assert.deepEqual(errors,[]);
    console.log('Passed: desktop live highlight, WebMCP parity, export isolation, no route, Escape focus, mobile layout and no model mutation.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
