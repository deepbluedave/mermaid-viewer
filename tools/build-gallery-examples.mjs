// Rebuild the two synthetic gallery projects; previews are exported in the editor.
import {writeFileSync} from 'node:fs';
import {emptyModel,validateModel} from '../core.mjs';
const ink='#153149';
const save=(slug,m)=>writeFileSync(new URL('../diagrams/examples/'+slug+'.mermaid-project.json',import.meta.url),JSON.stringify(validateModel(m),null,2)+'\n');
const newModel=theme=>{const m=emptyModel();Object.assign(m.settings,{theme,fontSize:17,direction:'LR',view:{x:20,y:20,scale:.7}});return m;};
const attrs=values=>Object.entries(values).map(([name,value])=>({name,value}));
const node=(m,id,label,x,y,width,height,opts={})=>m.nodes.push({id,label,x,y,width,height,shape:'rounded',parentId:null,textFormat:'markdown',backgroundColor:'#ffffff',fontColor:ink,borderColor:'#99b6c1',borderWidth:1.5,...opts});
const zone=(m,id,label,x,y,width,height,fill,stroke)=>m.zones.push({id,label,x,y,width,height,parentId:null,backgroundColor:fill,borderColor:stroke,borderWidth:1.5,borderStyle:'solid'});
const header=(m,title,subtitle,w)=>node(m,'Title',`**${title}**\n${subtitle}`,24,22,w,91,{backgroundColor:ink,fontColor:'#ffffff',borderColor:ink});
const edge=(m,id,source,target,label,color,opts={})=>m.edges.push({id,source,target,label,color,labelBackgroundColor:'#ffffff',style:'normal',direction:'forward',routing:'orthogonal',sourceSide:'east',targetSide:'west',borderWidth:2.4,...opts});

{
 const m=newModel('botanical');
 header(m,'THE READING ROOM','Compare three access plans',1290);
 const options=[
  {id:'Appointment',x:24,title:'01  /  APPOINTMENTS',fill:'#edf1f8',line:'#55718f',method:'**Staffed visits**\nOne booking at a time',trade:'**Good fit if**\nRequests are infrequent',limit:'**Trade-off**\nSlow access at busy times'},
  {id:'OpenHours',x:465,title:'02  /  OPEN HOURS',fill:'#fff2de',line:'#aa6525',method:'**Weekly drop-in**\nShared supervision',trade:'**Good fit if**\nVolunteers can staff it',limit:'**Trade-off**\nTrips may be wasted'},
  {id:'Online',x:906,title:'03  /  DIGITAL INDEX',fill:'#e4f5ed',line:'#21745f',method:'**Browse before visiting**\nDigitise the catalogue',trade:'**Good fit if**\nVisitors travel from afar',limit:'**Trade-off**\nSome material stays offline'}
 ];
 for(const o of options){
   zone(m,o.id,o.title,o.x,145,408,397,o.fill,o.line);
   [[o.method,201,'Offer'],[o.trade,319,'Fit'],[o.limit,437,'Trade-off']].forEach(([label,y,criterion],i)=>node(m,o.id+'Card'+i,label,o.x+22,y,364,74,{parentId:o.id,borderColor:o.line,notes:i===2?'Discuss this trade-off before deciding. These options are fictional.':'Give each option the same criterion and visual weight.',attributes:attrs({Option:o.id,Criterion:criterion})}));
 }
 node(m,'Choice','**Suggested pilot**\nPublish the index first.\nKeep staffed visits.',24,578,1290,108,{backgroundColor:ink,fontColor:'#ffffff',borderColor:ink,notes:'This is an illustrative recommendation, not a claim that the archive has chosen it.'});
 save('reading-room',m);
}
{
 const m=newModel('paper'),blue='#23618a',teal='#19745e',red='#a14e35';
 header(m,'FIELD NOTES BOUNDARY','Where private data can travel',1290);
 zone(m,'Private','01  /  PRIVATE RECORD',24,145,345,453,'#eaf1f9',blue);
 zone(m,'Review','02  /  REVIEW BEFORE SHARING',405,145,486,453,'#fff2e5',red);
 zone(m,'Public','03  /  APPROVED RELEASE',927,145,387,453,'#e7f4eb',teal);
 node(m,'Notebook','**Research notebook**\nInterview notes',62,266,222,92,{parentId:'Private',shape:'document',borderColor:blue,notes:'The example uses fictional research. Keep identifying information inside this boundary.',attributes:attrs({Handling:'Restricted',Owner:'Field team'})});
 node(m,'Check','**Safe to share?**\nReview identifiers',503,232,295,156,{parentId:'Review',shape:'diamond',backgroundColor:'#fff0df',borderColor:red,notes:'Look for direct identifiers and identifying combinations. A reviewer makes the decision.',attributes:attrs({Owner:'Privacy reviewer',Handling:'Restricted'})});
 node(m,'Hold','**Back for revision**\nRemove identifying detail',504,474,295,85,{parentId:'Review',shape:'document',borderColor:red,notes:'A hold is not a release. Keep the originals protected.',attributes:attrs({Handling:'Restricted'})});
 node(m,'Abstract','**Public summary**\nShare aggregate findings',980,266,261,92,{parentId:'Public',shape:'document',borderColor:teal,notes:'This summary is cleared to leave the restricted area. The raw record stays in its approved location.',attributes:attrs({Owner:'Research editor',Handling:'Public'})});
 node(m,'Audit','**Record the decision**\nWho reviewed it and when',980,474,261,85,{parentId:'Public',shape:'cylinder',borderColor:blue,notes:'Keep only the audit fields approved for this record.',attributes:attrs({Owner:'Research editor',Handling:'Internal'})});
 edge(m,'Request','Notebook','Check','Request review',blue);
 edge(m,'Allowed','Check','Abstract','Approved',teal,{style:'thick',borderWidth:3.2});
 edge(m,'Return','Check','Hold','Hold',red,{sourceSide:'south',targetSide:'north',style:'dashed'});
 edge(m,'Log','Abstract','Audit','Log the review',blue,{sourceSide:'south',targetSide:'north'});
 node(m,'Lesson','**Design rule**\nZones show who can see what.',24,632,1290,106,{backgroundColor:ink,fontColor:'#ffffff',borderColor:ink});
 save('field-notes',m);
}
