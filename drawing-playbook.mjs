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
export function playbookExample(id){
  if(id==='icon-turn'){
    const {source,target,correctBend}=iconTurnProof;
    return document('Restore the last healthy website release',{
      zones:[zone('production','Production',0,385,470,385,{borderColor:'#287A82'})],
      nodes:[
        {...structuredClone(target),parentId:'production',description:'Serves the last healthy version after a failed release.',attributes:[{name:'Environment',value:'Production'}]},
        {...structuredClone(source),parentId:'production',description:'Restores the prior release when the deployment fails.',notes:'Illustrative; health threshold and rollback authority are deployment decisions.'}
      ],
      connections:[link('restore','rollback','site','west','south',{label:'Restore prior release',bends:[{...correctBend}]})]
    });
  }
  if(id==='decision'){
    return document('Invoice exceptions · human approval',{
      zones:[zone('ops','Operations',0,0,1070,480,{borderColor:'#287A82'})],
      nodes:[
        box('Invoice','Invoice received',40,100,160,80,'ops',{backgroundColor:'#EAF3F6'}),
        box('Check','Check purchase order',274,100,160,80,'ops',{backgroundColor:'#EAF3F6'}),
        box('Route','Match?',508,100,160,80,'ops',{shape:'diamond',backgroundColor:'#EAF3F6'}),
        box('Matched','Continue processing',760,100,220,80,'ops',{backgroundColor:'#EAF7ED'}),
        box('Manual','Human approval',508,292,160,80,'ops',{backgroundColor:'#FFF0D5',attributes:[{name:'Authority',value:'Human reviewer only'}]}),
        box('Audit','Record decision',760,292,220,80,'ops',{backgroundColor:'#FFF0D5'})
      ],
      connections:[
        link('ingest','Invoice','Check','east','west'),link('inspect','Check','Route','east','west'),
        link('yes','Route','Matched','east','west',{label:'Match'}),
        link('no','Route','Manual','south','north',{label:'Exception'}),
        link('log','Manual','Audit','east','west',{label:'Decision'})
      ]
    });
  }
  if(id==='floor'){
    const building={borderColor:'#206D88',backgroundColor:'#ECF8FB',fontColor:'#184E63'};
    return document('Compact workshop · illustrative plan',{
      zones:[
        zone('Ground','Ground floor · 4 × 12 m',0,0,400,1200,building),
        zone('Upper','First floor · same orientation',650,0,400,1200,building)
      ],
      nodes:[
        box('Intake','Street-facing intake',35,90,330,220,'Ground',{backgroundColor:'#D5EEF5'}),
        box('Work','Work benches',35,376,330,410,'Ground',{backgroundColor:'#D5EEF5'}),
        box('StairG','Stair up',130,887,140,225,'Ground',{backgroundColor:'#CEE5F7'}),
        box('StairU','Stair arrival',780,887,140,225,'Upper',{backgroundColor:'#CEE5F7'}),
        box('Store','Parts storage',685,376,330,410,'Upper',{backgroundColor:'#D5EEF5'}),
        box('Office','Office',685,90,330,220,'Upper',{backgroundColor:'#D5EEF5'})
      ],
      connections:[
        link('ground','Intake','Work','south','north'),link('to-stair','Work','StairG','south','north'),
        link('stairs','StairG','StairU','east','west',{label:'Up one floor',style:'dashed'}),
        link('from-stair','StairU','Store','north','south'),link('upper','Store','Office','north','south')
      ]
    });
  }
  throw new Error('Choose a worked example in the Drawing Playbook.');
}
