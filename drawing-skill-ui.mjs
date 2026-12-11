import {copyDrawingSkill,makeRevisionContext,MAX_DRAWING_BYTES} from './drawing-skill.mjs?v=source-relevance-1';
const $=id=>document.getElementById(id);
export function createDrawingSkillUI({getModel,rememberRevision,openDrawing}){
 const dialog=$('drawing-skill-dialog'),template=$('drawing-skill-template'),options=$('drawing-skill-options'),brief=$('drawing-skill-brief'),
   include=$('drawing-skill-current'),labels=$('drawing-skill-labels'),notes=$('drawing-skill-notes'),attrs=$('drawing-skill-attributes'),links=$('drawing-skill-links'),copyBtn=$('drawing-skill-copy'),
   raw=$('drawing-skill-json'),input=$('drawing-skill-file'),importBtn=$('drawing-skill-open'),message=$('drawing-skill-status');
 let restore=null,revision=null,contextKey='',loading=false,mode='copy',fileRead=0;
 const report=text=>{message.textContent=text;};
 function refresh(){
   const copying=mode==='copy',needContext=copying&&include.checked;
   labels.disabled=notes.disabled=attrs.disabled=links.disabled=!needContext;
   const key=needContext?String(labels.checked)+String(notes.checked)+String(attrs.checked)+String(links.checked):'';
   if(key!==contextKey){contextKey=key;revision=null;}
   try{
     if(needContext&&!revision){
       revision=makeRevisionContext(getModel(),{labels:labels.checked,notes:notes.checked,attributes:attrs.checked,links:links.checked});
       rememberRevision(revision.portable.revision,revision.mapping);
     }
     template.value=copyDrawingSkill({brief:brief.value,context:revision?.portable});
     report(needContext?'Only geometry and explicitly selected metadata will be copied. Names and IDs are restored if you keep the revision token and import in this browser tab.':'Nothing from your current diagram is included.');
     copyBtn.disabled=false;
   }catch(e){template.value=copyDrawingSkill({brief:brief.value});report(e.message);copyBtn.disabled=true;}
 }
 for(const el of [brief,include,labels,notes,attrs,links])el.addEventListener(el===brief?'input':'change',refresh);
 copyBtn.addEventListener('click',async()=>{
   const text=template.value;
   try{await navigator.clipboard.writeText(text);report('Copied. Paste this into your chosen agent.');}
   catch{template.focus();template.select();report('Clipboard is unavailable. The skill is selected; press Ctrl/Cmd+C.');}
 });
 async function readFile(file){
   const turn=++fileRead;
   if(!file)return;
   if(file.size>MAX_DRAWING_BYTES){report('Choose an Imagined Layout file no larger than 512 KiB.');return;}
   try{const content=await file.text();if(turn!==fileRead||!dialog.open)return;raw.value=content;report('File loaded locally. Choose Open in new tab to validate it.');}
   catch{report('Could not read this file. Paste the JSON instead.');}
 }
 input.addEventListener('change',()=>{const file=input.files?.[0];input.value='';readFile(file);});
 importBtn.addEventListener('click',async()=>{
   if(loading)return;
   fileRead++;loading=true;importBtn.disabled=true;report('Checking the layout…');
   try{await openDrawing(raw.value);dialog.close();}
   catch(e){report(e.message);raw.focus();}
   finally{loading=false;importBtn.disabled=false;}
 });
 $('drawing-skill-close').addEventListener('click',()=>{if(!loading)dialog.close();});
 dialog.addEventListener('cancel',e=>{if(loading)e.preventDefault();});
 dialog.addEventListener('close',()=>{if(restore?.isConnected&&restore.getClientRects().length)restore.focus({preventScroll:true});restore=null;});
 return {
   isOpen:()=>dialog.open,
   show(next,invoker){
     if(dialog.open)return;
     mode=next;restore=invoker;revision=null;contextKey='';fileRead++;
     const copying=mode==='copy';
     $('drawing-skill-title').textContent=copying?'Copy Drawing Skill':'Open Imagined Layout';
     options.hidden=!copying;$('drawing-skill-import').hidden=copying;
     if(copying){brief.value='';include.checked=labels.checked=notes.checked=attrs.checked=links.checked=false;refresh();}
     else{raw.value='';input.value='';report('Choose a file or paste the JSON you got from your agent.');}
     dialog.showModal();(copying?brief:raw).focus({preventScroll:true});
   }
 };
}
