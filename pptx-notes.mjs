import {identityText} from './core.mjs?v=authored-fold-1-node-links-1';
import {presentationModel} from './presentation.mjs?v=authored-fold-1';
import {validateNodeLink} from './node-links.mjs';

// Match createScene's visibility and explicit export scope. Metadata on folded
// descendants and unrelated objects must not leak into a shared PowerPoint.
export function collectSpeakerNotes(model,ids=null){
  return presentationModel(model).nodes.filter(n=>!ids||ids.has(n.id))
    .sort((a,b)=>a.y-b.y||a.x-b.x||a.id.localeCompare(b.id)).map(n=>{
      let link;
      try{if(n.link)link=validateNodeLink(n.link).href;}catch{}
      return {
        label:identityText(n).replace(/\s+/g,' ').trim()||n.id,
        description:n.description,notes:n.notes,attributes:n.attributes||[],link
      };
    });
}

const MIME='application/vnd.openxmlformats-officedocument.presentationml.';
export const notesMasterContentType=MIME+'notesMaster+xml';
export const notesSlideContentType=MIME+'notesSlide+xml';
export function speakerNotesParts(entries,{XML,root,slideData,mapping,map,rels,escape},slideNo=1,{includeMaster=true}={}){
  const links=new Map();
  const run=(value,{bold=false,link}={})=>`<a:r><a:rPr lang="en-GB" sz="${bold?1400:1200}"${bold?' b="1"':''}>${link?`<a:hlinkClick r:id="${link}"/>`:''}</a:rPr><a:t xml:space="preserve">${escape(value)}</a:t></a:r>`;
  const line=(runs,{bullet=false,indent=false}={})=>{
    const p=bullet?'<a:pPr marL="228600" indent="-171450"><a:buChar char="•"/></a:pPr>':indent?'<a:pPr marL="228600"><a:buNone/></a:pPr>':'<a:pPr><a:buNone/></a:pPr>';
    return `<a:p>${p}${runs}</a:p>`;
  };
  const field=(name,raw)=>typeof raw!=='string'||!raw.trim()?'':raw.split(/\r\n?|\n/).map((row,i)=>
    line((i?'':run(name+': ',{bold:true}))+run(row),{indent:true})).join('');
  let body=line(run('Diagram reference · '+entries.length+' '+(entries.length===1?'node':'nodes'),{bold:true}));
  for(const e of entries){
    body+=line(run(e.label,{bold:true}),{bullet:true});
    body+=field('Description',e.description)+field('Notes',e.notes);
    for(const a of e.attributes)body+=field(a.name,a.value);
    if(e.link){
      if(!links.has(e.link))links.set(e.link,'rId'+(links.size+3));
      body+=line(run('Source: ',{bold:true})+run(e.link,{link:links.get(e.link)}),{indent:true});
    }
  }
  const placeholder=(id,name,type,idx,box,paragraphs)=>`<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="${type}" idx="${idx}"/></p:nvPr></p:nvSpPr><p:spPr>${box?`<a:xfrm><a:off x="${box[0]}" y="${box[1]}"/><a:ext cx="${box[2]}" cy="${box[3]}"/></a:xfrm>`:''}</p:spPr>${paragraphs===undefined?'':`<p:txBody><a:bodyPr/><a:lstStyle/>${paragraphs}</p:txBody>`}</p:sp>`;
  const ph=(img,notes,paragraphs)=>placeholder(2,'Slide Image Placeholder','sldImg',2,img)+placeholder(3,'Speaker Notes','body',3,notes,paragraphs);
  return [
    ...(includeMaster?[['ppt/notesMasters/notesMaster1.xml',`${XML}<p:notesMaster ${root}>${slideData(ph([381000,450000,6096000,3429000],[381000,4114800,6096000,4572000],'<a:p/>'))}${map}</p:notesMaster>`],
    ['ppt/notesMasters/_rels/notesMaster1.xml.rels',rels(['theme','../theme/theme1.xml'])]]:[]),
    [`ppt/notesSlides/notesSlide${slideNo}.xml`,`${XML}<p:notes ${root}>${slideData(ph(null,null,body))}${mapping}</p:notes>`],
    [`ppt/notesSlides/_rels/notesSlide${slideNo}.xml.rels`,rels(['notesMaster','../notesMasters/notesMaster1.xml'],['slide',`../slides/slide${slideNo}.xml`],...[...links.keys()].map(url=>['hyperlink',url,true]))]
  ];
}
