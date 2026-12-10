import {exploreDesigns} from './design-examples.mjs?v=gallery-1';
export function createExampleGallery({dialog,openCopy}){
  const examples=dialog.querySelector('#example-cards'),close=dialog.querySelector('#examples-close'),status=dialog.querySelector('#examples-status');
  let opener=null,controller=null;
  const make=(tag,text,className)=>{const el=document.createElement(tag);if(className)el.className=className;if(text)el.textContent=text;return el;};
  for(const example of exploreDesigns()){
    const card=make('article',null,'example-card'),image=make('img'),body=make('div',null,'example-card-body');
    image.src=example.previewUrl;image.alt=`Diagram preview: ${example.title}`;image.loading='lazy';
    const purpose={process:'Walk a process',risk:'Explain a risk',compare:'Compare options'}[example.purpose];
    const open=make('button','Open example copy');open.type='button';open.setAttribute('aria-label',`Open example copy: ${example.title}`);
    const exercise=make('details');exercise.append(make('summary','Try it'),make('p',example.tryNext));
    const tags=make('p',example.features.join(' · '),'example-card-features');
    body.append(make('p',purpose,'example-kind'),make('h3',example.title),make('p',example.summary),make('p',example.whyItWorks),tags,exercise,open);
    card.append(image,body);examples.append(card);
    open.addEventListener('click',async()=>{
      if(controller)return;controller=new AbortController();
      const signal=controller.signal;status.textContent='Loading example…';for(const b of examples.querySelectorAll('button'))b.disabled=true;
      try{
        const result=await fetch(example.projectUrl,{signal});
        if(!result.ok)throw new Error('This example could not be opened.');
        const project=await result.text();
        if(signal.aborted||!dialog.open)return;controller=null;dialog.close();
        await openCopy({name:new URL(example.projectUrl).pathname.split('/').at(-1),text:async()=>project});
      }catch(err){if(!signal.aborted)status.textContent=err.message;}
      finally{if(!signal.aborted){controller=null;for(const b of examples.querySelectorAll('button'))b.disabled=false;}}
    });
  }
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{controller?.abort();controller=null;for(const b of examples.querySelectorAll('button'))b.disabled=false;opener?.focus({preventScroll:true});});
  return {show(invoker){if(dialog.open)return;opener=invoker;status.textContent='';dialog.showModal();close.focus({preventScroll:true});}};
}
