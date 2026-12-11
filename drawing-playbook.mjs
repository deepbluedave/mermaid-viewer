// Shared between the browser playbook and the portable Drawing Skill.
export const drawingMethod=[
 ['Extract the graph','List actors, actions, stores, boundaries and evidence. For every required flow, name the source, verb or data, and destination. Keep different deployment options as alternative branches, not serial hops. Mark unknowns instead of inventing them.'],
 ['Solve a coordinate layout','Use a coarse grid for structure, then exact coordinates for ports and bends. Place boundary headers, the main path and its decision points first. Reserve dedicated corridors for exception paths, then plan labels and secondary flows. Use the available space to reduce crossings, not just to spread everything out.'],
 ['Prove the routes before submitting','For each route, compute actual outline ports and verify direction: the first segment leaves the source on its named side; the last segment enters the target on its named side. Every segment must have exactly one coordinate in common with the next point and must move a nonzero distance. Pass horizontally then vertically, or vice versa, for a single elbow.'],
 ['Check intersections and meaning','A horizontal segment at y0 crosses a box interior if top < y0 < bottom and its x interval overlaps the box’s x interval; apply the symmetric test for a vertical segment. Give bends and labels clearance. Separate connectors with different meanings; never delete a required branch just to make validation pass.'],
 ['Submit once and inspect','Check containment, exact routes, flow direction, assumptions and all required branches in the data first. Submit the entire design once. Inspect the rendered result as a review, not as a layout search. If rejected, address the named edge and coordinates without changing unrelated geometry.']
];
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
