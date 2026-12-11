import {playbookExample} from './drawing-playbook.mjs?v=1';
import {imagineExample,formatImagineJSON,expandImagineShortcuts} from './imagine-entry.mjs?v=label-icons-1';
import {createImagineIconLibrary} from './imagine-icons.mjs?v=agent-page-1';
import {parseDrawingJSON,openDrawingEnvelope,describeSourceCoverage} from './drawing-skill.mjs?v=label-icons-1';

const $=id=>document.getElementById(id), channel='studio-agent-local-v1';
const form=$('agent-form'),input=$('diagram-json'),submit=$('submit-diagram'),status=$('submission-status');
const check=$('check-diagram');
const result=$('agent-result'),host=$('agent-frame-host'),example=$('example-json');
const read=$('read-current'),readStatus=$('read-status'),current=$('current-json');
const exampleFile=imagineExample('icons');
exampleFile.diagram.nodes[0].description='Checks the supplied request before handing it to a reviewer.';
exampleFile.diagram.nodes[0].attributes=[{name:'Access',value:'Read only'}];
exampleFile.diagram.nodes[1].notes='Illustrative document; verify the data classification for your deployment.';
const labelIconExample={format:'studio-imagined',version:1,title:'Repository review',diagram:{zones:[],nodes:[
  {id:'Repo',label:'GitHub repository',shape:'rounded',x:40,y:60,width:190,height:60,labelIcon:'logos:github-icon'},
  {id:'Agent',label:'Review agent',shape:'rounded',x:360,y:60,width:190,height:60,labelIcon:'studio:agent'}
],connections:[{id:'Review',source:'Repo',target:'Agent',sourceSide:'east',targetSide:'west',label:'Proposed change'}]}};
const chooser=$('agent-example');
function renderExample(){example.textContent=formatImagineJSON(chooser.value==='starter'?exampleFile:chooser.value==='label-icons'?labelIconExample:playbookExample(chooser.value));}
chooser.addEventListener('change',renderExample);
renderExample();
$('use-example').addEventListener('click',()=>{input.value=example.textContent;input.removeAttribute('aria-invalid');input.focus();});
createImagineIconLibrary($('agent-page'));

let frame=null,ready=null,seenSuccess=false,locked=false,requestId=0,waiting=null;
function report(message,error=false){status.setAttribute('role',error?'alert':'status');status.textContent=message;}
function withTimeout(wait,ms,message){
  let timer;return Promise.race([wait,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(message)),ms);})]).finally(()=>clearTimeout(timer));
}
window.addEventListener('message',event=>{
  if(event.origin!==location.origin||!frame||event.source!==frame.contentWindow||event.data?.channel!==channel)return;
  if(event.data.ready){ready?.resolve();return;}
  if(!waiting||event.data.id!==waiting.id)return;
  const {resolve,reject}=waiting;
  if(event.data.ok)resolve(event.data.result);
  else reject(new Error(event.data.error||'Studio could not complete that action.'));
});
async function studio(){
  if(!frame){
    let resolve;
    const promise=new Promise(r=>{resolve=r;});
    ready={promise,resolve};
    frame=document.createElement('iframe');
    frame.title='Editable diagram in Diagram Studio';
    frame.src='./viewer.html?agent-frame=1';
    host.append(frame);
  }
  await withTimeout(ready.promise,28000,'The editor did not start. Your JSON is still here. Try submitting again.');
}
async function request(action,details){
  await studio();const id=++requestId;
  try{
    return await withTimeout(new Promise((resolve,reject)=>{
      waiting={id,resolve,reject};
      frame.contentWindow.postMessage({channel,id,action,...details},location.origin);
    }),32000,'The editor did not respond in time. Check the draft below before retrying.');
  }finally{
    if(waiting?.id===id)waiting=null;
  }
}
function setLocked(value){locked=value;submit.disabled=value;check.disabled=value;read.disabled=value;}
function clearContext(){current.hidden=true;current.textContent='';readStatus.textContent='';}
input.addEventListener('input',()=>input.removeAttribute('aria-invalid'));
function readSubmission(){
  const file=expandImagineShortcuts(parseDrawingJSON(input.value));
  const {model}=openDrawingEnvelope(file);
  const coverage=describeSourceCoverage(model.nodes)+(file.revision?' Counts cover submitted JSON only, not fields restored from the baseline.':'');
  return {file,coverage};
}
check.addEventListener('click',()=>{
  if(locked)return;
  try{
    const {coverage}=readSubmission();
    input.removeAttribute('aria-invalid');
    report('JSON and layout checks passed. '+coverage);
  }catch(err){
    report(err.message,true);input.setAttribute('aria-invalid','true');input.focus();
  }
});
form.addEventListener('submit',async e=>{
  e.preventDefault();if(locked)return;
  setLocked(true);report('Checking the JSON…');
  try{
    const {file,coverage}=readSubmission();
    report('Opening the editable draft…');result.hidden=false;
    const counts=await request('submit',{text:JSON.stringify(file)});
    seenSuccess=true;clearContext();
    const count=(n,name)=>n+' '+name+(n===1?'':'s');
    const summary=counts.title+': '+[count(counts.nodes,'node'),count(counts.connections,'connector'),count(counts.zones,'zone')].join(', ')+'.';
    $('view-draft').hidden=false;
    $('result-summary').textContent=summary+' '+coverage;report('Editable diagram opened. '+summary+' '+coverage+' The previous tab was left untouched.');
  }catch(err){
    report(err.message,true);input.setAttribute('aria-invalid','true');
    if(!seenSuccess){frame?.remove();frame=null;ready=null;result.hidden=true;}
    input.focus();
  }finally{setLocked(false);}
});
$('agent-revision').addEventListener('change',clearContext);
read.addEventListener('click',async ()=>{
  if(locked||!seenSuccess)return;
  setLocked(true);clearContext();readStatus.textContent='Reading the active diagram…';
  try{
    const options=Object.fromEntries([...$('agent-revision').querySelectorAll('input[type=checkbox]')].map(el=>[el.value,el.checked]));
    const revision=await request('read',{options});
    current.textContent=formatImagineJSON(revision);current.hidden=false;
    readStatus.textContent='Use this JSON as the revision baseline. Submit the complete revision in the same field above.';
  }catch(e){readStatus.textContent=e.message;}
  finally{setLocked(false);}
});
