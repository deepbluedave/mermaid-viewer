import {copyDrawingSkill,makeRevisionContext} from './drawing-skill.mjs?v=coordinate-medium-1';
const $=id=>document.getElementById(id);
export function createDrawingSkillUI({getModel,rememberRevision}){
 const dialog=$('drawing-skill-dialog'),template=$('drawing-skill-template'),brief=$('drawing-skill-brief'),
   include=$('drawing-skill-current'),labels=$('drawing-skill-labels'),notes=$('drawing-skill-notes'),attrs=$('drawing-skill-attributes'),links=$('drawing-skill-links'),copyBtn=$('drawing-skill-copy'),
   message=$('drawing-skill-status');
 let restore=null,revision=null,contextKey='';
 const report=text=>{message.textContent=text;};
 function refresh(){
   const needContext=include.checked;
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
 $('drawing-skill-close').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{if(restore?.isConnected&&restore.getClientRects().length)restore.focus({preventScroll:true});restore=null;});
 return {
   isOpen:()=>dialog.open,
   show(invoker){
     if(dialog.open)return;
     restore=invoker;revision=null;contextKey='';
     brief.value='';include.checked=labels.checked=notes.checked=attrs.checked=links.checked=false;refresh();
     dialog.showModal();brief.focus({preventScroll:true});
   }
 };
}
