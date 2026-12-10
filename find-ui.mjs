import {findInDiagram,MAX_ATTRIBUTES,MAX_ATTRIBUTE_NAME,MAX_ATTRIBUTE_VALUE,validateNodeAttributes} from './diagram-find.mjs?v=editor-five-1';
function el(tag,content,attributes={}){
  const node=document.createElement(tag);
  if(content!==null)node.textContent=content;
  for(const [name,value] of Object.entries(attributes))node.setAttribute(name,value);
  return node;
}
const button=(text,attributes={})=>el('button',text,{type:'button',...attributes});
export function createFindDialog({getModel,preview,clearPreview,selectInEditor,isReview=()=>false}){
  const dialog=el('dialog',null,{id:'find-dialog','aria-labelledby':'find-title'}),
    title=el('h2','Find in diagram',{id:'find-title'}),
    close=button('Close'),search=el('input',null,{type:'search',id:'diagram-find-query',maxlength:256,placeholder:'Search the diagram…','aria-describedby':'find-help',autofocus:''}),
    help=el('p','Search labels, descriptions, notes and attributes. Try Owner: IAM.',{id:'find-help',class:'small-note'}),
    count=el('p','',{role:'status',class:'small-note'}),
    resultList=el('ul',null,{class:'find-results','aria-label':'Search results'}),
    select=button('Select in editor',{disabled:''}),context=el('p','',{class:'small-note',hidden:''});
  const header=el('div',null,{class:'find-header'}),label=el('label','Search the diagram',{for:search.id,class:'visually-hidden'}),footer=el('div',null,{class:'find-footer'});
  header.append(title,close);footer.append(context,select);dialog.append(header,label,search,help,count,resultList,footer);
  document.body.append(dialog);
  let current=null,invoker=null,resultButtons=[],selectedInEditor=false;
  function resetPreview(){current=null;select.disabled=true;context.hidden=true;clearPreview();}
  function show(hit){
    current=hit;
    for(const b of resultButtons)b.setAttribute('aria-pressed',String(b.dataset.resultId===hit.id));
    try{
      const hidden=preview(hit.id,dialog);
      select.textContent=hidden?(isReview()?'Show containing object':'Expand and select'):(isReview()?'Show on canvas':'Select in editor');select.disabled=false;
      context.textContent=hidden?(isReview()?'This result is inside a collapsed container. Review does not expand it.':'Preview only. Expand and select changes the diagram.'):'Preview only. Close returns to your original view.';
    }catch{context.textContent='Preview unavailable. You can still select this result in the editor.';select.disabled=false;}
    context.hidden=false;
  }
  function render(){
    resetPreview();resultList.replaceChildren();resultButtons=[];
    const query=search.value;
    if(!query.trim()){count.textContent='';return;}
    const {matches,total}=findInDiagram(getModel(),query);
    count.textContent=total===0?'No matches.':total>matches.length?`${matches.length} of ${total} matches. Refine your search for more.`:`${total} ${total===1?'match':'matches'}`;
    for(const hit of matches){
      const result=button(null,{'aria-pressed':'false','data-result-id':hit.id}),row=el('li',null);
      result.append(el('strong',hit.label),el('span',`${hit.kind==='edge'?'Connection':hit.kind==='zone'?'Zone':'Node'} · ${hit.fields.join(', ')}`));
      result.addEventListener('click',()=>show(hit));resultButtons.push(result);row.append(result);resultList.append(row);
    }
  }
  search.addEventListener('input',render);
  search.addEventListener('keydown',event=>{
    if(event.key==='Enter'&&resultButtons.length){event.preventDefault();resultButtons[0].click();resultButtons[0].focus();}
    if(event.key==='ArrowDown'&&resultButtons.length){event.preventDefault();resultButtons[0].focus();}
  });
  resultList.addEventListener('keydown',event=>{
    if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
    const index=resultButtons.indexOf(event.target);if(index<0)return;
    event.preventDefault();
    if(event.key==='ArrowUp'&&index===0){search.focus();return;}
    resultButtons[event.key==='Home'?0:event.key==='End'?resultButtons.length-1:Math.min(resultButtons.length-1,index+(event.key==='ArrowDown'?1:-1))]?.focus();
  });
  close.addEventListener('click',()=>dialog.close());
  select.addEventListener('click',()=>{
    if(!current)return;
    const {id}=current;selectedInEditor=true;resetPreview();dialog.close();selectInEditor(id);
  });
  dialog.addEventListener('close',()=>{resetPreview();if(!selectedInEditor&&invoker?.isConnected)invoker.focus({preventScroll:true});});
  return {
    open(from){if(!dialog.open){selectedInEditor=false;invoker=from||document.activeElement;dialog.showModal();render();}search.focus();search.select();},
    isOpen:()=>dialog.open
  };
}
export function renderNodeAttributes(host,node,update){
  const attributes=node.attributes||[];
  const section=el('section',null,{class:'node-attributes','aria-label':'Node attributes'});
  const list=el('ul',null,{class:'attribute-list','aria-label':'Current attributes'}),add=button('Add attribute');
  const form=el('form',null,{class:'attribute-form',hidden:''}),name=el('input',null,{id:'attribute-name',maxlength:MAX_ATTRIBUTE_NAME,required:''}),value=el('input',null,{id:'attribute-value',maxlength:MAX_ATTRIBUTE_VALUE}),submit=el('button','Save attribute',{type:'submit',class:'primary'}),cancel=button('Cancel'),remove=button('Remove attribute'),alert=el('p','',{role:'alert',class:'small-note'});
  let index=-1,returnFocus=add;
  function show(at,trigger){index=at;returnFocus=trigger;name.value=attributes[at]?.name??'';value.value=attributes[at]?.value??'';alert.textContent='';remove.hidden=at<0;form.hidden=false;name.focus();name.select();}
  function valid(next){
    try{validateNodeAttributes(next);}catch(error){alert.textContent=error.message;name.focus();return;}
    if(JSON.stringify(next)===JSON.stringify(attributes)){form.hidden=true;returnFocus.focus();return;}
    update(next);
    host.querySelector('.node-attributes button')?.focus({preventScroll:true});
  }
  attributes.forEach((item,i)=>{
    const row=el('li',null),edit=button(null,{'aria-label':`Edit attribute ${item.name}`});
    edit.append(el('strong',item.name),el('span',item.value||'(empty)'));
    edit.addEventListener('click',()=>show(i,edit));row.append(edit);list.append(row);
  });
  add.disabled=attributes.length>=MAX_ATTRIBUTES;add.addEventListener('click',()=>show(-1,add));
  cancel.addEventListener('click',()=>{form.hidden=true;returnFocus.focus();});
  remove.addEventListener('click',()=>valid(attributes.filter((_,i)=>i!==index)));
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const next=attributes.slice(),attribute={name:name.value.trim(),value:value.value};
    if(index<0)next.push(attribute);else next[index]=attribute;
    valid(next);
  });
  const buttons=el('div',null,{class:'attribute-form-actions'});buttons.append(submit,cancel,remove);
  form.append(el('label','Name',{for:name.id}),name,el('label','Value',{for:value.id}),value,alert,buttons);
  section.append(el('p','Saved in the project and searchable. Not shown on the canvas.',{class:'small-note'}),list,add,form);
  host.append(section);
}
