import {notesContentTypes,speakerNotesParts} from './pptx-notes.mjs';
// PresentationML / OPC single-slide export. No network or runtime dependency.
const A='http://schemas.openxmlformats.org/drawingml/2006/main';
const P='http://schemas.openxmlformats.org/presentationml/2006/main';
const R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const REL='http://schemas.openxmlformats.org/package/2006/relationships';
const PNG='image/png',SVG='image/svg+xml';
const MIME='application/vnd.openxmlformats-officedocument.presentationml.presentation';
const XML='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const EMU=914400,SW=12192000,SH=6858000;
const enc=new TextEncoder();
export const xmlEscape=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function fitSlide(width,height,margin=.4){
  if(![width,height].every(x=>Number.isFinite(x)&&x>0)||!Number.isFinite(margin)||margin<0||margin*2*EMU>=SH)throw new Error('Invalid diagram or slide size.');
  const m=margin*EMU,scale=Math.min((SW-2*m)/width,(SH-2*m)/height);
  const cx=Math.max(1,Math.round(width*scale)),cy=Math.max(1,Math.round(height*scale));
  return {x:Math.round((SW-cx)/2),y:Math.round((SH-cy)/2),cx,cy};
}
const table=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i;});
const crc=bytes=>{let n=0xffffffff;for(const b of bytes)n=table[(n^b)&255]^(n>>>8);return (n^0xffffffff)>>>0;};

// The package contains already-compressed PNG bytes. Store ZIP parts directly.
function zip(parts){
  const files=[],directory=[];let offset=0,size=0;
  const header=length=>{const bytes=new Uint8Array(length),v=new DataView(bytes.buffer);return {bytes,short:(o,n)=>v.setUint16(o,n,true),long:(o,n)=>v.setUint32(o,n,true)};};
  for(const [path,input]of parts){
    const name=enc.encode(path),data=typeof input==='string'?enc.encode(input):input,sum=crc(data);
    const l=header(30+name.length);l.long(0,0x04034b50);l.short(4,20);l.short(12,33);l.long(14,sum);l.long(18,data.length);l.long(22,data.length);l.short(26,name.length);l.bytes.set(name,30);files.push(l.bytes,data);
    const c=header(46+name.length);c.long(0,0x02014b50);c.short(4,20);c.short(6,20);c.short(14,33);c.long(16,sum);c.long(20,data.length);c.long(24,data.length);c.short(28,name.length);c.long(42,offset);c.bytes.set(name,46);directory.push(c.bytes);
    offset+=l.bytes.length+data.length;size+=c.bytes.length;
  }
  const end=header(22);end.long(0,0x06054b50);end.short(8,parts.length);end.short(10,parts.length);end.long(12,size);end.long(16,offset);
  return new Blob([...files,...directory,end.bytes],{type:MIME});
}
const rels=(...rows)=>`${XML}<Relationships xmlns="${REL}">${rows.map(([type,to,external],i)=>`<Relationship Id="rId${i+1}" Type="${R}/${type}" Target="${xmlEscape(to)}"${external?' TargetMode="External"':''}/>`).join('')}</Relationships>`;
const root=`xmlns:a="${A}" xmlns:p="${P}" xmlns:r="${R}"`;
const group='<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>';
const slideData=content=>`<p:cSld><p:spTree>${group}${content}</p:spTree></p:cSld>`;
const mapping='<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>';
const map='<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>';
const color='<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
const triplet=value=>value.repeat(3);
const fonts='<a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/>';
const palette={dk1:'111827',lt1:'FFFFFF',dk2:'1E293B',lt2:'F1F5F9',accent1:'23678B',accent2:'177762',accent3:'A45120',accent4:'475569',accent5:'705977',accent6:'427581',hlink:'23678B',folHlink:'705977'};
const theme=`${XML}<a:theme xmlns:a="${A}" name="Diagram Studio"><a:themeElements><a:clrScheme name="Diagram Studio">${Object.entries(palette).map(([k,v])=>`<a:${k}><a:srgbClr val="${v}"/></a:${k}>`).join('')}</a:clrScheme><a:fontScheme name="Arial"><a:majorFont>${fonts}</a:majorFont><a:minorFont>${fonts}</a:minorFont></a:fontScheme><a:fmtScheme name="Simple"><a:fillStyleLst>${triplet(color)}</a:fillStyleLst><a:lnStyleLst>${[9525,19050,28575].map(w=>`<a:ln w="${w}">${color}<a:prstDash val="solid"/></a:ln>`).join('')}</a:lnStyleLst><a:effectStyleLst>${triplet('<a:effectStyle><a:effectLst/></a:effectStyle>')}</a:effectStyleLst><a:bgFillStyleLst>${triplet(color)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
const types={
  '/ppt/presentation.xml':MIME+'.main+xml',
  '/ppt/slides/slide1.xml':'application/vnd.openxmlformats-officedocument.presentationml.slide+xml',
  '/ppt/slideMasters/slideMaster1.xml':'application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml',
  '/ppt/slideLayouts/slideLayout1.xml':'application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml',
  '/ppt/theme/theme1.xml':'application/vnd.openxmlformats-officedocument.theme+xml'
};
const contentTypes=notes=>`${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="${PNG}"/><Default Extension="svg" ContentType="${SVG}"/>${Object.entries(notes?{...types,...notesContentTypes}:types).map(([part,type])=>`<Override PartName="${part}" ContentType="${type}"/>`).join('')}</Types>`;

export function diagramPptx({text,width,height},fallback,{name='Diagram',speakerNotes=null}={}){
  if(!(fallback instanceof Uint8Array)||fallback.length<8||fallback[0]!==137||fallback[1]!==80||fallback[2]!==78||fallback[3]!==71)throw new Error('PowerPoint export needs a PNG preview.');
  const {x,y,cx,cy}=fitSlide(width,height),title=xmlEscape(name);
  // Office renders the SVG extension when supported, otherwise the normal PNG blip.
  const pic=`<p:pic><p:nvPicPr><p:cNvPr id="2" name="${title}" descr="Diagram exported from Diagram Studio"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"><a:extLst><a:ext uri="{96DAC541-7B7A-43D3-8B79-37D633B846F1}"><asvg:svgBlip xmlns:asvg="http://schemas.microsoft.com/office/drawing/2016/SVG/main" r:embed="rId3"/></a:ext></a:extLst></a:blip><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
  return packPresentation(pic,[['image','../media/diagram.png'],['image','../media/diagram.svg']],[['ppt/media/diagram.png',fallback],['ppt/media/diagram.svg',text]],speakerNotes);
}

export function packPresentation(shapes,mediaRels=[],mediaParts=[],speakerNotes=null){
  const notes=speakerNotes?.length?speakerNotesParts(speakerNotes,{XML,root,slideData,mapping,map,rels,escape:xmlEscape}):[];
  return zip([
    ['[Content_Types].xml',contentTypes(notes.length)],
    ['_rels/.rels',rels(['officeDocument','ppt/presentation.xml'])],
    ['ppt/presentation.xml',`${XML}<p:presentation ${root}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>${notes.length?'<p:notesMasterIdLst><p:notesMasterId r:id="rId3"/></p:notesMasterIdLst>':''}<p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="${SW}" cy="${SH}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`],
    ['ppt/_rels/presentation.xml.rels',rels(['slideMaster','slideMasters/slideMaster1.xml'],['slide','slides/slide1.xml'],...(notes.length?[['notesMaster','notesMasters/notesMaster1.xml']]:[]))],
    ['ppt/slideMasters/slideMaster1.xml',`${XML}<p:sldMaster ${root}>${slideData('')}${map}<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`],
    ['ppt/slideMasters/_rels/slideMaster1.xml.rels',rels(['slideLayout','../slideLayouts/slideLayout1.xml'],['theme','../theme/theme1.xml'])],
    ['ppt/slideLayouts/slideLayout1.xml',`${XML}<p:sldLayout ${root} type="blank" preserve="1">${slideData('')}${mapping}</p:sldLayout>`],
    ['ppt/slideLayouts/_rels/slideLayout1.xml.rels',rels(['slideMaster','../slideMasters/slideMaster1.xml'])],
    ['ppt/theme/theme1.xml',theme],
    ['ppt/slides/slide1.xml',`${XML}<p:sld ${root}>${slideData(shapes)}${mapping}</p:sld>`],
    ['ppt/slides/_rels/slide1.xml.rels',rels(['slideLayout','../slideLayouts/slideLayout1.xml'],...mediaRels,...(notes.length?[['notesSlide','../notesSlides/notesSlide1.xml']]:[]))],
    ...mediaParts,
    ...notes
  ]);
}
