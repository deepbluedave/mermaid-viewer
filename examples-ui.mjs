import {designCategories,exploreDesigns} from './design-examples.mjs?v=gallery-business-1';
export function createExampleGallery({dialog,openCopy}){
  const examples=dialog.querySelector('#example-cards'),close=dialog.querySelector('#examples-close'),status=dialog.querySelector('#examples-status');
  const filter=dialog.querySelector('#example-category'),count=dialog.querySelector('#examples-count');
  let opener=null,controller=null;
  const make=(tag,text,className)=>{const el=document.createElement(tag);if(className)el.className=className;if(text)el.textContent=text;return el;};
  const option=(id,title)=>{const el=make('option',title);el.value=id;return el;};
  filter.append(option('','All categories'),...designCategories.map(c=>option(c.id,c.title)));
  const catalogue=exploreDesigns();
  for(const category of designCategories){
    const members=catalogue.filter(x=>x.category===category.id);
    const group=make('details',null,'example-group'),summary=make('summary',null,'example-group-summary');
    const title=make('span',category.title,'example-group-title'),description=make('span',category.description,'example-group-description');
    group.dataset.category=category.id;
    const cards=make('div',null,'example-cards');
    summary.append(title,make('span',`${members.length} examples`,'example-group-count'),description);
    group.append(summary,cards);examples.append(group);
    for(const example of members){
      const card=make('article',null,'example-card'),image=make('img'),body=make('div',null,'example-card-body');
      const preview=make('a',null,'example-preview');preview.href=example.previewUrl;preview.target='_blank';preview.rel='noopener noreferrer';
      preview.setAttribute('aria-label',`Open full-size preview: ${example.title} (opens a new tab)`);
      image.src=example.previewUrl;image.alt=`Diagram preview: ${example.title}`;image.loading='lazy';
      const purpose={process:'Walk a process',risk:'Explain a risk',compare:'Compare options'}[example.purpose];
      const open=make('button','Open example copy');open.type='button';open.setAttribute('aria-label',`Open example copy: ${example.title}`);
      const exercise=make('details',null,'example-card-notes');
      exercise.append(make('summary','Design notes & Try it'),make('p',example.whyItWorks),
        make('p',example.features.join(' · '),'example-card-features'),make('p',example.tryNext));
      body.append(make('p',purpose,'example-kind'),make('h4',example.title),make('p',example.summary));

      if(example.sources?.length){
        const sources=make('ul',null,'example-sources');
        for(const source of example.sources){
          const row=make('li'),link=make('a',source.title);link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';
          row.append(link);sources.append(row);
        }
        exercise.append(sources);
      }
      preview.append(image,make('span','Full-size preview'));body.append(open,exercise);card.append(preview,body);cards.append(card);
      open.addEventListener('click',async()=>{
        if(controller)return;controller=new AbortController();
        const signal=controller.signal;status.textContent='Loading example…';setLoading(true);
        try{
          const result=await fetch(example.projectUrl,{signal});
          if(!result.ok)throw new Error('This example could not be opened.');
          const project=await result.text();
          if(signal.aborted||!dialog.open)return;controller=null;dialog.close();
          await openCopy({name:new URL(example.projectUrl).pathname.split('/').at(-1),title:example.title,text:async()=>project});
        }catch(err){if(!signal.aborted)status.textContent=err.message;}
        finally{if(!signal.aborted){controller=null;setLoading(false);}}
      });
    }
  }
  function setLoading(loading){filter.disabled=loading;for(const button of examples.querySelectorAll('button'))button.disabled=loading;}
  function applyFilter(){
    const category=filter.value;
    for(const section of examples.children){
      section.hidden=Boolean(category&&section.dataset.category!==category);
      if(category&&!section.hidden)section.open=true;
    }
    const n=catalogue.filter(x=>!category||x.category===category).length;
    count.textContent=`${n} ${n===1?'example':'examples'}`;
  }
  filter.addEventListener('change',applyFilter);applyFilter();
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{controller?.abort();controller=null;setLoading(false);if(!document.querySelector('dialog[open]'))opener?.focus({preventScroll:true});});
  return {show(invoker){if(dialog.open)return;opener=invoker;status.textContent='';dialog.showModal();close.focus({preventScroll:true});}};
}
