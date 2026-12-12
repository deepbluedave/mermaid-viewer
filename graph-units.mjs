export const measurementUnits=Object.freeze(['mm','cm','m','in','ft']);
export function validGraphUnits(value){
  return Boolean(value&&typeof value==='object'&&!Array.isArray(value)
    &&Object.keys(value).length===2&&measurementUnits.includes(value.unit)
    &&Number.isFinite(value.unitsPer)&&value.unitsPer>=.000001&&value.unitsPer<=1000000);
}

// Use 1–2–5 increments in the selected unit. Only the display grid changes.
export function graphUnitGrid(unitsPer,zoom){
  const target=20/(unitsPer*zoom),base=10**Math.floor(Math.log10(target));
  const step=([1,2,5,10].find(v=>v*base>=target)||10)*base;
  return {step,pixels:step*unitsPer*zoom};
}
export function rulerTicks(offset,limit,pixels,step,inset){
  const period=5*pixels,start=Math.ceil((inset-offset)/period),end=Math.floor((limit-offset)/period);
  const ticks=[];
  for(let index=start;index<=end;index++){
    ticks.push({position:offset+index*period,value:index===0?0:index*5*step});
  }
  return ticks;
}
export function formatGraphUnit(value){
  return value!==0&&(Math.abs(value)<.001||Math.abs(value)>=1e7)
    ?Number(value.toPrecision(4)).toExponential()
    :String(Number(value.toPrecision(6)));
}
export function createGraphRulers({viewport,host,summary}){
  const doc=host.ownerDocument,axes=[host.querySelector('.graph-units-x'),host.querySelector('.graph-units-y')];
  let fingerprint='';
  return function render(scale,view,selected){
    host.hidden=!scale;summary.hidden=!scale;
    if(!scale)return null;
    const {unit,unitsPer}=scale,{step,pixels}=graphUnitGrid(unitsPer,view.scale);
    const key=[unit,unitsPer,view.x,view.y,view.scale,viewport.clientWidth,viewport.clientHeight].join('|');
    if(key!==fingerprint){
      fingerprint=key;
      const ticks=[
        rulerTicks(view.x,viewport.clientWidth,pixels,step,47),
        rulerTicks(view.y-20,viewport.clientHeight-20,pixels,step,4)
      ];
      axes.forEach((axis,i)=>{
        axis.replaceChildren(...ticks[i].map(tick=>{
          const label=doc.createElement('span');
          label.style[i===0?'left':'top']=tick.position+'px';
          label.textContent=formatGraphUnit(tick.value);
          return label;
        }));
      });
    }
    const dimensions=selected&&Number.isFinite(selected.width)&&Number.isFinite(selected.height)
      ?` · Selected: ${formatGraphUnit(selected.width/unitsPer)} × ${formatGraphUnit(selected.height/unitsPer)} ${unit}`:'';
    summary.textContent=`1 square = ${formatGraphUnit(step)} ${unit}${dimensions}`;
    return pixels;
  };
}
