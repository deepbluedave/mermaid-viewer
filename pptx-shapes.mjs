// Convert the rendered diagram to PowerPoint drawing objects, not a slide-sized image.
import {fitSlide, packDeck, xmlEscape as esc} from './pptx-export.mjs?v=tab-deck-1';
const tags='rect,circle,ellipse,line,polygon,polyline,path,text';
const rounded=n=>Math.round(n);
const solid=(rgb,alpha=1)=>rgb?`<a:solidFill><a:srgbClr val="${rgb}">${alpha<1?`<a:alpha val="${rounded(alpha*100000)}"/>`:''}</a:srgbClr></a:solidFill>`:'<a:noFill/>';
function rgba(s){
  const v=s?.match(/[\d.]+/g)?.map(Number);
  if(!v||v.length<3||v.slice(0,3).some(n=>!Number.isFinite(n)||n<0||n>255))return [null,0];
  return [v.slice(0,3).map(n=>rounded(n).toString(16).padStart(2,'0')).join('').toUpperCase(),v[3]??1];
}
const fmtRect=({x,y,w,h})=>`<a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/>`;
const bounds=pts=>{const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y),x=Math.min(...xs),y=Math.min(...ys);return {x,y,w:Math.max(1,Math.max(...xs)-x),h:Math.max(1,Math.max(...ys)-y)};};

// Preserve separate subpaths (e.g. a radio icon's multiple disconnected strokes).
const inputArity={M:2,L:2,H:1,V:1,C:6,S:4,Q:4,T:2,A:7,Z:0};
function splitPath(d){
  const tokens=d.match(/[a-df-zA-DF-Z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[+-]?\d+)?/gi)||[];
  const parts=[];let i=0,cmd='',x=0,y=0,sx=0,sy=0,part;
  while(i<tokens.length){
    if(/^[a-z]$/i.test(tokens[i]))cmd=tokens[i++];
    const upper=cmd.toUpperCase(),arity=inputArity[upper],relative=cmd!==upper;
    if(arity===undefined||i+arity>tokens.length)break;
    if(upper==='Z'){if(part)part.d+=' Z',part.closed=true;x=sx;y=sy;cmd='';continue;}
    const v=tokens.slice(i,i+arity).map(Number);i+=arity;if(v.some(n=>!Number.isFinite(n)))break;
    if(upper==='M'){
      x=(relative?x:0)+v[0];y=(relative?y:0)+v[1];sx=x;sy=y;
      part={d:`M ${x} ${y}`,closed:false};parts.push(part);cmd=relative?'l':'L';continue;
    }
    if(!part)break;
    if(upper==='H')x=(relative?x:0)+v[0];
    else if(upper==='V')y=(relative?y:0)+v[0];
    else{x=(relative?x:0)+v[arity-2];y=(relative?y:0)+v[arity-1];}
    part.d+=` ${cmd} ${v.join(' ')}`;
  }
  return parts;
}
function simplify(points,tolerance){
  if(points.length<=2)return points;
  const keep=new Set([0,points.length-1]),work=[[0,points.length-1]],t2=tolerance*tolerance;
  while(work.length){
    const [start,end]=work.pop(),a=points[start],b=points[end],dx=b.x-a.x,dy=b.y-a.y,n=dx*dx+dy*dy;
    let far=t2,best=-1;
    for(let i=start+1;i<end;i++){const p=points[i],t=n?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/n)):0,d=(p.x-a.x-t*dx)**2+(p.y-a.y-t*dy)**2;if(d>far)far=d,best=i;}
    if(best!==-1){keep.add(best);work.push([start,best],[best,end]);}
  }
  return [...keep].sort((a,b)=>a-b).map(i=>points[i]);
}
function runs(row){
  return row.children.length?[...row.children].map(t=>({value:t.textContent,bold:Number(t.getAttribute('font-weight'))>=600,italic:t.getAttribute('font-style')==='italic'})):[{value:row.textContent}];
}

const fontHundredths=(css,scale)=>Math.max(100,rounded(parseFloat(css.fontSize)*scale/127));

// Read styles in the same isolated document used by the exported shapes.
function withSvgFrame(svg,fn){
  // Isolate export styles from the editor. The iframe is never shown or navigated.
  const frame=document.createElement('iframe');frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;
  Object.assign(frame.style,{position:'fixed',left:'-10000px',top:'-10000px',visibility:'hidden',width:Math.ceil(svg.width)+'px',height:Math.ceil(svg.height)+'px',border:'0'});
  document.body.append(frame);
  try{
    const doc=frame.contentDocument,win=frame.contentWindow;
    const parsed=new DOMParser().parseFromString(svg.text,'image/svg+xml');
    const root=doc.importNode(parsed.documentElement,true);doc.body.style.margin='0';doc.body.append(root);
    if(root.localName!=='svg')throw new Error('The diagram export did not produce valid SVG.');
    return fn(root,win,fitSlide(svg.width,svg.height));
  }finally{frame.remove();}
}

export function measureEditableSlide(svg){
  return withSvgFrame(svg,(root,win,fit)=>{
    const scale=fit.cx/svg.width;
    const sizes=[...root.querySelectorAll('#diagram-scene text')].filter(el=>el.textContent.trim()).map(el=>win.getComputedStyle(el))
      .filter(css=>css.display!=='none'&&css.opacity!=='0').map(css=>fontHundredths(css,scale)/100);
    return {labelCount:sizes.length,minPt:sizes.length?Math.min(...sizes):null,maxPt:sizes.length?Math.max(...sizes):null,smallCount:sizes.filter(n=>n<18).length};
  });
}

export function editableDiagramPptx(svg,options){return packDeck([editableSlide(svg,options)]);}
export function editableSlide(svg,{speakerNotes=null}={}){
  return withSvgFrame(svg,(root,win,fit)=>{
    const scale=fit.cx/svg.width,inverse=root.getScreenCTM().inverse();
    const scene=root.querySelector('#diagram-scene');
    const convert=(el,x,y)=>{const p=new DOMPoint(x,y).matrixTransform(el.getScreenCTM()).matrixTransform(inverse);return {x:fit.x+rounded((p.x-root.viewBox.baseVal.x)*scale),y:fit.y+rounded((p.y-root.viewBox.baseVal.y)*scale)};};
    const box=(el,b)=>bounds([convert(el,b.x,b.y),convert(el,b.x+b.width,b.y+b.height)]);
    let next=2;
    const nv=(name,tag='Sp',tx=false)=>`<p:nv${tag}Pr><p:cNvPr id="${next++}" name="${esc(name)}"/><p:cNv${tag}Pr${tx?' txBox="1"':''}/><p:nvPr/></p:nv${tag}Pr>`;
    const prop=(r,geometry,fill,line)=>`<p:spPr><a:xfrm>${fmtRect(r)}</a:xfrm>${geometry}${fill}${line}</p:spPr>`;
    const preset=name=>`<a:prstGeom prst="${name}"><a:avLst/></a:prstGeom>`;
    const inEach=(el,subpaths=[])=>{
      const sample=(curve,closed)=>{
        const length=curve.getTotalLength();if(length<.001)return null;
        const count=Math.max(1,Math.min(1200,Math.ceil(length/1.8)));
        const pts=Array.from({length:count+1},(_,i)=>{const p=curve.getPointAtLength(i/count*length);return convert(curve,p.x,p.y);});
        return {points:simplify(pts,scale*.35),closed};
      };
      if(el.localName==='path'){
        const source=el.getAttribute('d')||'',sub=splitPath(source);
        if(sub.length===1){const path=sample(el,sub[0].closed);return path?[path]:[];}
        for(const {d,closed}of sub){el.setAttribute('d',d);const path=sample(el,closed);if(path)subpaths.push(path);}
        el.setAttribute('d',source);return subpaths;
      }
      const path=sample(el,el.localName==='polygon');return path?[path]:[];
    };
    function textShape(el,r,name){
      const css=win.getComputedStyle(el),[rgb]=rgba(css.fill),font=fontHundredths(css,scale);
      const paragraphs=[...el.children].filter(c=>c.localName==='tspan');if(!paragraphs.length)paragraphs.push(el);
      const align=el.getAttribute('text-anchor')==='middle'?'ctr':el.getAttribute('text-anchor')==='end'?'r':'l';
      const lines=paragraphs.map(row=>`<a:p><a:pPr algn="${align}"><a:lnSpc><a:spcPct val="110000"/></a:lnSpc></a:pPr>${runs(row).map(({value,bold,italic})=>`<a:r><a:rPr lang="en-GB" sz="${font}" b="${bold?1:0}" i="${italic?1:0}">${solid(rgb||'111827')}<a:latin typeface="Arial"/></a:rPr><a:t xml:space="preserve">${esc(value)}</a:t></a:r>`).join('')}<a:endParaRPr lang="en-GB" sz="${font}"/></a:p>`).join('');
      const pad=rounded(8*scale);
      if(align==='l'){
        // Left-aligned label text starts at the authored tspan anchor. Moving
        // the whole text box left for padding consumes the inline icon gap.
        const x=paragraphs[0].x?.baseVal;
        if(x?.numberOfItems){
          const left=convert(el,x.getItem(0).value,0).x;
          r.w=Math.max(1,r.x+r.w-left);r.x=left;
        }
        r.w+=2*pad;
      }else{r.x-=pad;r.w+=2*pad;}
      return `<p:sp>${nv(name,'Sp',true)}${prop(r,preset('rect'),solid(null),'<a:ln><a:noFill/></a:ln>')}<p:txBody><a:bodyPr wrap="none" lIns="0" rIns="0" tIns="0" bIns="0" anchor="ctr"/><a:lstStyle/>${lines}</p:txBody></p:sp>`;
    }
    function shape(el,name){
      const css=win.getComputedStyle(el);if(css.display==='none'||css.opacity==='0')return '';
      let r=box(el,el.getBBox()),geom;
      if(el.localName==='text')return el.textContent?textShape(el,r,name):'';
      const [fill,fa]=rgba(css.fill),[stroke,sa]=rgba(css.stroke);
      if(!fa&&!sa)return '';
      const fillColor=solid(fa?fill:null,fa*Number(css.fillOpacity||1)*Number(css.opacity||1));
      const strokeWidth=Math.max(1,rounded(parseFloat(css.strokeWidth||1)*scale));
      const arrows=(el.getAttribute('marker-start')?'<a:headEnd type="triangle"/>':'')+(el.getAttribute('marker-end')?'<a:tailEnd type="triangle"/>':'');
      const line=sa?`<a:ln w="${strokeWidth}" cap="rnd">${solid(stroke,sa*Number(css.strokeOpacity||1)*Number(css.opacity||1))}${css.strokeDasharray==='none'?'':'<a:prstDash val="dash"/>'}<a:round/>${arrows}</a:ln>`:'<a:ln><a:noFill/></a:ln>';
      if(el.localName==='rect'){
        const rx=el.rx?.baseVal?.value||0,adjust=rounded(Math.min(.5,rx/Math.max(1,Math.min(el.width.baseVal.value,el.height.baseVal.value)))*100000);
        geom=rx?`<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${adjust}"/></a:avLst></a:prstGeom>`:preset('rect');
      }else if(['circle','ellipse'].includes(el.localName))geom=preset('ellipse');
      else if(el.localName==='line'){
        const a=convert(el,el.x1.baseVal.value,el.y1.baseVal.value),b=convert(el,el.x2.baseVal.value,el.y2.baseVal.value);r=bounds([a,b]);
        geom=freeform([{points:[a,b]}],r);
      }else{
        const paths=inEach(el);if(!paths.length)return '';
        r=bounds(paths.flatMap(p=>p.points));geom=freeform(paths,r);
      }
      return `<p:sp>${nv(name)}${prop(r,geom,fillColor,line)}</p:sp>`;
    }
    function freeform(paths,r){
      const pt=p=>`<a:pt x="${p.x-r.x}" y="${p.y-r.y}"/>`;
      const d=paths.map(({points,closed})=>`<a:moveTo>${pt(points[0])}</a:moveTo>`+points.slice(1).map(p=>`<a:lnTo>${pt(p)}</a:lnTo>`).join('')+(closed?'<a:close/>':'')).join('');
      return `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="l" t="t" r="r" b="b"/><a:pathLst><a:path w="${r.w}" h="${r.h}">${d}</a:path></a:pathLst></a:custGeom>`;
    }
    const shapes=[];
    for(const layer of scene.children){
      if(layer.localName==='defs')continue;
      for(const el of layer.children){
        const id=el.getAttribute('data-object-id')||'';
        const label=el.querySelector('text')?.textContent||id,name=label?label.slice(0,180):'Diagram object';
        const parts=[...el.querySelectorAll(tags)].filter(e=>!e.closest('defs,clipPath'));
        const children=parts.map(p=>shape(p,p.localName==='text'?name+' text':name)).filter(Boolean);
        if(children.length===1){shapes.push(children[0]);continue;}if(!children.length)continue;
        const r=box(el,el.getBBox());
        shapes.push(`<p:grpSp>${nv(name,'GrpSp')}<p:grpSpPr><a:xfrm>${fmtRect(r)}<a:chOff x="${r.x}" y="${r.y}"/><a:chExt cx="${r.w}" cy="${r.h}"/></a:xfrm></p:grpSpPr>${children.join('')}</p:grpSp>`);
      }
    }
    return {shapes:shapes.join(''),speakerNotes};
  });
}
