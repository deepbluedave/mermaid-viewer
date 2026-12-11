import {iconPacks,iconCatalog,searchIcons,ensureIconPacks,iconData} from './icons.mjs?v=editor-five-1';
import {iconPreview} from './icon-picker.mjs?v=desktop-workflow-1';

export const suggestedImagineIcons=[
  ['AI agent','studio:agent'],['Human','studio:human'],
  ['Document','lucide:file-text'],['Security control','lucide:shield-check'],
  ['Datastore','studio:database'],['Cloud','studio:cloud'],
  ['AWS EC2','logos:aws-ec2'],['AWS S3','logos:aws-s3'],
];
export const imagineIconFields=reference=>({shape:'icon',icon:reference,iconPosition:'bottom'});

export function createImagineIconLibrary(root){
  const isActive=()=>root.isConnected&&(!root.matches('dialog')||root.open);
  const $=key=>root.querySelector('#imagine-icon-'+key);
  const details=$('catalog'),query=$('search'),pack=$('pack'),list=$('results'),status=$('status'),more=$('more'),snippet=$('snippet');
  const limit=18;
  let page=0,timer,sequence=0,selected=null;
  for(const p of iconPacks){
    const option=document.createElement('option');
    option.value=p.prefix;option.textContent=p.name;pack.append(option);
  }
  function choose(reference){
    selected=reference;snippet.textContent=JSON.stringify(imagineIconFields(reference));
    $('selection').hidden=false;
    for(const b of list.querySelectorAll('[data-imagine-icon]'))b.setAttribute('aria-pressed',String(b.dataset.imagineIcon===selected));
  }
  for(const [label,id] of suggestedImagineIcons){
    const li=document.createElement('li'),b=document.createElement('button'),code=document.createElement('code');
    b.type='button';code.textContent=id;b.append(label+' ',code);b.addEventListener('click',()=>choose(id));li.append(b);$('suggestions').append(li);
  }
  async function render({showMore=false}={}){
    clearTimeout(timer);const turn=++sequence;
    if(!details.open||!isActive())return;
    more.disabled=true;
    try{
      const catalog=await iconCatalog();
      if(turn!==sequence||!isActive()||!details.open)return;
      const search=query.value.trim(),prefix=pack.value;
      const result=searchIcons(catalog,search,prefix,page*limit,limit);
      const cards=[];
      for(const item of result.items){
        const li=document.createElement('li'),button=document.createElement('button'),name=document.createElement('span'),code=document.createElement('code');
        button.type='button';button.dataset.imagineIcon=item.reference;button.setAttribute('aria-pressed',String(selected===item.reference));
        name.textContent=item.label+' · '+item.pack;code.textContent=item.reference;
        button.append(name,code);button.addEventListener('click',()=>choose(item.reference));li.append(button);cards.push([item,li,button]);
      }
      list.replaceChildren(...cards.map(([,li])=>li));
      const total=result.total,first=page*limit+1,last=Math.min((page+1)*limit,total);
      status.textContent=total?'Showing '+first+'–'+last+' of '+total+' icons. Each result shows the exact name to use.':'No matching icons. Try a shorter term or choose All packs.';
      $('prev').disabled=page===0;more.disabled=last>=total;
      if(showMore&&cards.length){cards[0][2].focus({preventScroll:true});list.scrollTop=0;}
      // Names are useful immediately, without fetching every large SVG pack.
      // A selected pack gets previews; all-packs search stays lightweight.
      if(prefix&&cards.length){
        await ensureIconPacks([cards[0][0].reference]);
        if(turn!==sequence||!isActive()||!details.open)return;
        for(const [item,,button] of cards)if(iconData(item.reference).available)button.prepend(iconPreview(item.reference,19));
      }
    }catch(e){if(turn===sequence)status.textContent=e.message+' You can still use a suggested icon above.';}
  }
  details.addEventListener('toggle',()=>{if(details.open)render();else ++sequence;});
  query.addEventListener('input',()=>{++sequence;page=0;clearTimeout(timer);timer=setTimeout(render,100);});
  pack.addEventListener('change',()=>{page=0;render();});
  $('prev').addEventListener('click',()=>{if(page>0){page--;render({showMore:true});}});
  more.addEventListener('click',()=>{page++;render({showMore:true});});
  $('copy').addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(snippet.textContent);$('copy-status').textContent='Icon JSON copied.';}
    catch{snippet.focus();$('copy-status').textContent='Clipboard unavailable. Select and copy the icon JSON above.';}
  });
  return {reset(){
    clearTimeout(timer);++sequence;page=0;query.value='';pack.value='';list.replaceChildren();status.textContent='';selected=null;
    $('selection').hidden=true;$('copy-status').textContent='';details.open=false;
  }};
}
