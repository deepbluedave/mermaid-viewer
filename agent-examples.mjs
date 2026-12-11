// Single source for the browser dropdown and downloadable examples.
import {playbookExample} from './drawing-playbook.mjs?v=1';
import {imagineExample} from './imagine-entry.mjs?v=label-icons-1';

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
  return playbookExample(id);
}
