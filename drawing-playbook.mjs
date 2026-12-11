// Reference coordinates for the worked icon turn.
export const iconTurnProof={
  source:{id:'rollback',label:'Restore prior site',x:240,y:620,width:160,height:100,shape:'icon',icon:'studio:agent',iconPosition:'bottom'},
  target:{id:'site',label:'Public website',x:40,y:440,width:160,height:100,shape:'icon',icon:'studio:cloud',iconPosition:'bottom'},
  wrongBend:{x:120,y:670},correctBend:{x:120,y:652},
  points:[{x:296,y:652},{x:120,y:652},{x:120,y:496}]
};

const document=(title,diagram)=>({format:'studio-imagined',version:1,title,diagram});
const zone=(id,label,x,y,width,height,extra={})=>({id,label,x,y,width,height,...extra});
const box=(id,label,x,y,width,height,parentId,extra={})=>({id,label,x,y,width,height,parentId,shape:'rectangle',...extra});
const link=(id,source,target,sourceSide,targetSide,extra={})=>({id,source,target,sourceSide,targetSide,...extra});
