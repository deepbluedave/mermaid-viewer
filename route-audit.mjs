// Review the actual orthogonal route geometry, never the layout schema or potential paths.
export const routeAuditRules=Object.freeze({margin:8,parallelRun:32,transitRun:24,interiorInset:6});
const eps=.01, near=(a,b)=>Math.abs(a-b)<eps;
function distinctSegments(path){
  const runs=[];
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],horizontal=near(a.y,b.y),vertical=near(a.x,b.x);
    if(horizontal===vertical)continue;
    const axis=horizontal?'x':'y', normal=horizontal?'y':'x';
    const value=(a[normal]+b[normal])/2,dir=Math.sign(b[axis]-a[axis]),lo=Math.min(a[axis],b[axis]),hi=Math.max(a[axis],b[axis]);
    if(hi-lo<eps)continue;
    const last=runs.at(-1);
    if(last&&last.last===i-1&&last.axis===axis&&last.dir===dir&&near(last.value,value)&&near(last.end,a[axis])){
      last.lo=Math.min(lo,last.lo);last.hi=Math.max(hi,last.hi);last.end=b[axis];last.last=i;
    }else runs.push({axis,value,dir,lo,hi,end:b[axis],last:i});
  }
  return runs;
}
function containedIn(model,byId){
  const ancestors=new Map();
  for(const item of [...model.zones,...model.nodes]){
    const out=new Set(),seen=new Set([item.id]);let id=item.parentId;
    while(id&&!seen.has(id)){seen.add(id);out.add(id);id=byId.get(id)?.parentId;}
    ancestors.set(item.id,out);
  }
  return ancestors;
}
export function auditRoutes(model,routes,{visibleEdgeIds,visibleZoneIds,limit=100}={}){
  const items=[...model.zones,...model.nodes],byId=new Map(items.map(x=>[x.id,x])),ancestors=containedIn(model,byId);
  const zones=model.zones.filter(z=>!visibleZoneIds||visibleZoneIds.has(z.id));
  const {margin,parallelRun,transitRun,interiorInset}=routeAuditRules;
  const findings=[];
  for(const edge of model.edges){
    if(visibleEdgeIds&&!visibleEdgeIds.has(edge.id))continue;
    const path=routes.get(edge.id);
    if(!path||path.length<2||!path.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))continue;
    const runs=distinctSegments(path);
    let x1=Infinity,x2=-Infinity,y1=Infinity,y2=-Infinity;
    for(const p of path){x1=Math.min(x1,p.x);x2=Math.max(x2,p.x);y1=Math.min(y1,p.y);y2=Math.max(y2,p.y);}
    for(const z of zones){
      const right=z.x+z.width,bottom=z.y+z.height;
      if(x2<z.x-margin||x1>right+margin||y2<z.y-margin||y1>bottom+margin)continue;
      const related=edge.source===z.id||edge.target===z.id||ancestors.get(edge.source)?.has(z.id)||ancestors.get(edge.target)?.has(z.id);
      let transit=null,parallel=null;
      for(const run of runs){
        const horiz=run.axis==='x',v=run.value;
        const a=horiz?z.x:z.y,b=horiz?right:bottom,c=horiz?z.y:z.x,d=horiz?bottom:right;
        const from=Math.max(run.lo,a),to=Math.min(run.hi,b);
        const candidate=(kind,low,high,distance)=>({id:JSON.stringify([edge.id,z.id,kind]),kind,edgeId:edge.id,zoneId:z.id,sourceId:edge.source,targetId:edge.target,distance,length:high-low,
          segment:horiz?[{x:low,y:v},{x:high,y:v}]:[{x:v,y:low},{x:v,y:high}]});
        if(!related&&v>=c+interiorInset&&v<=d-interiorInset){
          const low=Math.max(from,a+interiorInset),high=Math.min(to,b-interiorInset);
          if(high-low>=transitRun&&(!transit||high-low>transit.length))transit=candidate('unrelated-zone',low,high,0);
        }
        const distance=Math.min(Math.abs(v-c),Math.abs(v-d));
        if(distance<=margin&&to-from>=parallelRun&&(!parallel||to-from>parallel.length))parallel=candidate('near-border',from,to,distance);
      }
      // A crossing through this zone is the stronger explanation; do not list it twice.
      if(transit||parallel)findings.push(transit||parallel);
    }
  }
  findings.sort((a,b)=>Number(a.kind==='near-border')-Number(b.kind==='near-border')||b.length-a.length||a.id.localeCompare(b.id));
  return {total:findings.length,findings:findings.slice(0,Math.max(1,Math.min(200,limit))),rules:routeAuditRules};
}
