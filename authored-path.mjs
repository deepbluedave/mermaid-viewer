// Persistent canvas coordinates, including both endpoints. No routing search.
export const MAX_AUTHORED_POINTS=32;
export function validateAuthoredPath(path){
  if(!Array.isArray(path)||path.length<2||path.length>MAX_AUTHORED_POINTS||
     path.some(p=>!p||typeof p!=='object'||Object.keys(p).length!==2||![p.x,p.y].every(v=>Number.isFinite(v)&&Math.abs(v)<=1e6)))
    throw new Error('An exact connector path needs 2–32 {x,y} points within the canvas limits.');
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];
    if((a.x===b.x)===(a.y===b.y))throw new Error('Exact connector paths need nonzero horizontal or vertical segments.');
  }
}
export function sameAuthoredPath(a,b){return a?.length===b?.length&&Boolean(a?.every((p,i)=>p.x===b[i].x&&p.y===b[i].y));}
