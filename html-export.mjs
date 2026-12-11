import {mountNodeContext,nodeContext,nodeContextBadge,nodeContextStyle} from './node-context.mjs?v=html-badges-1';
import {validateNodeLink} from "./node-links.mjs";
import {validateModel,identityText,containerTitleBox} from "./core.mjs";
import {presentationModel} from "./presentation.mjs";
const htmlEscape=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

// Keep artwork inside an image document, not inline in the HTML DOM.
// SVG image mode disables scripts, links and external resources. Encode
// bytes (not JS characters) to preserve labels in any language.
function imageData(svg){
  const bytes=new TextEncoder().encode(svg);
  let binary='';
  for(let i=0;i<bytes.length;i+=0x4000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x4000));
  return 'data:image/svg+xml;base64,'+btoa(binary);
}

export function diagramHtml({text,width,height},diagramTitle='Diagram'){
  if(typeof text!=='string'||!text.trim()||![width,height].every(n=>Number.isFinite(n)&&n>0)){
    throw new Error('Could not measure the diagram for HTML export.');
  }
  const title=htmlEscape(String(diagramTitle).trim()||'Diagram');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${title}</title>
<style>
:root{color-scheme:light;background:#f3f6fa;color:#1a2c43;font-family:system-ui,sans-serif}
body{margin:0}
main{max-width:100rem;margin:0 auto;padding:clamp(.75rem,2vw,2rem)}
h1{font-size:clamp(1.25rem,2.6vw,2rem);margin:0 0 .75rem;overflow-wrap:anywhere;line-height:1.2}
figure{margin:0;border:1px solid #cbd6e3;background:#fff;border-radius:.5rem;padding:.5rem}
img{display:block;max-width:100%;width:auto;height:auto;margin:auto}
@media screen and (min-width:700px){img{max-height:max(300px,calc(100vh - 8rem))}}
@media print{:root{background:white}main,figure{padding:0;border:0}figure{break-inside:avoid}img{max-height:85vh}}
</style>
</head>
<body>
<main>
<h1>${title}</h1>
<figure><img src="${imageData(text)}" width="${Math.ceil(width)}" height="${Math.ceil(height)}" alt="Diagram: ${title}"></figure>
</main>
</body>
</html>
`;
}

function externalLink(url,label,extra=''){
  return `<a href="${htmlEscape(validateNodeLink(url).href)}" target="_blank" rel="noopener noreferrer"${extra}>${htmlEscape(label)}</a>`;
}
const nameOf=obj=>identityText(obj).replace(/\s+/g,' ').trim()||obj.id;

function referenceSection(title,objects,byId,visible,kind){
  if(!objects.length)return '';
  return `<section class="index"><h3>${title} <span>${objects.length}</span></h3>${objects.map(obj=>{
    const source=kind==='edge'?byId.get(obj.source):null,target=kind==='edge'?byId.get(obj.target):null;
    const flow=source&&target?`${nameOf(source)} ${obj.direction==='both'?'↔':obj.direction==='none'?'—':'→'} ${nameOf(target)}`:'';
    const name=kind==='edge'&&!obj.label?flow:nameOf(obj);
    const attrs=obj.attributes?.length?`<dl>${obj.attributes.map(a=>`<dt>${htmlEscape(a.name)}</dt><dd>${htmlEscape(a.value)}</dd>`).join('')}</dl>`:'';
    const notes=obj.notes?`<details><summary>Notes</summary><p class="prose">${htmlEscape(obj.notes)}</p></details>`:'';
    const parent=byId.get(obj.parentId);
    const context=[flow&&obj.label?flow:'',parent?`In ${nameOf(parent)}`:'',visible.has(obj.id)?'':'Not shown on the canvas'].filter(Boolean).join(' · ');
    return `<article id="item-${htmlEscape(obj.id)}"><h4>${htmlEscape(name)}</h4>${context?`<p class="muted">${htmlEscape(context)}</p>`:''}${obj.description?`<p class="prose">${htmlEscape(obj.description)}</p>`:''}${attrs}${notes}${obj.link?`<p class="source">${externalLink(obj.link,'Open source (new tab)')}</p>`:''}</article>`;
  }).join('')}</section>`;
}

function reviewArtwork(svg,shown){
  const box=svg.viewBox;
  if(!box||![box.x,box.y,box.width,box.height].every(Number.isFinite)||box.width<=0||box.height<=0)throw new Error('Could not position HTML diagram links.');
  const bounded=n=>Math.max(0,Math.min(100,n));
  const percent=(value,origin,size)=>bounded((value-origin)/size*100);
  const overlays=shown.nodes.filter(n=>n.link).map(n=>{
    const b=n.container?containerTitleBox(shown,n):n;
    const l=percent(b.x,box.x,box.width),r=percent(b.x+b.width,box.x,box.width);
    const t=percent(b.y,box.y,box.height),bottom=percent(b.y+b.height,box.y,box.height);
    if(r<=l||bottom<=t)return '';
    const label=`Open source for ${nameOf(n)} (new tab)`;
    return externalLink(n.link,'',` class="hotspot" aria-label="${htmlEscape(label)}" title="${htmlEscape(label)}" style="left:${l}%;top:${t}%;width:${r-l}%;height:${bottom-t}%"`);
  }).join('');
  const context=shown.nodes.flatMap(n=>{
    const data=nodeContext(n);if(!data)return [];
    const {x,y}=nodeContextBadge(n);
    if(x<box.x||x>box.x+box.width||y<box.y||y>box.y+box.height)return [];
    const left=percent(x,box.x,box.width),top=percent(y,box.y,box.height);
    return [{
      badge:`<button type="button" class="context-button" data-node-context="${htmlEscape(n.id)}" aria-label="${htmlEscape('Context for '+data.title)}" aria-expanded="false" aria-controls="context-card" style="left:${left}%;top:${top}%"><span aria-hidden="true">i</span></button>`,
      data:`<template id="context-${htmlEscape(n.id)}"><span data-title>${htmlEscape(data.title)}</span><span data-description>${htmlEscape(data.description)}</span><span data-notes>${htmlEscape(data.notes)}</span><span data-link>${htmlEscape(data.link)}</span></template>`
    }];
  });
  return {overlays,context,box};
}

function startReviewContext(mount){
  const root=document.querySelector('.review-map');
  mount(root,document.body,id=>{
    const content=document.getElementById('context-'+id)?.content;
    if(!content)return null;
    const read=key=>content.querySelector('[data-'+key+']')?.textContent||'';
    return {title:read('title'),description:read('description'),notes:read('notes'),link:read('link')};
  },'context-card');
}

export const reviewContextScript=`(${startReviewContext.toString()})(${mountNodeContext.toString()});`;
// Only the fixed, offline card controller is allowed to run; no exported
// diagram content is interpolated into this script. Sync via the hash test.
const reviewContextHash='dbATKBL7iCSKptJ/H0z1fxgC3+X8slLsPAXCuLmYAy0=';

// All rich content is inert plain text or escaped, restricted HTTP(S) anchors.
// The exact native project data is text, not executable JavaScript or a remote fetch.
export function diagramHtmlWithContext(svg,title,input){
  const project=validateModel(input),shown=presentationModel(project);
  const all=[...project.nodes,...project.zones,...project.edges];
  const byId=new Map(all.map(obj=>[obj.id,obj]));
  const visible=new Set([...shown.nodes,...shown.zones,...shown.edges].map(obj=>obj.id));
  const {overlays,context,box}=reviewArtwork(svg,shown);
  const reference=referenceSection('Nodes',project.nodes,byId,visible,'node')+
    referenceSection('Groups and zones',project.zones,byId,visible,'zone')+
    referenceSection('Connections',project.edges,byId,visible,'edge');
  const projectText=htmlEscape(JSON.stringify(project,null,2));
  let base=diagramHtml(svg,title);
  if(context.length)base=base.replace("default-src 'none';",`default-src 'none'; script-src 'sha256-${reviewContextHash}';`);
  return base.replace('</style>',`
.review-map{position:relative;width:min(100%,var(--art-width));aspect-ratio:var(--art-ratio);margin:auto}
.review-map img{position:absolute;inset:0;width:100%;height:100%;max-height:none}
.hotspot{position:absolute;border-radius:.2rem;cursor:pointer}
.hotspot::after{content:"";position:absolute;top:min(3px,10%);right:min(3px,10%);width:min(13px,90%);height:min(13px,90%);background:#e9f2fd url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M5 2h5v5m0-5L4 8m1-5H2v7h7V7' fill='none' stroke='%23163d64' stroke-width='1.25' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/9px 9px no-repeat;border:1px solid #7799ba;border-radius:3px;box-sizing:border-box;pointer-events:none}
.hotspot:hover::after,.hotspot:focus-visible::after{background-color:#cfe6fd;border-color:#1559a5}
.hotspot:hover,.hotspot:focus-visible{outline:2px solid #1559a5;outline-offset:2px;background:#347ddb20}
.intro{margin:0 0 1rem;color:#415671;line-height:1.5}
nav{display:flex;gap:1rem;flex-wrap:wrap;margin-bottom:1rem}
a{color:#124e89;text-underline-offset:.16em}
a:focus-visible,summary:focus-visible{outline:2px solid #1559a5;outline-offset:3px}
.review-details{max-width:76rem;margin:1.75rem auto;overflow-wrap:anywhere}
.index{margin:1.1rem 0 1.5rem}
.index h3{border-bottom:1px solid #cbd6e3;padding-bottom:.4rem}
.index h3 span{font-size:.85em;color:#415671}
article{border-left:3px solid #cbd6e3;padding:.05rem .8rem;margin:0 0 .8rem;background:#fff;border-radius:.2rem}
h4{font-size:1rem;margin:.65rem 0 .35rem}
article p{margin:.4rem 0 .65rem}
.prose,dd{white-space:pre-wrap;line-height:1.5}
.muted{color:#415671;font-size:.86rem}
dl{display:grid;grid-template-columns:minmax(6rem,max-content) minmax(0,1fr);gap:.25rem .75rem;font-size:.9rem}
dd{margin:0}dt{font-weight:600;max-width:14rem}
summary{cursor:pointer;font-weight:600;margin:.55rem 0}
#project-json{padding:1rem;background:#fff;border:1px solid #cbd6e3;white-space:pre-wrap;overflow-wrap:anywhere;font-size:.85rem}
@media screen and (min-width:700px){.review-map{max-width:calc(max(300px, 100vh - 14rem) * var(--art-ratio))}}
@media print{.hotspot,nav{display:none}article{break-inside:avoid}}
</style>`)
    .replace('</head>',()=>context.length?`<style>${nodeContextStyle}</style>\n</head>`:'</head>')
    .replace(/<figure>(.*?)<\/figure>/s,(_,img)=>`
<p class="intro">Read-only diagram. ${overlays?'A small arrow at the top-right marks a source link. ':''}${context.length?'Hover or focus a circled i to preview context; select it to keep the card open. ':''}This file includes the full project, including notes and items hidden on the canvas. Share it only with people who should see that context.</p>
<nav aria-label="On this page"><a href="#diagram-details">Diagram details</a><a href="#project-json">Full project JSON</a></nav>
<figure><div class="review-map" style="--art-width:${box.width}px;--art-ratio:${box.width/box.height}">${img}${overlays}${context.map(x=>x.badge).join('')}</div></figure>
<div class="review-details">
<details id="diagram-details" open><summary>Diagram details</summary>${reference}</details>
<details id="full-project"><summary>Full project JSON</summary><p>Complete Diagram Studio project, including all objects, connections, positions, settings and metadata. Copy the JSON below to pass it to an agent or save it as a <code>.mermaid-project.json</code> file.</p><pre id="project-json">${projectText}</pre></details>
</div>
${context.map(x=>x.data).join('')}${context.length?`<script>${reviewContextScript}</script>`:''}`);
}
