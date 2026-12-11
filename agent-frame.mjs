// Private, in-browser handoff from this repository's dedicated agent page.
// Never enables a remote endpoint, accepts arbitrary editor actions, or reads another tab.
const channel='studio-agent-local-v1';
export function installAgentFrame(api){
  if(window.parent===window||new URLSearchParams(location.search).get('agent-frame')!=='1')return false;
  let source;
  try{source=new URL(document.referrer);}catch{return false;}
  if(source.origin!==location.origin||source.pathname!==new URL('./agent.html',location.href).pathname)return false;
  const reply=payload=>window.parent.postMessage({channel,...payload},location.origin);
  let active=false;
  window.addEventListener('message',async event=>{
    const request=event.data;
    if(event.origin!==location.origin||event.source!==window.parent||request?.channel!==channel||
       !Number.isSafeInteger(request.id)||!['submit','read'].includes(request.action))return;
    if(active){reply({id:request.id,ok:false,error:'The editor is processing a request. Try again when it finishes.'});return;}
    active=true;
    try{
      const result=request.action==='submit'?await api.submit(request.text):await api.read(request.options);
      reply({id:request.id,ok:true,result});
    }catch(e){reply({id:request.id,ok:false,error:e.message});}
    finally{active=false;}
  });
  reply({ready:true});
  return true;
}
