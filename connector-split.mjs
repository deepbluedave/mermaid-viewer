import {containerContentBox,isContainer,items,nextId,object} from './core.mjs?v=imagined-1';
import {NODE_GAP} from './geometry.mjs?v=editor-five-1';
import {waypointInsertionIndex} from './waypoints.mjs?v=editor-five-1';

const E=.001;
const collides=(a,b,gap=0)=>a.x<b.x+b.width+gap-E&&a.x+a.width+gap>b.x+E&&a.y<b.y+b.height+gap-E&&a.y+a.height+gap>b.y+E;
const contains=(outer,inner)=>inner.x>=outer.x-E&&inner.y>=outer.y-E&&inner.x+inner.width<=outer.x+outer.width+E&&inner.y+inner.height<=outer.y+outer.height+E;
const contextual=['description','notes','showDescription','labelPosition'];

function indexRoute(route){
  let length=0,segments=[];
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],dx=b.x-a.x,dy=b.y-a.y,n=Math.hypot(dx,dy);
    if(n>E){segments.push({a,dx,dy,n,start:length});length+=n;}
  }
  return {segments,length};
}
function project(segments,p){
  let d=Infinity,s=0;
  for(const {a,dx,dy,n,start} of segments){
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(n*n)));
    const dist=(p.x-a.x-t*dx)**2+(p.y-a.y-t*dy)**2;
    if(dist<d){d=dist;s=start+t*n;}
  }
  return s;
}
function pointAt(segments,s){
  const {a,dx,dy,n,start}=segments.find(e=>s<=e.start+e.n+E)||segments.at(-1);
  const t=Math.max(0,Math.min(1,(s-start)/n));
  return {x:a.x+dx*t,y:a.y+dy*t};
}
function availableParent(node,objects){
  const frames=[];
  for(const {object:o,content} of objects){
    if(content){
      if(contains(content,node))frames.push(o);
      else if(collides(node,o))return undefined;
    }else if(collides(node,o,NODE_GAP))return undefined;
  }
  const frame=frames.sort((a,b)=>a.width*a.height-b.width*b.height)[0];
  return frame?.id??null;
}
export function planConnectorSplit(model,edgeId,route,node,{near,visibleIds}={}){
  const edge=model.edges.find(e=>e.id===edgeId);
  if(!edge||!Array.isArray(route)||route.length<2)throw new Error('Select a visible connector to insert a step.');
  if(edge.source===edge.target)throw new Error('Inserting a step into a self-loop is not supported.');
  const {segments,length}=indexRoute(route);
  if(length<E)throw new Error('This connector is too short to insert a step.');
  const wanted=near?project(segments,near):length/2;
  const candidateSet=new Set([wanted,length/2]);
  const step=Math.max(6,length/500);
  for(let t=step;t<length;t+=step)candidateSet.add(t);
  for(const {start,n} of segments)candidateSet.add(start+n/2);
  // A context click should not unexpectedly move the insertion point to the other end.
  const limit=near?Math.max(112,node.width/2+48,node.height/2+48):Infinity;
  const obstacles=items(model).filter(n=>!visibleIds||visibleIds.has(n.id)).map(object=>({object,content:isContainer(model,object)&&!object.collapsed?containerContentBox(model,object):null}));
  const offsets=[{x:0,y:0}];
  // Near a framed lane the line may be deliberately tight. Preview a small
  // reroute into nearby empty space rather than pushing the architecture apart.
  for(let r=16;r<=112;r+=16)for(const [x,y] of [[0,-1],[0,1],[1,0],[-1,0],[-1,-1],[1,-1],[-1,1],[1,1]])if(Math.hypot(x*r,y*r)<=116)offsets.push({x:x*r,y:y*r});
  const steps=[...candidateSet].filter(s=>Math.abs(s-wanted)<=limit);
  const candidates=steps.flatMap(s=>offsets.map(offset=>({s,offset,cost:Math.abs(s-wanted)+1.65*Math.hypot(offset.x,offset.y)}))).sort((a,b)=>a.cost-b.cost);
  const snap=v=>model.settings.grid?Math.round(v/20)*20:Math.round(v*1000)/1000;
  for(const {s,offset} of candidates){
    const p=pointAt(segments,s);
    const rect={...node,x:snap(p.x+offset.x-node.width/2),y:snap(p.y+offset.y-node.height/2)};
    const parentId=availableParent(rect,obstacles);
    if(parentId===undefined||parentId===edge.source||parentId===edge.target)continue;
    // A mandatory waypoint under the new box cannot be preserved. Find a nearby
    // point that leaves each existing manual route constraint usable.
    if((edge.waypoints||[]).some(w=>collides(rect,{x:w.x,y:w.y,width:0,height:0},8)))continue;
    return {node:{...rect,parentId},point:p,offset:Boolean(offset.x||offset.y),fraction:s/length,waypointIndex:waypointInsertionIndex(route,edge.waypoints,p)};
  }
  throw new Error(near?'No room for this step near that point. Try a clear stretch of the connector or a shorter label.':'No room along this connector. Move the endpoints apart or try a shorter label.');
}
export function applyConnectorSplit(model,edgeId,plan,labelSide){
  if(!['before','after'].includes(labelSide))throw new Error('Choose which segment keeps the connector context.');
  const i=model.edges.findIndex(e=>e.id===edgeId),edge=model.edges[i];
  if(!edge||object(model,plan.node.id))throw new Error('The diagram changed. Open Insert step again.');
  const newId=nextId(model,'Edge'),a={...edge,target:plan.node.id,targetSide:null},b={...edge,id:newId,source:plan.node.id,sourceSide:null};
  delete a.authoredPath;delete b.authoredPath;
  const keep=labelSide==='before'?a:b,clear=keep===a?b:a;
  clear.label='';for(const field of contextual)delete clear[field];
  if(Array.isArray(edge.waypoints)){
    a.waypoints=edge.waypoints.slice(0,plan.waypointIndex);
    b.waypoints=edge.waypoints.slice(plan.waypointIndex);
    for(const half of [a,b])if(!half.waypoints.length)delete half.waypoints;
  }
  if(edge.labelPosition){
    // Retain manual offsets. Remap a position on the retained half; use its
    // middle if the label was deliberately moved to the opposite half.
    const f=edge.labelPosition.fraction,s=plan.fraction,same=keep===a?f<=s:f>=s;
    keep.labelPosition={...edge.labelPosition,fraction:same?(keep===a?f/Math.max(E,s):(f-s)/Math.max(E,1-s)):.5};
  }
  const target=object(model,edge.target);
  for(const side of Object.keys(target.attachmentOrder||{})){
    target.attachmentOrder[side]=target.attachmentOrder[side].map(key=>key===edge.id+':target'?newId+':target':key);
  }
  model.nodes.push(plan.node);model.edges.splice(i,1,a,b);
  return {nodeId:plan.node.id,sourceEdgeId:a.id,targetEdgeId:b.id};
}
