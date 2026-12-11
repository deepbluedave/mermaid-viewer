import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { fitPdfPage, pdfLinkRects, diagramPdf } from '../pdf-export.mjs';

const width = 600, height = 400;
const viewBox = { x:-450, y:350, width, height };

test('PDF fits the whole SVG in the centre of a single A4 page, choosing its orientation', () => {
  const wide = fitPdfPage(viewBox);
  assert.ok(wide.pageWidth > wide.pageHeight);
  assert.ok(wide.left >= 24 - 1e-8 && wide.bottom >= 24 - 1e-8);
  assert.equal(wide.drawWidth / wide.drawHeight, width / height);
  assert.equal(wide.left + wide.drawWidth / 2, wide.pageWidth / 2);
  const tall = fitPdfPage({ ...viewBox, width:100, height:900 });
  assert.ok(tall.pageHeight > tall.pageWidth);
  assert.equal(tall.bottom + tall.drawHeight / 2, tall.pageHeight / 2);
  assert.throws(() => fitPdfPage({...viewBox, width:0}), /measure/);
});

test('PDF link coordinates map from nonzero SVG coordinates and clip to visible A4 artwork', () => {
  const fit = fitPdfPage(viewBox);
  const links = pdfLinkRects(viewBox, fit, [
    {x:-460,y:350,width:20,height:20,url:'https://example.org/docs#section'},
    {x:0,y:380,width:200,height:40,url:'https://example.org/second'},
    {x:0,y:380,width:20,height:20,url:'javascript:test'},
    {x:0,y:380,width:20,height:20,url:'https://user:pw@example.org/'},
    {x:200,y:380,width:20,height:20,url:'https://example.org/hidden'},
    {x:0,y:380,width:Number.NaN,height:20,url:'https://example.org/bad'},
  ]);
  assert.equal(links.length, 2);
  assert.equal(links[0].rect[0], fit.left);
  assert.equal(links[0].rect[3], fit.bottom + fit.drawHeight);
  assert.ok(Math.abs(links[1].rect[2] - (fit.left + fit.drawWidth)) < 1e-8);
  assert.equal(links[0].uri, 'https://example.org/docs#section');
});

test('PDF uses valid byte xref pointers, one rendered page, and hex-encoded annotations', async () => {
  const blob = diagramPdf({ width:1,height:1,bytes:deflateSync(Uint8Array.of(0,255,0)),
    dictionary:'/Filter /FlateDecode' },viewBox, [
    { x:0,y:380,width:30,height:24,url:'https://example.org/(abc)?q=hello#there' },
  ], 'Diagram ✓');
  assert.equal(blob.type, 'application/pdf');
  const text = Buffer.from(await blob.arrayBuffer()).toString('latin1');
  assert.ok(text.startsWith('%PDF-1.4\n'));
  assert.match(text, /\/Count 1\b/);
  assert.match(text, /\/Annots \[6 0 R\]/);
  assert.ok(text.includes('/URI <' + Buffer.from('https://example.org/(abc)?q=hello#there').toString('hex') + '>'));
  assert.match(text, /\/Title <feff004400690061006700720061006d00202713>/);
  assert.match(text,/\/Info 7 0 R/);
  const xref = Number(text.match(/startxref\n(\d+)\n/)[1]);
  assert.equal(text.slice(xref,xref+4),'xref');
  const pointers = text.slice(xref).split('\n').slice(3,10);
  for (const [i, pointer] of pointers.entries()) {
    assert.ok(text.slice(Number(pointer.split(' ')[0])).startsWith((i+1)+' 0 obj\n'));
  }
});
