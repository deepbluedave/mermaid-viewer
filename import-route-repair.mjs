// A deliberately narrow import recovery: preserve the chosen port and the
// next outward corridor; move only the first turn a few units off the wall.
import {sidePoint,usableAuthoredPath} from './routing.mjs?v=authored-fold-1';
import {MAX_AUTHORED_POINTS} from './authored-path.mjs';

const outward={north:['y',-1],south:['y',1],west:['x',-1],east:['x',1]};
const between=(v,a,b)=>v>=Math.min(a,b)&&v<=Math.max(a,b);
const overlaps=(a,b,c,d)=>Math.min(Math.max(a,b),Math.max(c,d))>Math.max(Math.min(a,b),Math.min(c,d));
function hitsBox(a,b,n){
  return a.x===b.x?between(a.x,n.x,n.x+n.width)&&Math.min(a.y,b.y)<=n.y+n.height&&Math.max(a.y,b.y)>=n.y:
    between(a.y,n.y,n.y+n.height)&&Math.min(a.x,b.x)<=n.x+n.width&&Math.max(a.x,b.x)>=n.x;
}
function sharesTrack(a,b,c,d){
  return a.x===b.x&&a.x===c.x&&c.x===d.x&&overlaps(a.y,b.y,c.y,d.y)||
    a.y===b.y&&a.y===c.y&&c.y===d.y&&overlaps(a.x,b.x,c.x,d.x);
}

function* endCandidates(path,node,side,nodes,otherPaths){
  // Limit repair to flat-sided cards. Ports on other shapes (or an off-port
  // endpoint) may require an authoring decision; never snap or guess them.
  if(!node||!['rectangle','rounded'].includes(node.shape)||node.container||path.length<3||path.length>=MAX_AUTHORED_POINTS)return;
  const [axis,sign]=outward[side],along=axis==='x'?'y':'x';
  const size=along==='x'?'width':'height',depth=axis==='x'?'width':'height';
  const [a,b,c]=path;
  const fraction=(a[along]-node[along])/node[size];
  const limit=node[axis]+(sign>0?node[depth]:0);
  const port=sidePoint(node,side,fraction);
  if(fraction<=0||fraction>=1||a[axis]!==limit||Math.abs(a.x-port.x)>1e-7||Math.abs(a.y-port.y)>1e-7)return;
  if(a[axis]!==b[axis]||a[along]===b[along]||b[along]!==c[along])return;
  const room=(c[axis]-b[axis])*sign;
  for(const step of [8,6,4,2,1]){
    if(step>=room)continue;
    const v=a[axis]+step*sign;
    if(Math.abs(v)>100000||v===a[axis]||v===c[axis])continue;
    const exit={...a,[axis]:v},bend={...b,[axis]:v};
    if(nodes.some(n=>n.id!==node.id&&hitsBox(a,exit,n)||hitsBox(exit,bend,n)))continue;
    const suffix=path.slice(2);
    const occupied=[...otherPaths,suffix];
    if(occupied.some(route=>route.some((p,i)=>i>0&&(sharesTrack(a,exit,route[i-1],p)||sharesTrack(exit,bend,route[i-1],p)))))continue;
    yield [a,exit,bend,...suffix];
  }
}

export function repairImportedRoute(edge,objects,nodes,otherPaths){
  const p=edge.authoredPath;
  const valid=authoredPath=>usableAuthoredPath({...edge,authoredPath},objects);
  const reverse=p=>[...p].reverse();
  const start=endCandidates(p,objects.get(edge.source),edge.sourceSide,nodes,otherPaths);
  for(const candidate of [p,...start]){
    if(candidate!==p&&valid(candidate))return {path:candidate,ends:1};
    for(const end of endCandidates(reverse(candidate),objects.get(edge.target),edge.targetSide,nodes,otherPaths)){
      const repaired=reverse(end);
      if(valid(repaired))return {path:repaired,ends:candidate===p?1:2};
    }
  }
  return null;
}
