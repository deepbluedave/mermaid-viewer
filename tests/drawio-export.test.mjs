import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyModel} from '../core.mjs';
import {exportDrawio} from '../drawio-export.mjs';

const node=(id,x,y,props={})=>({id,label:id,x,y,width:80,height:60,shape:'rectangle',...props});
const zone=(id,x,y,props={})=>({id,label:id,x,y,width:270,height:220,...props});
const edge=(id,source,target,props={})=>({id,source,target,label:'',style:'normal',direction:'forward',routing:'orthogonal',...props});
const wrap=(xml,id)=>xml.match(new RegExp('<UserObject id="studio-'+id+'"[^]*?</UserObject>'))?.[0];

test('exports nested editable cells with parent-local coordinates and expanded contents',()=>{
  const model=emptyModel();
  model.zones=[zone('inner',10,60,{parentId:'outer'}),zone('outer',-8,20,{collapsed:true})];
  model.nodes=[node('one',40,140,{parentId:'inner'}),node('two',350,70)];
  model.edges=[edge('flow','one','two')];
  const before=structuredClone(model),xml=exportDrawio(model,{title:'Work & effort'});
  assert.deepEqual(model,before);
  assert.match(xml,/<mxfile compressed="false"><diagram id="studio-diagram" name="Work &amp; effort">/);
  assert.ok(xml.indexOf('id="studio-outer"')<xml.indexOf('id="studio-inner"'));
  assert.match(wrap(xml,'outer'),/shape=swimlane;.*? vertex="1" parent="1"><mxGeometry x="24" y="20"/);
  assert.match(wrap(xml,'inner'),/vertex="1" parent="studio-outer"><mxGeometry x="18" y="40"/);
  assert.match(wrap(xml,'one'),/vertex="1" parent="studio-inner"><mxGeometry x="30" y="80"/);
  assert.match(wrap(xml,'flow'),/edge="1" parent="1" source="studio-one" target="studio-two"/);
  assert.doesNotMatch(xml,/<mxCell[^>]*visible="0"/);
});

test('writes exact routes with native port constraints and local waypoints, including internal edges',()=>{
  const model=emptyModel();
  model.zones=[zone('inside',30,30)];
  model.nodes=[node('one',50,80,{parentId:'inside'}),node('two',200,150,{parentId:'inside'})];
  const path=[{x:130,y:110},{x:160,y:110},{x:160,y:180},{x:200,y:180}];
  model.edges=[edge('authored','one','two',{label:'Flow',labelPosition:{fraction:.5,offsetAlong:0,offsetNormal:12},sourceSide:'east',targetSide:'west',authoredPath:path})];
  const xml=exportDrawio(model,{routes:new Map([['authored',[{x:0,y:0},{x:1,y:1}]]])});
  const cell=wrap(xml,'authored');
  assert.match(cell,/noEdgeStyle=1;.*exitX=1;exitY=0.5;exitPerimeter=0;entryX=0;entryY=0.5;entryPerimeter=0;/);
  assert.match(cell,/edge="1" parent="studio-inside" source="studio-one" target="studio-two"/);
  assert.match(cell,/<Array as="points"><mxPoint x="130" y="80"\/><mxPoint x="130" y="150"\/><\/Array><mxPoint x="-9\.240259" y="7\.656214" as="offset"\/>/);
});

test('retains current computed routes and falls back to native routing without them',()=>{
  const model=emptyModel();
  model.nodes=[node('one',50,80),node('two',200,150)];
  const path=[{x:130,y:112},{x:170,y:112},{x:170,y:181},{x:200,y:181}];
  model.edges=[edge('auto','one','two',{style:'dashed',direction:'both',color:'#4455aa',waypoints:[{x:155,y:145}]})];
  const rendered=wrap(exportDrawio(model,{routes:new Map([['auto',path]])}),'auto');
  assert.match(rendered,/noEdgeStyle=1;endArrow=block;endFill=1;startArrow=block;startFill=1;strokeColor=#4455aa;strokeWidth=1.5;dashed=1/);
  assert.match(rendered,/<Array as="points"><mxPoint x="170" y="112"\/><mxPoint x="170" y="181"\/><\/Array>/);
  const fallback=wrap(exportDrawio(model),'auto');
  assert.match(fallback,/edgeStyle=orthogonalEdgeStyle;/);
  assert.match(fallback,/<Array as="points"><mxPoint x="155" y="145"\/><\/Array>/);
});

test('preserves safe links, label emphasis, icons source metadata and escapes untrusted text',()=>{
  const model=emptyModel();
  model.nodes=[
    node('good',0,0,{shape:'icon',icon:'aws:s3',label:'Original',showDescription:true,description:'**Read** <not markup>\n😀',notes:'Note "\nLine 2\u0001',textFormat:'markdown',link:'https://example.com/?first=1&second=2',attributes:{Owner:'Ops'},backgroundColor:'#073452',fontColor:'#ffffff'}),
    node('bad',200,0,{label:'<img src=x onerror="alert(1)">',link:'javascript:alert(1)'}),
    node('creds',200,90,{link:'https://user:password@example.com/'})
  ];
  const xml=exportDrawio(model),good=wrap(xml,'good');
  assert.match(good,/label="&lt;b&gt;Read&lt;\/b&gt; &amp;lt;not markup&amp;gt;&lt;br&gt;😀"/);
  assert.match(good,/studioLabel="Original" description=.* notes="Note &quot;&#10;Line 2" studioAttributes="\{&quot;Owner&quot;:&quot;Ops&quot;\}" link="https:\/\/example.com\/\?first=1&amp;second=2" studioShape="icon" studioIcon="aws:s3"/);
  assert.match(good,/fontColor=#ffffff;.*?shape=rectangle;.*?fillColor=#073452;/);
  assert.doesNotMatch(xml,/javascript:|password|<img|[\u0001]/);
  assert.match(wrap(xml,'bad'),/&amp;lt;img src=x onerror=&quot;alert\(1\)&quot;&amp;gt;/);
});

test('empty canvas opens as a standard one-page draw.io model',()=>{
  assert.match(exportDrawio(emptyModel()),/<diagram id="studio-diagram" name="Diagram"><mxGraphModel grid="0" page="0" fold="0"><root>\n<mxCell id="0"\/>\n<mxCell id="1" parent="0"\/>\n<\/root>/);
});
