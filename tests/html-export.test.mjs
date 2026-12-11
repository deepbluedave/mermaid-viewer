import test from 'node:test';
import assert from 'node:assert/strict';
import {diagramHtml,diagramHtmlWithContext} from '../html-export.mjs';

test('HTML snapshot embeds the exact UTF-8 art and escapes the title',()=>{
  const text='<svg xmlns="http://www.w3.org/2000/svg"><text>Résilience · 東京</text></svg>';
  const html=diagramHtml({text,width:440.4,height:205.1},'Risk & <controls> "daily"');
  assert.match(html,/^<!doctype html>/);
  assert.match(html,/<h1>Risk &amp; &lt;controls&gt; &quot;daily&quot;<\/h1>/);
  const embedded=html.match(/src="data:image\/svg\+xml;base64,([^"]+)"/)[1];
  assert.equal(Buffer.from(embedded,'base64').toString('utf8'),text);
  assert.match(html,/width="441" height="206"/);
  assert.match(html,/default-src 'none'; img-src data:/);
  assert.doesNotMatch(html,/<(?:script|iframe|form|a|svg)\b|https?:\/\//);
});

test('HTML export rejects invalid measurements and supplies a title fallback',()=>{
  assert.throws(()=>diagramHtml({text:'<svg/>',width:0,height:10}),/Could not measure/);
  assert.throws(()=>diagramHtml({text:'<svg/>',width:15,height:NaN}),/Could not measure/);
  assert.match(diagramHtml({text:'<svg/>',width:15,height:10},' '),/<title>Diagram<\/title>/);
});

const richSvg={text:'<svg xmlns="http://www.w3.org/2000/svg"/>',width:800,height:400,viewBox:{x:-100,y:-40,width:800,height:400}};
const richModel=()=>({
  version:1,
  nodes:[
    {id:'Front',label:'Entry & API',x:100,y:60,width:160,height:80,parentId:null,shape:'rectangle',link:'https://example.org/catalog?a=1&b=2#api',description:'What it does <here>',notes:'First line\nSecond line',attributes:[{name:'Trust',value:'External'}]},
    {id:'Inner',label:'Résilience',x:360,y:70,width:150,height:70,parentId:'Group',shape:'rectangle',link:'https://example.org/#inner',notes:'</pre><img src="not-loaded" onerror="alert(1)">'}
  ],
  zones:[{id:'Group',label:'Runtime',x:310,y:20,width:240,height:180,parentId:null,collapsed:true,notes:'Boundary note'}],
  edges:[{id:'Road',label:'Request',description:'Flow details',notes:'Flow note',source:'Front',target:'Inner',style:'normal',routing:'orthogonal',direction:'forward'}],
  settings:{direction:'LR',grid:true,layout:'adaptive',authoredLayout:true,view:{x:22,y:-15,scale:1}}
});

test('full HTML is script-free and embeds the exact project, including off-canvas context',()=>{
  const model=richModel(),html=diagramHtmlWithContext(richSvg,'Proof',model);
  const payload=html.match(/<pre id="project-json">([\s\S]*?)<\/pre>/)[1].replace(/&(amp|lt|gt|quot|#39);/g,
    (_,entity)=>({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'"}[entity]));
  assert.deepEqual(JSON.parse(payload),model);
  const sections=html.slice(0,html.indexOf('<pre id="project-json">'));
  for(const phrase of ['What it does &lt;here&gt;','Boundary note','Flow note','Trust','External','Not shown on the canvas'])assert.ok(sections.includes(phrase),phrase);
  assert.match(html,/href="https:\/\/example.org\/catalog\?a=1&amp;b=2#api" target="_blank" rel="noopener noreferrer" class="hotspot"[^>]+left:25%;top:25%;width:20%;height:20%/);
  assert.equal((html.match(/class="hotspot"/g)||[]).length,1);
  assert.match(html,/href="https:\/\/example.org\/#inner"/);
  assert.doesNotMatch(html,/<(?:script|iframe|form|svg)\b|<img src="not-loaded"/);
  assert.throws(()=>diagramHtmlWithContext({...richSvg,viewBox:null},'Proof',model),/Could not position/);
});

test('full HTML refuses unsafe external navigation, including on folded nodes',()=>{
  const model=richModel();
  for(const link of ['javascript:alert(1)','https://someone@example.org/','//example.org']){
    model.nodes[1].link=link;
    assert.throws(()=>diagramHtmlWithContext(richSvg,'Proof',model),/complete http/);
  }
});
