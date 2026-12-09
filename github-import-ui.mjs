import {readGitHubDiagram} from './github-import.mjs?v=editor-five-1';

export function createGitHubImportDialog({dialog,openFile}){
 const form=dialog.querySelector('form'),input=dialog.querySelector('input'),status=dialog.querySelector('[role=status]'),results=dialog.querySelector('.github-results');
 let active=null,sequence=0,lastLink='',back=[];
 function button(label,fn,className){const b=document.createElement('button');b.type='button';b.textContent=label;if(className)b.className=className;b.addEventListener('click',fn);return b;}
 function reset(){active?.abort();active=null;sequence++;results.replaceChildren();status.textContent='';}
 function render(result){
  if(result.kind==='file'){
   status.textContent=`${result.path} · ${result.format==='json'?'Studio project':'Mermaid source'} · ${result.bytes.toLocaleString()} bytes`;
   results.append(button('Open editable copy',async()=>{dialog.close();await openFile(result);},'primary'));
  }else{
   status.textContent=`${result.path||result.name} · ${result.entries.length} items${result.truncated?' shown. Open a narrower folder for more.':'.'}`;
   for(const entry of result.entries)results.append(button((entry.kind==='folder'?'Folder: ':'File: ')+entry.name,()=>{back.push(lastLink);browse(entry.url);}));
   if(!result.entries.length)status.textContent='No diagram files or subfolders in this folder.';
  }
  if(back.length)results.prepend(button('Back to previous folder',()=>browse(back.pop())));
  // Bypass the back button when a file is ready to import.
  (results.querySelector('.primary')||results.querySelector('button'))?.focus();
 }
 async function browse(link){
  if(!dialog.open)return;reset();const id=sequence;active=new AbortController();status.textContent='Reading public GitHub repository…'; input.value=link;lastLink=link;
  try{const result=await readGitHubDiagram(link,{signal:active.signal});if(id===sequence&&dialog.open)render(result);}
  catch(error){if(id===sequence&&dialog.open){status.textContent=error.message;if(back.length)results.append(button('Back to previous folder',()=>browse(back.pop())));}}
  finally{if(id===sequence)active=null;}
 }
 form.addEventListener('submit',event=>{event.preventDefault();back=[];browse(input.value.trim());});
 dialog.querySelector('[data-close-github]').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',reset);
 return {show(){if(dialog.open)return;reset();back=[];dialog.showModal();input.focus();},isOpen:()=>dialog.open};
}
