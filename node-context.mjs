import {identityText} from './core.mjs';
import {validateNodeLink} from './node-links.mjs';
import {formattedText} from './rich-text.mjs';

export function nodeContext(node){
  if(!node)return null;
  const raw=node.description?.trim()||'';
  const description=!node.showDescription&&raw
    ?formattedText({label:raw,textFormat:node.textFormat}).text.trim():'';
  const notes=node.notes?.trim()||'';
  if(!description&&!notes)return null;
  const title=identityText(node).replace(/\s+/g,' ').trim()||node.id;
  let link='';if(node.link)try{link=validateNodeLink(node.link).href;}catch{}
  return {title,description,notes,link};
}

export function nodeContextBadge(node){
  const inset=Math.min(13,node.width/2,node.height/2);
  return {x:node.x+inset,y:node.y+inset};
}

export const nodeContextStyle=`
[data-node-context]{cursor:help;pointer-events:auto}
.node-context-badge circle{fill:#fff;fill-opacity:.92;stroke:#526981;stroke-width:1.15}
.node-context-badge path{stroke:#334f6c;stroke-width:1.45;stroke-linecap:round;pointer-events:none}
.node-context-badge:hover circle,.node-context-badge:focus-visible circle,.node-context-badge[aria-expanded=true] circle{fill:#e5f1ff;stroke:#1559a5;stroke-width:2}
.context-button{position:absolute;z-index:2;transform:translate(-50%,-50%);width:18px;height:18px;padding:0;display:grid;place-items:center;border:0;background:transparent}
.context-button span{display:grid;place-items:center;width:11px;height:11px;box-sizing:border-box;border-radius:50%;background:#173c62;color:#fff;font:700 8px/1 system-ui;box-shadow:0 0 0 1px #fffe;pointer-events:none}
.context-button:hover span,.context-button:focus-visible span,.context-button[aria-expanded=true] span{background:#215888;outline:1px solid #1559a5;outline-offset:1px}
.context-card{position:fixed;z-index:10000;box-sizing:border-box;width:min(27rem,calc(100vw - 20px));max-height:min(25rem,calc(100vh - 20px));overflow:auto;overscroll-behavior:contain;padding:.8rem 1rem;color:#1a2c43;background:#fff;border:1px solid #a6b8cc;border-radius:.6rem;box-shadow:0 .45rem 1.65rem #162e4933;font: .875rem/1.5 system-ui,sans-serif;overflow-wrap:anywhere;text-align:left}
.context-card[hidden],.context-card button[hidden],.context-card a[hidden],.context-part[hidden]{display:none}
.context-card-head{display:flex;align-items:start;justify-content:space-between;gap:.5rem}
.context-card-head strong{font-size:.98rem}
.context-card button{border:0;border-radius:.25rem;background:#edf3fa;color:#213e60;cursor:pointer;font:inherit;padding:0 .4rem}
.context-card a{color:#124e89;text-decoration:underline;text-underline-offset:.15em}
.context-card :focus-visible{outline:2px solid #1559a5;outline-offset:2px}
.context-part{margin:.5rem 0}
.context-part b{display:block;font-size:.72rem;text-transform:uppercase;letter-spacing:.04em;color:#4c6077}
.context-part p{margin:.12rem 0;white-space:pre-wrap}
@media print{[data-node-context],.context-card{display:none!important}}
`;

// Also embedded verbatim in rich HTML exports. Keep this controller self-contained;
// node text always travels through textContent and never into executable markup.
export function mountNodeContext(root,host,lookup,id,anchor=root){
  const doc=root.ownerDocument,win=doc.defaultView,selector='[data-node-context]';
  const make=(tag,cls,parent)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(parent)parent.append(e);return e;};
  const card=make('section','context-card',host);
  card.id=id;card.hidden=true;card.tabIndex=-1;
  const head=make('div','context-card-head',card),title=make('strong','',head);
  title.id=id+'-title';card.setAttribute('aria-labelledby',title.id);
  const closeButton=make('button','',head);
  closeButton.type='button';closeButton.textContent='×';closeButton.setAttribute('aria-label','Close node context');
  const part=name=>{const group=make('div','context-part',card);make('b','',group).textContent=name;return {group,text:make('p','',group)};};
  const description=part('Description'),notes=part('Notes'),source=make('a','',card);
  source.textContent='Open source (new tab)';source.target='_blank';source.rel='noopener noreferrer';
  let active=null,pinned=false,timer=0,blocked=null;
  const badge=e=>{const hit=e?.closest?.(selector);return hit&&root.contains(hit)?hit:null;};
  const stopTimer=()=>{win.clearTimeout(timer);timer=0;};
  function dismiss(restore=false,suppress=false){
    stopTimer();const previous=active;
    if(previous)previous.setAttribute('aria-expanded','false');
    active=null;pinned=false;card.hidden=true;
    if(suppress)blocked=previous;
    if(restore&&previous?.isConnected)previous.focus({preventScroll:true});
  }
  function place(){
    if(!active)return;
    if(!active.isConnected||!root.contains(active)){dismiss();return;}
    const r=active.getBoundingClientRect(),a=anchor.getBoundingClientRect(),w=win.innerWidth,h=win.innerHeight;
    if(r.bottom<Math.max(0,a.top)||r.top>Math.min(h,a.bottom)||r.right<Math.max(0,a.left)||r.left>Math.min(w,a.right)){dismiss();return;}
    const gap=6,margin=10,cw=card.offsetWidth,ch=card.offsetHeight;
    const y=r.bottom+gap+ch<=h-margin?r.bottom+gap:r.top-gap-ch;
    card.style.left=Math.max(margin,Math.min(r.left,w-cw-margin))+'px';
    card.style.top=Math.max(margin,Math.min(y,h-ch-margin))+'px';
  }
  function show(el,pin=false){
    stopTimer();
    if(pinned&&!pin)return;
    if(!pin&&blocked===el)return;
    if(active===el&&pinned&&pin){dismiss(true,true);return;}
    const data=lookup(el.dataset.nodeContext);if(!data)return;
    if(active&&active!==el)active.setAttribute('aria-expanded','false');
    active=el;pinned=pin;blocked=null;
    for(const [part,value] of [[description,data.description],[notes,data.notes]]){part.group.hidden=!value;part.text.textContent=value||'';}
    title.textContent=data.title;
    source.hidden=!data.link;if(data.link)source.href=data.link;else source.removeAttribute('href');
    closeButton.hidden=!pin;card.setAttribute('role',pin?'dialog':'region');
    el.setAttribute('aria-expanded','true');
    card.hidden=false;place();
    if(pin&&!card.hidden)card.focus({preventScroll:true});
  }
  function leave(el,related){
    if(!el||el===badge(related)||(related?.nodeType&&card.contains(related)))return;
    if(blocked===el)blocked=null;
    if(active===el&&!pinned){stopTimer();timer=win.setTimeout(()=>dismiss(),240);}
  }
  root.addEventListener('pointerover',e=>{const el=badge(e.target);if(el&&e.pointerType==='mouse'&&badge(e.relatedTarget)!==el)show(el);});
  root.addEventListener('pointerout',e=>{if(e.pointerType==='mouse')leave(badge(e.target),e.relatedTarget);});
  root.addEventListener('focusin',e=>{const el=badge(e.target);if(el)show(el);});
  root.addEventListener('focusout',e=>leave(badge(e.target),e.relatedTarget));
  root.addEventListener('click',e=>{const el=badge(e.target);if(el){e.preventDefault();e.stopPropagation();show(el,true);}});
  root.addEventListener('keydown',e=>{
    const el=badge(e.target);
    if(el&&el.tagName.toLowerCase()!=='button'&&['Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();show(el,true);}
  });
  card.addEventListener('pointerenter',stopTimer);
  card.addEventListener('pointerleave',e=>{if(!pinned&&badge(e.relatedTarget)!==active)dismiss();});
  closeButton.addEventListener('click',()=>dismiss(true,true));
  doc.addEventListener('pointerdown',e=>{if(active&&!card.contains(e.target)&&!badge(e.target))dismiss();},true);
  doc.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&active){e.preventDefault();e.stopPropagation();dismiss(card.contains(doc.activeElement),true);}
  },true);
  win.addEventListener('resize',place);
  doc.addEventListener('scroll',e=>{if(!card.contains(e.target))place();},true);
  return {dismiss,place};
}

export function installNodeContextStyle(doc){
  if(doc.getElementById('node-context-style'))return;
  const style=doc.createElement('style');style.id='node-context-style';style.textContent=nodeContextStyle;doc.head.append(style);
}
