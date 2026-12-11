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

const {collectSpeakerNotes}=await import('../pptx-notes.mjs');

test('speaker notes use visual order, identity labels, export scope and safe links',()=>{
 const noteNode=(id,label,x,y,extra={})=>({id,label,x,y,width:100,height:100,...extra});
 const a=noteNode('a','**Node A**',0,0,{textFormat:'markdown',showDescription:true,description:'description',notes:'note',attributes:[{name:'Owner',value:'Team'}],link:'https://example.com/doc?one=1&two=2'});
 const b=noteNode('b','Node B',70,0,{link:'javascript:void(0)'});
 const z=noteNode('z','Hidden zone',0,40,{collapsed:true});
 const aHidden=noteNode('hidden','Never export',0,60,{parentId:'z',notes:'secret'});
 const model={settings:{authoredLayout:true},nodes:[aHidden,b,a],zones:[z],edges:[]};
 const all=collectSpeakerNotes(model);
 assert.deepEqual(all.map(x=>x.label),['Node A','Node B']);
 assert.deepEqual(all[0],{label:'Node A',description:'description',notes:'note',attributes:[{name:'Owner',value:'Team'}],link:'https://example.com/doc?one=1&two=2'});
 assert.equal(all[1].link,undefined);
 assert.deepEqual(collectSpeakerNotes(model,new Set(['b','hidden'])).map(x=>x.label),['Node B']);
 assert.deepEqual(collectSpeakerNotes(model,new Set(['hidden'])),[]);
});

test('PowerPoint notes are real OPC notes parts with escaped bullets and validated external links',async()=>{
 const svg={text:'<svg/>',width:1,height:1},png=Uint8Array.of(137,80,78,71,0,0,0,0);
 const url='https://example.com/source?a=1&b=2';
 const entries=[{label:'A < B',description:'First line\nSecond line',notes:'Speaker-only',attributes:[{name:'Owner',value:'Team & ops'}],link:url},{label:'Other',attributes:[],link:url}];
 const files=async blob=>{
   const bytes=Buffer.from(await blob.arrayBuffer()),parts=new Map();
   for(let i=0;bytes.readUInt32LE(i)===0x04034b50;){
     const n=bytes.readUInt16LE(i+26),start=i+30+n+bytes.readUInt16LE(i+28),end=start+bytes.readUInt32LE(i+18);
     parts.set(bytes.subarray(i+30,i+30+n).toString(),bytes.subarray(start,end).toString());i=end;
   }
   return parts;
 };
 const parts=await files(diagramPptx(svg,png,{speakerNotes:entries})),plain=await files(diagramPptx(svg,png));
 assert.equal(parts.get('ppt/slides/slide1.xml'),plain.get('ppt/slides/slide1.xml'));
 assert(![...plain.keys()].some(x=>x.includes('notesSlide')||x.includes('notesMaster')));
 assert.match(parts.get('[Content_Types].xml'),/notesMaster\+xml.*notesSlide\+xml/);
 assert.match(parts.get('ppt/presentation.xml'),/<p:notesMasterIdLst><p:notesMasterId r:id="rId3"/);
 assert.match(parts.get('ppt/slides/_rels/slide1.xml.rels'),/rId4[^>]+notesSlide/);
 const notes=parts.get('ppt/notesSlides/notesSlide1.xml');
 assert.match(notes,/<p:ph type="body" idx="3"/);
 assert.equal(notes.match(/<a:buChar char="•"/g).length,2);
 for(const escaped of ['A &lt; B','First line','Second line','Speaker-only','Owner: ','Team &amp; ops','a=1&amp;b=2'])assert(notes.includes(escaped),escaped);
 assert.equal(notes.match(/<a:hlinkClick r:id="rId3"/g).length,2);
 assert.equal(parts.get('ppt/notesSlides/_rels/notesSlide1.xml.rels').match(/TargetMode="External"/g).length,1);
 assert.match(parts.get('ppt/notesSlides/_rels/notesSlide1.xml.rels'),/https:\/\/example\.com\/source\?a=1&amp;b=2/);
});

const {packDeck,pictureSlide,MAX_DECK_SLIDES}=await import('../pptx-export.mjs');
test('deck packaging preserves order, per-slide image and notes ownership',async()=>{
 const image=Uint8Array.of(137,80,78,71,0,0,0,0), svg=i=>({text:`<svg><!-- slide ${i} --></svg>`,width:1200,height:550});
 const slides=[
  {...pictureSlide(svg(1),image,{slideNo:1,speakerNotes:[{label:'First evidence',attributes:[],link:'https://example.com/first'}]}),name:'Matrix & notes'},
  {...pictureSlide(svg(2),image,{slideNo:2}),name:'Plain picture'},
  {shapes:'<p:sp/>',name:'Editable',speakerNotes:[{label:'Third evidence',attributes:[],link:'https://example.com/third'}]},
 ];
 const bytes=Buffer.from(await packDeck(slides).arrayBuffer()),parts=new Map();
 for(let i=0;bytes.readUInt32LE(i)===0x04034b50;){
   const n=bytes.readUInt16LE(i+26),start=i+30+n+bytes.readUInt16LE(i+28),end=start+bytes.readUInt32LE(i+18);
   const key=bytes.subarray(i+30,i+30+n).toString();assert(!parts.has(key),key);
   parts.set(key,bytes.subarray(start,end).toString());i=end;
 }
 assert.match(parts.get('ppt/presentation.xml'),/notesMasterId r:id="rId5".*sldId id="256" r:id="rId2".*sldId id="257" r:id="rId3".*sldId id="258" r:id="rId4"/);
 assert.match(parts.get('ppt/slides/slide1.xml'),/name="Matrix &amp; notes"/);
 assert.match(parts.get('ppt/slides/slide2.xml'),/name="Plain picture"/);
 assert.match(parts.get('ppt/slides/slide3.xml'),/name="Editable"/);
 assert.match(parts.get('ppt/slides/_rels/slide2.xml.rels'),/diagram-2\.svg/);
 assert.match(parts.get('ppt/media/diagram-2.svg'),/slide 2/);
 assert.match(parts.get('ppt/notesSlides/_rels/notesSlide1.xml.rels'),/slide1\.xml.*example\.com\/first/);
 assert(!parts.has('ppt/notesSlides/notesSlide2.xml'));
 assert.match(parts.get('ppt/notesSlides/_rels/notesSlide3.xml.rels'),/slide3\.xml.*example\.com\/third/);
 assert.match(parts.get('ppt/notesSlides/notesSlide3.xml'),/Third evidence/);
 assert(!parts.get('ppt/notesSlides/notesSlide3.xml').includes('First evidence'));
 assert.throws(()=>packDeck([]),/Choose between/);
 assert.throws(()=>packDeck(Array(MAX_DECK_SLIDES+1).fill({shapes:'<p:sp/>'})),/Choose between/);
});
