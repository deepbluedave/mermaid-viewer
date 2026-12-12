// Partition collinear runs at every branch so the inspector reports exactly
// which connectors use each portion of line. Crossing points are not runs.
export function sharedRuns(entries) {
  const axes=new Map();
  for(const [id,points] of entries) for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],horizontal=a.y===b.y;
    if((!horizontal&&a.x!==b.x)||(a.x===b.x&&a.y===b.y))continue;
    const fixed=horizontal?a.y:a.x,axis=horizontal?'x':'y',key=`${axis}:${fixed}`;
    const row=axes.get(key)||{horizontal,fixed,events:new Map()};axes.set(key,row);
    const lo=Math.min(a[axis],b[axis]),hi=Math.max(a[axis],b[axis]);
    for(const [pos,delta] of [[lo,1],[hi,-1]]){
      const at=row.events.get(pos)||[];at.push([id,delta]);row.events.set(pos,at);
    }
  }
  const runs=[];
  for(const {horizontal,fixed,events} of axes.values()){
    const active=new Map();let prev=null,last=null;
    for(const [at,changes] of [...events].sort((a,b)=>a[0]-b[0])){
      if(prev!==null&&active.size>1){
        const ids=[...active.keys()].sort();
        if(last&&last.end===prev&&last.ids.length===ids.length&&last.ids.every((id,i)=>id===ids[i]))last.end=at;
        else{last={horizontal,fixed,start:prev,end:at,ids};runs.push(last);}
      }else last=null;
      for(const [id,delta] of changes){const n=(active.get(id)||0)+delta;if(n)active.set(id,n);else active.delete(id);}
      prev=at;
    }
  }
  return runs;
}

export function graphPaperMarks(svg,edges,routes,name) {
  const layer=svg('g',{class:'graph-paper-marks'}),entries=[],points=new Map();
  for(const e of edges){
    const path=routes.get(e.id);if(!path?.length)continue;
    entries.push([e.id,path]);
    for(const [i,p] of path.entries()){
      const key=`${p.x}:${p.y}`,port=i===0||i===path.length-1;
      if(port||!points.has(key))points.set(key,{...p,port});
    }
  }
  for(const p of points.values())
    layer.append(svg('circle',{class:p.port?'graph-port':'graph-bend',cx:p.x,cy:p.y,r:p.port?3.5:2.1,'aria-hidden':'true'}));
  for(const run of sharedRuns(entries)){
    const {horizontal,fixed,start,end,ids}=run;
    const description=ids.map(id=>{const e=edges.find(e=>e.id===id);return `${id}: ${name(e.source)} → ${name(e.target)}`;}).join('\n');
    const line=svg('line',{class:'graph-shared',x1:horizontal?start:fixed,x2:horizontal?end:fixed,y1:horizontal?fixed:start,y2:horizontal?fixed:end,tabindex:0,role:'graphics-symbol','aria-label':`Shared run: ${ids.length} connectors. ${description}`,'data-shared-count':ids.length});
    const hit=line.cloneNode(false);hit.setAttribute('class','graph-shared-hit');line.removeAttribute('tabindex');line.removeAttribute('role');line.removeAttribute('aria-label');line.setAttribute('aria-hidden','true');
    hit.dataset.sharedDescription=description;layer.append(line,hit);
  }
  return layer;
}
