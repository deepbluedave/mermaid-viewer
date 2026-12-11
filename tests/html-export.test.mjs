import test from 'node:test';
import assert from 'node:assert/strict';
import {diagramHtml} from '../html-export.mjs';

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
