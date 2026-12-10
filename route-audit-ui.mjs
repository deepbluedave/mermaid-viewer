const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
const svgNS='http://www.w3.org/2000/svg';
export function createRouteAuditPanel({host,world,read,focusSegment,fallbackFocus}){
  const summary=host.querySelector('.route-audit-summary'),list=host.querySelector('.route-audit-list'),closeButton=host.querySelector('button');
  let report=null,identity=null,selected=null,invoker=null,key=null;
  function showMarker(){
    world.querySelector('.route-audit-marker')?.remove();
    const match=report?.findings.find(f=>f.id===selected);
    if(host.hidden||!match)return;
    const g=document.createElementNS(svgNS,'g');g.classList.add('route-audit-marker','editor-only');g.setAttribute('aria-hidden','true');
    for(const cls of ['route-audit-halo','route-audit-stripe']){
      const p=document.createElementNS(svgNS,'path'),[a,b]=match.segment;p.setAttribute('d',`M${a.x},${a.y} L${b.x},${b.y}`);p.setAttribute('class',cls);g.append(p);
    }
    world.append(g);
  }
  function render(){
    if(host.hidden)return;
    const s=read();
    if(s.gesture){world.querySelector('.route-audit-marker')?.remove();return;}
    if(s.documentId!==identity){identity=s.documentId;selected=null;key=null;}
    if(key!==s.report){
      key=s.report;report=s.report;
      const focused=list.contains(document.activeElement),beforeFocus=document.activeElement?.dataset?.findingId;
      if(!report.findings.some(f=>f.id===selected))selected=null;
      const names=new Map([...s.model.nodes,...s.model.zones,...s.model.edges].map(x=>[x.id,(x.label||x.id).replace(/\s+/g,' ').trim()]));
      const label=id=>names.get(id)||id;
      list.replaceChildren();
      for(const f of report.findings){
        const row=el('li'),b=el('button');b.type='button';b.dataset.findingId=f.id;b.dataset.kind=f.kind;
        b.setAttribute('aria-pressed',String(f.id===selected));
        b.append(el('strong',f.kind==='near-border'?'Runs beside a zone border':'Crosses an unrelated zone'),el('span',`${label(f.sourceId)} → ${label(f.targetId)} · ${label(f.zoneId)}`));
        b.title=b.textContent;b.addEventListener('click',()=>{
          selected=f.id;for(const other of list.querySelectorAll('button'))other.setAttribute('aria-pressed',String(other===b));
          showMarker();focusSegment(f.segment);
        });
        row.append(b);list.append(row);
        if(focused&&f.id===beforeFocus)b.focus({preventScroll:true});
      }
      if(focused&&!list.contains(document.activeElement))closeButton.focus({preventScroll:true});
      summary.textContent=report.total?`${report.total} possible ${report.total===1?'issue':'issues'}. Choose one to highlight the exact segment.${report.total>report.findings.length?' Showing '+report.findings.length+'.':''}`:'No long border-hugging lines or unrelated-zone crossings found in the visible routes.';
    }
    showMarker();
  }
  function close(restore=true){if(host.hidden)return;host.hidden=true;selected=null;showMarker();if(restore)(invoker?.getClientRects().length?invoker:fallbackFocus())?.focus({preventScroll:true});}
  function open(button){invoker=button;host.hidden=false;key=null;render();closeButton.focus({preventScroll:true});}
  closeButton.addEventListener('click',()=>close());
  host.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}});
  return {open,close,render};
}
