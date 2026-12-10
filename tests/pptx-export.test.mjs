import {test} from 'node:test';
import assert from 'node:assert/strict';
import {diagramPptx,fitSlide} from '../pptx-export.mjs';
const W=12192000,H=6858000,margin=.4*914400;
for(const [width,height]of [[2400,300],[320,1600],[1920,1080],[960,960]])test(`slide contains and centres a ${width}×${height} diagram`,()=>{
  const {x,y,cx,cy}=fitSlide(width,height);
  assert(x>=margin&&y>=margin&&x+cx<=W-margin&&y+cy<=H-margin);
  assert(Math.abs(2*x+cx-W)<=1&&Math.abs(2*y+cy-H)<=1);
  assert(Math.abs(cx/cy-width/height)<1e-4);
  assert(x===margin||y===margin);
});
test('slide geometry rejects invalid dimensions',()=>{assert.throws(()=>fitSlide(0,200));assert.throws(()=>fitSlide(2,2,4));});
test('PowerPoint archive has one slide, embedded SVG and actual PNG fallback',async()=>{
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j6r8AAAAASUVORK5CYII=','base64');
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';
 const result=diagramPptx({text:svg,width:1,height:1},png,{name:'A & B "test"'});
 assert.equal(result.type,'application/vnd.openxmlformats-officedocument.presentationml.presentation');
 const bytes=Buffer.from(await result.arrayBuffer()),entries=new Map();
 let i=0;while(bytes.readUInt32LE(i)===0x04034b50){
  const n=bytes.readUInt16LE(i+26),count=bytes.readUInt32LE(i+18),extra=bytes.readUInt16LE(i+28);
  const start=i+30+n+extra;entries.set(bytes.subarray(i+30,i+30+n).toString(),bytes.subarray(start,start+count));i=start+count;
 }
 assert.equal(bytes.readUInt32LE(i),0x02014b50);
 assert.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50);
 assert.equal(bytes.readUInt16LE(bytes.length-12),entries.size);
 assert.deepEqual([...entries.keys()].filter(s=>/^ppt\/slides\/slide\d+\.xml$/.test(s)),['ppt/slides/slide1.xml']);
 assert.match(entries.get('ppt/presentation.xml').toString(),/<p:sldSz cx="12192000" cy="6858000"/);
 const xml=entries.get('ppt/slides/slide1.xml').toString();
 assert.match(xml,/A &amp; B &quot;test&quot;/);
 assert.match(xml,/<a:blip r:embed="rId2">/);
 assert.match(xml,/<asvg:svgBlip [^>]+r:embed="rId3"/);
 assert.equal(entries.get('ppt/media/diagram.svg').toString(),svg);
 assert.deepEqual(entries.get('ppt/media/diagram.png'),png);
});
