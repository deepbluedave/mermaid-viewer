// Editable, uncompressed draw.io (mxGraph) export; runs entirely in the browser.
// See https://www.drawio.com/docs/reference/file-format/
import {depth, diagramFontSize, objectColors, zoneHeaderHeight} from './core.mjs';
import {diagramTheme} from './themes.mjs';
import {formattedText} from './rich-text.mjs';
import {validateNodeLink} from './node-links.mjs';
import {usableAuthoredPath} from './routing.mjs';
import {layoutEdgeLabels} from './labels.mjs?v=local-label-clearance-1';

const xml = value => Array.from(String(value ?? ''), ch => {
  const n = ch.codePointAt(0);
  if (n === 9 || n === 10 || n === 13) return '&#' + n + ';';
  if (n < 32 || (n >= 0xd800 && n <= 0xdfff) || n === 0xfffe || n === 0xffff) return '';
  return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[ch] ?? ch;
}).join('');
const html = value => String(value).replace(/[&<>]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;'})[ch]).replace(/\r\n|\r|\n/g, '<br>');
const attrs = values => Object.entries(values).filter(([,value]) => value !== undefined && value !== null).map(([key,value]) => ' '+key+'="'+xml(value)+'"').join('');
const style = values => Object.entries(values).map(([key,value]) => key+'='+value+';').join('');
const num = value => Number(value.toFixed(6));
const point = (p, as) => '<mxPoint'+attrs({x:num(p.x),y:num(p.y),as})+'/>';
const pos = (x,y) => ({x:num(x),y:num(y)});
const id = value => 'studio-'+value;
const label = n => formattedText(n).runs.map(run => {
  let rendered = html(run.text);
  if(run.italic) rendered = '<i>'+rendered+'</i>';
  if(run.bold) rendered = '<b>'+rendered+'</b>';
  return rendered;
}).join('');

const nativeShapes = Object.freeze({
  rectangle:{shape:'rectangle',rounded:1,absoluteArcSize:1,arcSize:3},
  rounded:{shape:'rectangle',rounded:1,absoluteArcSize:1,arcSize:14},
  diamond:{shape:'rhombus',perimeter:'rhombusPerimeter'},
  circle:{shape:'ellipse',perimeter:'ellipsePerimeter'},
  cylinder:{shape:'cylinder3',boundedLbl:1,size:20},
  stadium:{shape:'rectangle',rounded:1,arcSize:50},
  hexagon:{shape:'hexagon',perimeter:'hexagonPerimeter'},
  document:{shape:'document',boundedLbl:1},
  cloud:{shape:'cloud',perimeter:'cloudPerimeter'},
  person:{shape:'umlActor',verticalLabelPosition:'bottom',verticalAlign:'top'},
  icon:{shape:'rectangle',rounded:1,absoluteArcSize:1,arcSize:10}
});
const safeLink = node => {
  if(!node.link)return undefined;
  try { return validateNodeLink(node.link).href; } catch { return undefined; }
};

function wrap(item, cell, extra = {}) {
  const data = Object.fromEntries(Object.entries({
    studioId:item.id,studioLabel:item.label || undefined,
    description:item.description,notes:item.notes,
    studioAttributes:item.attributes == null ? undefined : JSON.stringify(item.attributes),
    ...extra
  }).filter(([,v])=>v!==undefined&&v!==''));
  return '<UserObject'+attrs({id:id(item.id),label:label(item),...data})+'>'+cell+'</UserObject>';
}

function lca(source,target,lookup) {
  const ancestors = new Set();
  for(let n=lookup.get(source.parentId);n;n=lookup.get(n.parentId)) {
    if(n.id!==target.id)ancestors.add(n.id);
  }
  for(let n=lookup.get(target.parentId);n;n=lookup.get(n.parentId)) {
    if(ancestors.has(n.id)&&n.id!==source.id)return n;
  }
  return null;
}

function constraint(point, side, shape, prefix) {
  if(point) return {[prefix+'X']:num((point.x-shape.x)/shape.width),[prefix+'Y']:num((point.y-shape.y)/shape.height),[prefix+'Perimeter']:0};
  const coords = {north:[.5,0],south:[.5,1],west:[0,.5],east:[1,.5]}[side];
  return coords ? {[prefix+'X']:coords[0],[prefix+'Y']:coords[1],[prefix+'Perimeter']:1} : {};
}

function centre(points) {
  const lengths=points.slice(1).map((p,i)=>Math.hypot(p.x-points[i].x,p.y-points[i].y));
  let remaining=lengths.reduce((a,b)=>a+b,0)/2;
  for(const [i,length] of lengths.entries()){
    if(length&&remaining<=length){
      const a=points[i],b=points[i+1],t=remaining/length;
      return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
    }
    remaining-=length;
  }
  return points[0];
}

/** Export the full document, including children currently folded in Studio.
 * routes (optional) comes from the routing engine on the uncollapsed model.
 * Custom glyphs become editable rectangles with the source icon key retained.
 */
export function exportDrawio(model,{title='Diagram',routes=new Map()}={}) {
  const zones=new Set(model.zones);
  const ordered=[...model.zones,...model.nodes].sort((a,b)=>depth(model,a)-depth(model,b));
  const lookup=new Map(ordered.map(n=>[n.id,n]));
  const exact=new Map();
  for(const edge of model.edges){
    const authored=usableAuthoredPath(edge,lookup);
    const route=authored??routes.get(edge.id);
    if(Array.isArray(route)&&route.length>=2)exact.set(edge.id,route);
  }
  const labelLayout=layoutEdgeLabels(model,exact);
  const theme=diagramTheme(model),fontSize=diagramFontSize(model);
  const cells=['<mxCell id="0"/>','<mxCell id="1" parent="0"/>'];
  // Move negative coordinates into the default viewport. Geometry stays exact
  // relative to other objects, and children always use parent-relative offsets.
  let minX=0,minY=0;
  for(const p of [...ordered,...[...exact.values()].flat(),...model.edges.flatMap(e=>e.waypoints||[])]){
    minX=Math.min(minX,p.x);minY=Math.min(minY,p.y);
  }
  const origin={x:minX<0?minX-24:0,y:minY<0?minY-24:0};

  for(const n of ordered){
    const zone=zones.has(n),colors=objectColors(model,n);
    const parent=lookup.get(n.parentId),base=parent??origin;
    const shape=zone?{shape:'swimlane',horizontal:1,startSize:zoneHeaderHeight(model,n),rounded:1,fillColor:colors.header,swimlaneFillColor:colors.background,
      dashed:n.borderStyle==='solid'?0:1,dashPattern:n.borderStyle==='dashed'?'5 4':'3 3',container:1,recursiveResize:0}:
      {...(nativeShapes[n.shape]??nativeShapes.rectangle),fillColor:colors.background,dashed:n.borderStyle==='dashed'?1:0,
        ...(n.container?{container:1,recursiveResize:0,verticalAlign:'top',spacingTop:6}:{})};
    const s=style({whiteSpace:'wrap',html:1,fontFamily:'Arial',fontSize,fontColor:colors.font,
      strokeColor:n.borderColor||(zone?theme.zoneBorder:theme.ink),strokeWidth:n.borderWidth||(zone?1:1.3),...shape});
    const geometry='<mxGeometry'+attrs({...pos(n.x-base.x,n.y-base.y),width:num(n.width),height:num(n.height),as:'geometry'})+'/>';
    const cell='<mxCell'+attrs({style:s,vertex:1,parent:parent?id(parent.id):1})+'>'+geometry+'</mxCell>';
    cells.push(wrap(n,cell,{link:zone?undefined:safeLink(n),
      studioShape:zone?'zone':n.shape,studioIcon:n.shape==='icon'?(n.icon||'studio:human'):undefined}));
  }

  for(const e of model.edges){
    const source=lookup.get(e.source),target=lookup.get(e.target);
    if(!source||!target)continue;
    const parent=lca(source,target,lookup),base=parent??origin;
    const route=exact.get(e.id);
    const bendPoints=route?.slice(1,-1)??e.waypoints??[];
    const bendXml=bendPoints.length?'<Array as="points">'+bendPoints.map(p=>point({x:p.x-base.x,y:p.y-base.y})).join('')+'</Array>':'';
    const placed=labelLayout.get(e.id);
    const mid=placed&&route?centre(route):null;
    const offset=mid?point({x:placed.anchor.x-mid.x,y:placed.anchor.y-mid.y},'offset'):'';
    const geometry='<mxGeometry relative="1" as="geometry">'+bendXml+offset+'</mxGeometry>';
    const s=style({html:1,fontFamily:'Arial',fontSize,rounded:0,
      ...(route||e.routing==='straight'?{noEdgeStyle:1}:{edgeStyle:'orthogonalEdgeStyle',orthogonalLoop:1,jettySize:'auto'}),
      endArrow:e.direction==='none'?'none':'block',endFill:1,startArrow:e.direction==='both'?'block':'none',startFill:1,
      strokeColor:e.color||theme.ink,strokeWidth:e.borderWidth||(e.style==='thick'?3:1.5),
      dashed:e.style==='dashed'?1:0,fontColor:e.fontColor||theme.zoneText,labelBackgroundColor:e.labelBackgroundColor||theme.node,
      ...constraint(route?.[0],e.sourceSide,source,'exit'),...constraint(route?.at(-1),e.targetSide,target,'entry')});
    const cell='<mxCell'+attrs({style:s,edge:1,parent:parent?id(parent.id):1,source:id(source.id),target:id(target.id)})+'>'+geometry+'</mxCell>';
    cells.push(wrap(e,cell));
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n<mxfile compressed="false"><diagram'+attrs({id:'studio-diagram',name:title||'Diagram'})+
    '><mxGraphModel grid="0" page="0" fold="0"><root>\n'+cells.join('\n')+'\n</root></mxGraphModel></diagram></mxfile>\n';
}
