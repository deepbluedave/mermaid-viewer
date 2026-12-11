import {copy,items,object,movableIds,diagramFontSize,setNodeSize,expandZones,related,descendants,zoneMinimumSize,zoneChildBounds}from'./core.mjs?v=editor-five-1';
import{overlapsWithGap}from'./geometry.mjs?v=editor-five-1';

export function resizeObject(model,id,handle,dx,dy,{clearance=true}={}) {
  const before=copy(object(model,id)),node=model.nodes.some(n=>n.id===id),font=diagramFontSize(model);
  if(!node){
    const minimum=zoneMinimumSize(model,before),fit=zoneChildBounds(model,before);
    let left=before.x,top=before.y,right=before.x+before.width,bottom=before.y+before.height;
    if(handle.includes('w'))left=Math.min(left+dx,right-minimum.width,fit?fit.x:Infinity);
    if(handle.includes('e'))right=Math.max(right+dx,left+minimum.width,fit?fit.x+fit.width:-Infinity);
    if(handle.includes('n'))top=Math.min(top+dy,bottom-minimum.height,fit?fit.y:Infinity);
    if(handle.includes('s'))bottom=Math.max(bottom+dy,top+minimum.height,fit?fit.y+fit.height:-Infinity);
    const next={x:left,y:top,width:right-left,height:bottom-top};if(['x','y','width','height'].some(k=>Math.abs(before[k]-next[k])>1e-7))Object.assign(object(model,id),next);expandZones(model);return object(model,id);
  }
  const candidate=t=>{
    const n=copy(before);let width=before.width+(handle.includes('e')?dx:handle.includes('w')?-dx:0)*t,height=before.height+(handle.includes('s')?dy:handle.includes('n')?-dy:0)*t;
    width=Math.max(1,width);height=Math.max(1,height);
    if(node&&n.shape==='circle'){const dw=width-before.width,dh=height-before.height;const size=handle==='e'||handle==='w'?width:handle==='n'||handle==='s'?height:Math.abs(dw)>=Math.abs(dh)?width:height;width=height=size;}
    if(node)setNodeSize(n,width,height,font);else{n.width=Math.max(160,width);n.height=Math.max(100,height);}
    n.x=handle.includes('w')?before.x+before.width-n.width:handle.includes('e')?before.x:before.x+(before.width-n.width)/2;
    n.y=handle.includes('n')?before.y+before.height-n.height:handle.includes('s')?before.y:before.y+(before.height-n.height)/2;
    return n;
  };
  const current=object(model,id),fixed=model.nodes.filter(n=>!related(model,current,n)),valid=n=>!fixed.some(other=>overlapsWithGap(n,other));let resized=candidate(1);
  if(clearance&&node&&!valid(resized)){let low=0,high=1;for(let i=0;i<32;i++){const t=(low+high)/2;valid(candidate(t))?low=t:high=t;}resized=candidate(low);}
  Object.assign(object(model,id),resized);expandZones(model);return object(model,id);
}
export function resizeNodeTo(model,id,width,height,options){const n=object(model,id);return resizeObject(model,id,'se',width-n.width,height-n.height,options);}

export function alignmentGuides(model,selection,scale=model.settings.view.scale) {
  const moved=movableIds(model,selection),roots=items(model).filter(n=>selection.has(n.id)&&!moved.has(n.parentId)),excluded=new Set(moved);
  for(const n of roots){let parent=n.parentId;while(parent){excluded.add(parent);parent=object(model,parent)?.parentId;}}
  const fixed=items(model).filter(n=>!excluded.has(n.id)),guides=new Map(),tolerance=.75/scale;
  for(const a of roots)for(const b of fixed)for(const [axis,size,other,otherSize]of[['x','width','y','height'],['y','height','x','width']]){
    for(const side of [0,1])for(const targetSide of [0,1]){
      const value=a[axis]+a[size]*side,target=b[axis]+b[size]*targetSide;if(Math.abs(value-target)>tolerance)continue;
      const key=`${axis}:${target.toFixed(3)}`,start=Math.min(a[other],b[other])-8/scale,end=Math.max(a[other]+a[otherSize],b[other]+b[otherSize])+8/scale,old=guides.get(key);
      guides.set(key,{axis,value:target,start:old?Math.min(start,old.start):start,end:old?Math.max(end,old.end):end});
    }
  }
  return [...guides.values()];
}

// Match to the largest selected dimensions without pushing any other objects.
// Text and shape minima may require one or both axes to grow together.
export function matchNodeSizes(model,ids){
  const nodes=[...ids].map(id=>object(model,id));
  if(nodes.length<2||nodes.some(n=>!model.nodes.includes(n)||n.container))throw new Error('Select at least two standalone nodes.');
  const font=diagramFontSize(model),produces=(n,width,height)=>{
    const candidate=copy(n);
    setNodeSize(candidate,width,height,font);
    candidate.x+=(n.width-candidate.width)/2;candidate.y+=(n.height-candidate.height)/2;
    return candidate;
  };
  let width=Math.max(...nodes.map(n=>n.width)),height=Math.max(...nodes.map(n=>n.height)),result;
  for(let i=0;i<16;i++){
    result=nodes.map(n=>produces(n,width,height));
    const w=Math.max(...result.map(n=>n.width)),h=Math.max(...result.map(n=>n.height));
    if(Math.abs(w-width)<1e-6&&Math.abs(h-height)<1e-6)break;
    width=w;height=h;
  }
  if(result.some(n=>Math.abs(n.width-width)>1e-6||Math.abs(n.height-height)>1e-6))
    throw new Error('These shapes cannot share the same dimensions.');
  const fixed=model.nodes.filter(n=>!ids.has(n.id));
  for(let i=0;i<result.length;i++){
    const n=result[i];const peers=[...fixed,...result.slice(0,i)];
    if(peers.some(other=>!related(model,n,other)&&overlapsWithGap(n,other)))
      throw new Error('Matching size needs more space. Move the selected nodes farther apart and try again.');
  }
  nodes.forEach((n,i)=>{if(Math.abs(n.width-result[i].width)>1e-6||Math.abs(n.height-result[i].height)>1e-6)Object.assign(n,result[i]);});
  return nodes;
}
