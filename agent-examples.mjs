// Single source for the browser dropdown and downloadable examples.
import {playbookExample} from './drawing-playbook.mjs?v=1';
import {imagineExample} from './imagine-entry.mjs?v=canvas-text-1';

export function agentExample(id){
  const exampleFile=imagineExample('icons');
  exampleFile.diagram.nodes[0].description='Checks the supplied request before handing it to a reviewer.';
  exampleFile.diagram.nodes[0].attributes=[{name:'Access',value:'Read only'}];
  exampleFile.diagram.nodes[1].notes='Illustrative document; verify the data classification for your deployment.';
  const labelIconExample={format:'studio-imagined',version:1,title:'Repository review',diagram:{zones:[],nodes:[
    {id:'Repo',label:'GitHub repository',shape:'rounded',x:40,y:60,width:190,height:60,labelIcon:'logos:github-icon'},
    {id:'Agent',label:'Review agent',shape:'rounded',x:360,y:60,width:190,height:60,labelIcon:'studio:agent'}
  ],connections:[{id:'Review',source:'Repo',target:'Agent',sourceSide:'east',targetSide:'west',label:'Proposed change'}]}};
  if(id==='starter')return exampleFile;
  if(id==='label-icons')return labelIconExample;
  if(id==='canvas-text')return {format:'studio-imagined',version:1,title:'Publish a reviewed document',diagram:{zones:[],nodes:[
    {id:'Draft',label:'Prepare draft',x:40,y:100,width:170,height:64,description:'The author prepares a draft and attaches supporting material.'},
    {id:'Approval',label:'Approval rule',x:290,y:78,width:290,height:108,labelIcon:'studio:human',
      showDescription:true,textFormat:'markdown',description:'**Approval required**\n*A separate reviewer* must sign off before publishing.',backgroundColor:'#FFF2D6',borderColor:'#9A661F'},
    {id:'Published',label:'Publish document',x:660,y:100,width:185,height:64,description:'Keep the approval record with the published version.'}
  ],connections:[
    {id:'Submit',source:'Draft',target:'Approval',sourceSide:'east',targetSide:'west',points:[{x:210,y:132},{x:290,y:132}]},
    {id:'Release',source:'Approval',target:'Published',sourceSide:'east',targetSide:'west',label:'Approved',points:[{x:580,y:132},{x:660,y:132}]}
  ]}};
  return playbookExample(id);
}
