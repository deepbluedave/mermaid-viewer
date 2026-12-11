import {mountNodeContext} from './node-context.mjs?v=node-context-1';
const MIN_SCALE=.02,MAX_SCALE=8;
const clampScale=scale=>Math.max(MIN_SCALE,Math.min(MAX_SCALE,scale));

export function fitPresentation(bounds,width,height){
  const padding=Math.min(56,width*.08,height*.08);
  const scale=clampScale(Math.min((width-2*padding)/Math.max(1,bounds.width),(height-2*padding)/Math.max(1,bounds.height),2));
  return {scale,x:(width-bounds.width*scale)/2-bounds.x*scale,y:(height-bounds.height*scale)/2-bounds.y*scale};
}

export function transformPresentation(view,scale,from,to=from){
  const next=clampScale(scale),ratio=next/view.scale;
  return {scale:next,x:to.x-(from.x-view.x)*ratio,y:to.y-(from.y-view.y)*ratio};
}

export function createPresentationView({dialog,canvas,world,context=()=>null}){
  const find=id=>dialog.querySelector('#'+id);
  const fullscreen=find('present-fullscreen'),exit=find('present-exit');
  const doc=dialog.ownerDocument,pointers=new Map();
  const preview=mountNodeContext(canvas,dialog,context,'present-context-card');
  let view={x:0,y:0,scale:1},bounds,invoker,followingFit=true,ownsFullscreen=false;
  const center=()=>({x:canvas.clientWidth/2,y:canvas.clientHeight/2});
  function draw(){
    world.setAttribute('transform',`translate(${view.x},${view.y}) scale(${view.scale})`);
    find('present-zoom').value=Math.round(view.scale*100)+'%';
    find('present-in').disabled=view.scale>=MAX_SCALE;
    find('present-out').disabled=view.scale<=MIN_SCALE;
    preview.place();
  }
  function fit(){
    if(!bounds||!canvas.clientWidth||!canvas.clientHeight)return;
    followingFit=true;view=fitPresentation(bounds,canvas.clientWidth,canvas.clientHeight);draw();
  }
  function change(scale,from=center(),to=from){
    followingFit=false;view=transformPresentation(view,scale,from,to);draw();
  }
  const point=event=>{const rect=canvas.getBoundingClientRect();return {x:event.clientX-rect.left,y:event.clientY-rect.top};};
  const midpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  const distance=(a,b)=>Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0||pointers.size>=2||event.target.closest('[data-node-link],[data-node-context]'))return;
    canvas.focus({preventScroll:true});canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId,point(event));canvas.dataset.panning='';
  });
  canvas.addEventListener('pointermove',event=>{
    if(!pointers.has(event.pointerId))return;
    const from=pointers.get(event.pointerId),to=point(event),other=[...pointers].find(([id])=>id!==event.pointerId)?.[1];
    pointers.set(event.pointerId,to);
    if(other)change(view.scale*distance(other,to)/distance(other,from),midpoint(other,from),midpoint(other,to));
    else change(view.scale,from,to);
  });
  function release(event){pointers.delete(event.pointerId);if(!pointers.size)delete canvas.dataset.panning;}
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release);
  canvas.addEventListener('wheel',event=>{
    event.preventDefault();
    const unit=event.deltaMode===1?16:event.deltaMode===2?canvas.clientHeight:1;
    change(view.scale*Math.exp(-event.deltaY*unit*.0015),point(event));
  },{passive:false});
  canvas.addEventListener('keydown',event=>{
    if(event.metaKey||event.ctrlKey||event.altKey)return;
    const step=event.shiftKey?120:40,origin=center();
    const offsets={ArrowUp:[0,step],ArrowDown:[0,-step],ArrowLeft:[step,0],ArrowRight:[-step,0]};
    const offset=offsets[event.key];
    if(offset){event.preventDefault();change(view.scale,origin,{x:origin.x+offset[0],y:origin.y+offset[1]});}
    else if(['=','+','-','0'].includes(event.key)){event.preventDefault();if(event.key==='0')fit();else change(view.scale*(event.key==='-'?.8:1.25));}
  });
  find('present-fit').addEventListener('click',fit);
  find('present-in').addEventListener('click',()=>change(view.scale*1.25));
  find('present-out').addEventListener('click',()=>change(view.scale/1.25));
  fullscreen.addEventListener('click',async()=>{
    try{
      if(ownsFullscreen&&doc.fullscreenElement)await doc.exitFullscreen();
      else if(!doc.fullscreenElement){
        await doc.documentElement.requestFullscreen();
        if(dialog.open)ownsFullscreen=true;else if(doc.fullscreenElement===doc.documentElement)await doc.exitFullscreen();
      }
      fullscreen.textContent=ownsFullscreen?'Exit full screen':'Full screen';
    }catch{fullscreen.hidden=true;exit.focus();}
  });
  doc.addEventListener('fullscreenchange',()=>{
    if(!doc.fullscreenElement){ownsFullscreen=false;fullscreen.textContent='Full screen';}
  });
  new ResizeObserver(()=>{if(dialog.open&&followingFit)fit();}).observe(canvas);
  exit.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{
    if(ownsFullscreen&&doc.fullscreenElement)doc.exitFullscreen().catch(()=>{});
    preview.dismiss();pointers.clear();delete canvas.dataset.panning;world.replaceChildren();bounds=null;
    invoker?.focus({preventScroll:true});
  });
  return {
    show(scene,name,from){
      if(dialog.open)return;
      invoker=from;find('present-name').textContent=name;
      fullscreen.hidden=!doc.fullscreenEnabled||!doc.documentElement.requestFullscreen||Boolean(doc.fullscreenElement);
      fullscreen.textContent='Full screen';
      world.replaceChildren(scene);dialog.showModal();bounds=scene.getBBox();fit();
      canvas.focus({preventScroll:true});
    }
  };
}
