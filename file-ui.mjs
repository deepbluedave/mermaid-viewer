import {DRAWING_FORMAT,parseDrawingJSON,openDrawingEnvelope,MAX_DRAWING_BYTES,InvalidImaginedRoutes} from './drawing-skill.mjs?v=import-route-choice-1';
import {projectContentKey,describeDocument} from './document-state.mjs?v=imagined-1';
import {createFileSession,createRecoveryStore,newSessionId} from './files.mjs?v=diagram-tabs-1';
import {createRecentFiles,readAutosavePreference,writeAutosavePreference,AUTOSAVE_PREFERENCE} from './recent-files.mjs?v=desktop-workflow-1';
import {createGitHubImportDialog} from './github-import-ui.mjs?v=editor-five-1';
import {readDiagramZip,zipFilename,diagramFilename,MAX_BATCH_ITEMS,MAX_DIAGRAM_BYTES} from './zip-diagrams.mjs';
import {validateModel} from './core.mjs?v=label-icons-1';

const $=id=>document.getElementById(id);
const repairNotice=n=>n?` Repaired ${n} connector end${n===1?'':'s'}.`:'';
const fileTypes=[{description:'Editable diagram project',accept:{'application/json':['.json']}}];
export function createProjectFiles(api){
  let started=false,switching=false,picking=false,batchOpening=false,closing=false,saving=false,recovery=null,noticeKey='',hasRecovery=false,rootStore=null,recoveryFailed=false,tabId=newSessionId();
  const revisions=new Map();
  const tabs=[],bar=$('diagram-tab-list'),addTab=$('btn-new-tab'),openTab=$('btn-open-tab'),tabElements=new Map();
  const canPick=kind=>window.isSecureContext&&typeof window['show'+kind+'FilePicker']==='function';
  const supported=()=>active.session.state().connected||canPick('Save');
  try{tabId=sessionStorage.getItem('diagram-studio.tab')||tabId;sessionStorage.setItem('diagram-studio.tab',tabId);rootStore=createRecoveryStore(localStorage,tabId);}catch{recoveryFailed=true;}
  let preferenceStorage=null;try{preferenceStorage=localStorage;}catch{}
  const recentFiles=createRecentFiles();
  function makeTab(){
    const id=tabId+'.'+newSessionId();
    const t={id,app:null,origin:{kind:'new'},draft:null,recoveryKey:'',lastError:null};
    try{t.store=createRecoveryStore(localStorage,id);}catch{recoveryFailed=true;}
    t.session=createFileSession({contentKey:projectContentKey,autosave:readAutosavePreference(preferenceStorage),
      onChange:()=>{if(t===active){render();recover(t);api.update();}else{recover(t);renderTabs();}},
      onError:err=>{t.lastError=err;if(t===active){render();api.status(err.message);}else renderTabs();}
    });
    return t;
  }
  let active=makeTab();tabs.push(active);
  const recoveryCandidate=(ownOnly=false)=>rootStore?.find({ownOnly,scope:tabId,exclude:tabs.map(t=>t.id)});
  try{recovery=recoveryCandidate(true);hasRecovery=Boolean(recoveryCandidate());}catch{recoveryFailed=true;}
  function renderTabs(){
    if(!started)return;
    const live=new Set(tabs.map(t=>t.id));
    for(const [id,el] of tabElements)if(!live.has(id)){el.root.remove();tabElements.delete(id);}
    for(const t of tabs){
      if(!tabElements.has(t.id)){
        const root=document.createElement('span');root.className='diagram-tab-item';root.setAttribute('role','presentation');
        const button=document.createElement('button'),close=document.createElement('button'),dot=document.createElement('span'),name=document.createElement('span');
        button.className='diagram-tab';button.type='button';button.id='diagram-tab-'+t.id;button.setAttribute('role','tab');button.setAttribute('aria-controls','diagram-tab-panel');
        button.addEventListener('click',()=>switchTab(t,{focus:true}));
        dot.className='diagram-tab-dot';dot.setAttribute('aria-hidden','true');name.className='diagram-tab-name';button.append(dot,name);
        close.type='button';close.className='diagram-tab-close';close.textContent='×';close.tabIndex=-1;close.addEventListener('click',()=>closeTab(t));
        root.append(button,close);bar.append(root);tabElements.set(t.id,{root,button,close,dot,name});
      }
      const {root,button,close,dot,name}=tabElements.get(t.id),state=t.session.state(),current=t===active,draft=current?api.sourceDraft():t.draft,doc=describeDocument(state,t.origin,draft!==null),edited=state.dirty||draft!==null;
      root.dataset.current=String(current);root.dataset.attention=String(edited||Boolean(state.paused));button.setAttribute('aria-selected',String(current));button.tabIndex=current?0:-1;
      name.textContent=doc.title;dot.hidden=!edited;button.title=doc.title+(edited?' · Unsaved changes':'');button.setAttribute('aria-label',button.title);
      close.title='Close '+doc.title;close.setAttribute('aria-label',close.title);
    }
    $('diagram-tab-panel').setAttribute('aria-labelledby',tabElements.get(active.id).button.id);
  }
  function canChange(){return started&&!switching&&!picking&&!batchOpening&&!saving&&!closing&&!$('file-dialog').open&&!githubUI?.isOpen()&&api.prepare();}
  function focusTab(t){const b=tabElements.get(t.id)?.button;b?.focus({preventScroll:true});b?.scrollIntoView({block:'nearest',inline:'nearest'});}
  function stash(){
    changed();
    active.app=api.capture();
    active.draft=api.sourceDraft();
    recover(active);
  }
  function activate(t){
    if(t===active)return;
    stash();switching=true;active=t;noticeKey='';noticeExpanded=false;
    try{api.activate(t.app);}
    finally{switching=false;changed();render();api.update();}
  }
  function switchTab(t,{focus=false}={}){
    if(!tabs.includes(t)||t!==active&&!canChange())return false;
    const moved=t!==active;activate(t);if(moved)reportActiveTab();if(focus)focusTab(t);return true;
  }
  function reportActiveTab(){
    const title=describeDocument(active.session.state(),active.origin).title;
    api.status('Showing '+title+(api.reviewing()?' in Review mode. Editing paused.':'.'));
  }
  async function closeTab(t){
    if(!canChange())return;
    const original=active,prompt=t.session.state().dirty||(t===active?api.sourceDraft():t.draft)!==null;
    if(prompt)activate(t);
    closing=true;
    try{
      if(prompt&&!await guard()) {activate(original);reportActiveTab();focusTab(original);return;}
      await t.session.settle();try{t.store?.clear();}catch{recoveryFailed=true;}
      if(recovery?.key&&t.store?.owns(recovery))recovery=recoveryCandidate(true);
      const at=tabs.indexOf(t);
      if(t===active){
        const next=original!==t?original:tabs[at+1]||tabs[at-1];
        if(next){
          switching=true;active=next;noticeKey='';noticeExpanded=false;
          try{api.activate(next.app);}finally{switching=false;}
        }else{
          switching=true;try{blankTabAfterClose();}finally{switching=false;}
        }
      }
      tabs.splice(at,1);
      changed();render();api.update();reportActiveTab();focusTab(active);
    }catch(err){api.error(err);}
    finally{closing=false;}
  }
  function blankTabAfterClose(){
    const t=makeTab();tabs.push(t);active=t;noticeKey='';noticeExpanded=false;api.activate(null);
    const names=new Set(tabs.filter(doc=>doc!==t).map(doc=>doc.session.state().name));
    let filename='Untitled',n=2;while(names.has(filename))filename='Untitled '+n++;
    t.session.setDocument({content:snapshot(),filename,saved:true});
  }
  addTab.addEventListener('click',()=>newDiagram());
  openTab.addEventListener('click',()=>open());
  bar.addEventListener('keydown',event=>{
    const index=tabs.indexOf(active);let next=-1;
    if(event.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;
    else if(event.key==='ArrowRight')next=(index+1)%tabs.length;
    else if(event.key==='Home')next=0;
    else if(event.key==='End')next=tabs.length-1;
    else if(['Delete','Backspace'].includes(event.key)&&!event.ctrlKey&&!event.metaKey){event.preventDefault();event.stopPropagation();closeTab(active);return;}
    else return;
    event.preventDefault();event.stopPropagation();switchTab(tabs[next],{focus:true});
  });
  function snapshot(){return JSON.stringify(validateModel(api.snapshot()),null,2);}
  function recover(t=active){
    if(!started||switching&&t===active||!t.store)return;
    const state=t.session.state(),draft=t===active?api.sourceDraft():t.draft,key=JSON.stringify([state.text,draft,state.dirty,state.name]);if(key===t.recoveryKey)return;t.recoveryKey=key;
    try{
      if(state.dirty||draft!==null){t.store.write({content:state.text,sourceDraft:draft,filename:state.name});hasRecovery=Boolean(recovery||recoveryCandidate());}
      else{if(!recovery||!t.store.owns(recovery))t.store.clear();hasRecovery=Boolean(recovery||recoveryCandidate());}
    }catch{recoveryFailed=true;}
  }
  function changed(){if(!started||switching)return;try{active.session.update(snapshot());recover();render();}catch{/* Only the last validated diagram is eligible for saving. */}}
  const noticeToggle=$('file-notice-toggle'), fileNotice=$('file-notice');
  let noticeMode=null,noticeExpanded=false;
  function expandNotice(expanded,focus=false){
    if(!noticeMode)return;
    noticeExpanded=expanded;noticeToggle.setAttribute('aria-expanded',String(expanded));fileNotice.hidden=!expanded;
    if(focus)(expanded?fileNotice.querySelector('button'):noticeToggle)?.focus({preventScroll:true});
  }
  noticeToggle.addEventListener('click',()=>expandNotice(!noticeExpanded,true));
  fileNotice.addEventListener('keydown',event=>{
    if(noticeMode&&noticeExpanded&&event.key==='Escape'){
      event.preventDefault();event.stopPropagation();expandNotice(false,true);
    }
  });
  function render(){
    const s=active.session.state(),doc=describeDocument(s,active.origin,api.sourceDraft()!==null);renderTabs();
    const identity=$('document-identity');
    identity.dataset.origin=doc.kind;identity.title=doc.title+' · '+doc.source+' · '+doc.state+'\n'+doc.saveHint;
    $('document-title').textContent=doc.title;$('document-summary').textContent=doc.source+' · '+doc.state;
    $('document-summary').dataset.state=s.paused||s.dirty?'attention':'normal';
    $('file-name').textContent=s.name;$('file-state').textContent=s.label;
    $('file-origin').textContent=doc.source+' · ';$('file-origin').hidden=doc.kind==='new';
    document.title=doc.title+' — Mermaid Diagram Studio';
    $('file-state').dataset.state=s.paused?'paused':s.saving?'saving':s.dirty?'dirty':'saved';
    $('file-info').title=`${s.name} · ${s.connected?'Working file connected':supported()?'Use Save to choose a working file':'Download mode: this browser cannot update local files directly'}${s.autosave?' · Autosave on':''}${recoveryFailed?' · Browser recovery unavailable':''}`;
    $('file-info').dataset.connected=String(s.connected);$('file-info').dataset.direct=String(supported());
    $('file-info').dataset.autosave=String(s.autosave);
    $('btn-save').title=s.connected?`Save ${s.name} (Ctrl/Cmd+S)`:'Save local project (Ctrl/Cmd+S). '+doc.saveHint;
    const mode=s.paused?'pause:'+s.paused:recovery?'recovery:'+recovery.key:null;
    if(mode!==noticeMode){noticeMode=mode;noticeExpanded=false;}
    noticeToggle.hidden=!noticeMode;
    noticeToggle.textContent=s.paused?'Save details':'Recovery available';
    noticeToggle.setAttribute('aria-expanded',String(noticeExpanded));
    const nextNotice=s.paused?JSON.stringify([s.paused,active.lastError?.message]):recovery?JSON.stringify([recovery.key,recovery.filename]):'';
    if(nextNotice===noticeKey)return;noticeKey=nextNotice;
    const notice=fileNotice;notice.replaceChildren();notice.hidden=true;notice.classList.toggle('file-notice-paused',Boolean(noticeMode));
    const action=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.addEventListener('click',fn);notice.append(b);};
    if(s.paused){
      notice.hidden=!noticeExpanded;const p=document.createElement('p');p.textContent=active.lastError?.message||'Autosave paused. Your edits are still here.';notice.append(p);
      if(s.paused==='conflict'){action('Reload file',reload);action('Save as…',()=>save(true));action('Overwrite',()=>save(false,true));}
      else{action('Retry Save',()=>save());action('Save as…',()=>save(true));}
      action('Download a copy',downloadCopy);
      action('Close',()=>expandNotice(false,true));
    }else if(recovery){
      notice.hidden=!noticeExpanded;const p=document.createElement('p');p.textContent=`Browser recovery available: ${recovery.filename||'Untitled'}. This is an unsaved recovery copy.`;notice.append(p);action('Restore recovery',restore);action(rootStore.owns(recovery,{scope:tabId})?'Discard recovery':'Dismiss recovery',()=>{try{if(rootStore.owns(recovery,{scope:tabId}))rootStore.remove(recovery);}catch{}recovery=recoveryCandidate(true);active.recoveryKey='';recover();render();});
      action('Close',()=>expandNotice(false,true));
    }
  }
  function ask(title,message,choices,details=[]){
    return new Promise(resolve=>{
      const dialog=$('file-dialog'),list=$('file-dialog-list');list.replaceChildren();list.hidden=!details.length;
      if(details.length){const rows=document.createElement('ul');for(const value of details){const item=document.createElement('li');item.textContent=value;rows.append(item);}list.append(rows);}
      $('file-dialog-title').textContent=title;$('file-dialog-message').textContent=message;
      const host=$('file-dialog-actions');host.replaceChildren();
      const finish=value=>{dialog.close();dialog.oncancel=null;resolve(value);};
      for(const [value,label,disabled=false]of choices){const b=document.createElement('button');b.textContent=label;b.disabled=disabled;b.addEventListener('click',()=>finish(value));host.append(b);}
      dialog.oncancel=event=>{event.preventDefault();finish('cancel');};dialog.showModal();host.querySelector('button:last-child').focus();
    });
  }
  async function guard(){
    if(!api.prepare())return false;changed();
    if(!active.session.state().dirty&&api.sourceDraft()===null)return true;
    const draft=api.sourceDraft()!==null,answer=await ask('Unsaved changes',draft?'Your Mermaid source has an unapplied draft. Apply it before saving, or discard it to continue.':'Save your current diagram before continuing?',[[ 'save','Save and continue',draft],['discard','Discard changes'],['cancel','Cancel']]);
    if(answer==='save')return await save()&&!active.session.state().dirty;
    return answer==='discard';
  }
  function fallback(err){return err?.name==='SecurityError'||err?.name==='NotSupportedError';}
  function saveCopy(s,pickerBlocked=false){
    const text=snapshot();api.download(new Blob([text],{type:'application/json'}),s.name==='Untitled'?'diagram.mermaid-project.json':s.name.endsWith('.json')?s.name:'diagram.mermaid-project.json');
    // A downloaded copy never marks an existing working file as updated.
    if(!s.connected)active.session.markDownloaded(text);
    api.status(s.connected?'Project copy downloaded. Working file and unsaved changes retained. Try Save as again to choose another working file.':pickerBlocked?'The file picker was blocked, so a project copy was downloaded. Click Save again to retry connecting a working file.':'Project copy downloaded. This browser cannot save back to the original file.');
    render();return !s.connected;
  }
  async function save(as=false,overwrite=false){
    if(picking||switching||batchOpening||saving||!api.prepare())return false;
    saving=true;
    try{return await saveActive(as,overwrite);}catch(err){api.error(err);return false;}finally{saving=false;}
  }
  async function saveActive(as,overwrite){
    changed();
    const s=active.session.state();
    if((as||!s.connected)&&!canPick('Save'))return saveCopy(s);
    let handle=null,baseline=null,unavailable=false;
    if(as||!s.connected){
      picking=true;
      try{handle=await window.showSaveFilePicker({suggestedName:s.name.endsWith('.json')?s.name:'diagram.mermaid-project.json',types:fileTypes});baseline=await(await handle.getFile()).text();}
      catch(err){if(err.name==='AbortError')return false;if(fallback(err))unavailable=true;else{api.error(err);return false;}}
      finally{picking=false;}
      if(unavailable){changed();return saveCopy(active.session.state(),true);}
    }
    // Include edits made while the chooser was open. Keep editing enabled while
    // the write runs; a later edit remains dirty until its own write succeeds.
    if(handle)for(const t of tabs){
      const existing=t.session.state().handle;if(t===active||!existing)continue;
      if(existing===handle||await existing.isSameEntry?.(handle)){api.error(new Error('That file is already open in another diagram tab. Choose a different name or save from that tab.'));return false;}
    }
    changed();const ok=await active.session.save({handle,baseline,overwrite});if(ok){const saved=active.session.state();recentFiles.remember({handle:saved.handle,name:saved.name,content:saved.text});active.lastError=null;api.status(active.session.state().dirty?'File saved. Newer changes are waiting to save.':'Project saved to its working file.');render();}return ok;
  }
  function downloadCopy(){if(!api.prepare())return;changed();const s=active.session.state();api.download(new Blob([snapshot()],{type:'application/json'}),s.name.endsWith('.json')?s.name:'diagram.mermaid-project.json');api.status('Project copy downloaded. Working file and unsaved changes retained.');}
  async function toggleAutosave(){
    if(!api.prepare())return;changed();const t=active,s=t.session.state(),enabled=!s.autosave;
    const stored=writeAutosavePreference(preferenceStorage,enabled);
    for(const doc of tabs)doc.session.setAutosave(enabled);
    if(enabled&&s.connected&&s.handle.queryPermission){
      t.session.stop();
      try{
        let granted=await s.handle.queryPermission({mode:'readwrite'});
        if(granted!=='granted')granted=await s.handle.requestPermission({mode:'readwrite'});
        if(granted!=='granted')throw new Error('Write access was not granted. Use Save to reconnect.');
        if(tabs.includes(t)&&t.session.state().generation===s.generation&&t.session.state().autosave)t.session.setAutosave(true);
      }catch(err){
        if(tabs.includes(t)&&t.session.state().generation===s.generation&&t.session.state().autosave){t.lastError=err;t.session.pause('permission');if(t===active)api.error(err);}
      }
    }
    if(!stored&&t===active)api.status('Autosave preference applies to this session; browser storage is unavailable.');
  }
  window.addEventListener('storage',event=>{if(event.key===AUTOSAVE_PREFERENCE)for(const t of tabs)t.session.setAutosave(event.newValue==='true');});
  async function settle(){api.lock(true,'Finishing file save…');try{await active.session.settle();}finally{api.lock(false);}}
  async function load(file,handle=null,{replace=false,remote=false,source=null,beforeLoad=null,draft=null,recoveryName=null,forceNew=false,throwErrors=false,signal,fromBatch=false,onRepair}={}){
    // Review, toolbar and example import all share a single transition lock.
    // The model is assigned to the candidate tab before parsing so a failed
    // import can roll back without touching the old tab's document or history.
    if(picking||switching||batchOpening&&!fromBatch||saving||closing||!api.prepare())return false;
    const original=active;let candidate=null,success=false;
    stash();switching=true;
    try{
      if(handle&&!replace)for(const t of tabs){
        const existing=t.session.state().handle;if(!existing)continue;
        if(existing===handle||await existing.isSameEntry?.(handle)){
          switching=false;activate(t);reportActiveTab();focusTab(t);return true;
        }
      }
      if(replace)await settle();
      if(/\.imagined\.json$/i.test(file.name)&&file.size>MAX_DRAWING_BYTES)throw new Error('Imagined layouts must be 512 KiB or smaller.');
      let raw;api.lock(true,'Reading project…');try{raw=await file.text();}finally{api.lock(false);}
      beforeLoad?.();
      const json=/\.json$/i.test(file.name);
      let portable=null,portableName=null;
      if(json){
        const mustBePortable=/\.imagined\.json$/i.test(file.name),data=mustBePortable?parseDrawingJSON(raw):JSON.parse(raw);
        if(mustBePortable||data?.format===DRAWING_FORMAT){
          if(replace)throw new Error('Use Open to import an Imagined Layout without replacing this working file.');
          const envelope=mustBePortable?data:parseDrawingJSON(raw),lookup=token=>revisions.get(token);
          try{portable=openDrawingEnvelope(envelope,lookup,{repairRouteEnds:true});}
          catch(err){
            if(!(err instanceof InvalidImaginedRoutes)||beforeLoad||signal)throw err;
            if(fromBatch)throw new Error(err.routes.length+' invalid connector route'+(err.routes.length===1?'':'s')+'; open this file on its own to review and reroute');
            const n=err.routes.length,details=err.routes.map(({id,source,target})=>id+' · '+source+' → '+target);
            const answer=await ask('Connector routes need attention',
              n+' connector route'+(n===1?' is':'s are')+' invalid. Studio can route only these connectors automatically and open an editable copy. The original file and node positions stay unchanged.',
              [['reroute','Reroute and open copy'],['cancel','Cancel']],details);
            if(answer!=='reroute'){api.status('Open cancelled. The current diagram is unchanged.');return false;}
            portable=openDrawingEnvelope(envelope,lookup,{repairRouteEnds:true,rerouteInvalidPaths:true});
          }
          portableName=imaginedFilename(portable.title);
          raw=JSON.stringify(portable.model);handle=null;remote=forceNew=true;source={kind:'imagined',title:portable.title};
        }else validateModel(data);
      }
      const reusable=active.origin.kind==='new'&&!active.session.state().dirty&&api.sourceDraft()===null&&api.isPristine();
      if(!replace&&(forceNew||!reusable)){candidate=makeTab();tabs.push(candidate);active=candidate;api.activate(null);}
      const ok=await api.load(raw,json,{preserveLayout:remote,signal});
      if(!ok)return false;
      if(typeof draft==='string')api.restoreDraft(draft);
      if(portable)api.fit();
      const content=snapshot(),baseline=json?raw:null;
      active.origin={...(source||{kind:json?'copy':'mermaid'}),...(json?{}:{initialKey:projectContentKey(content)})};
      active.session.setDocument({content,handle:json?handle:null,baseline,filename:portableName||recoveryName|| (json?file.name:file.name.replace(/\.(?:mermaid|mmd|txt)$/i,'.mermaid-project.json')),saved:active.origin.kind==='example'||!['recovery','imagined'].includes(active.origin.kind)&&json&&JSON.stringify(validateModel(JSON.parse(raw)))===JSON.stringify(api.snapshot())});
      if(active.origin.kind!=='imagined')recentFiles.remember({handle,name:file.name,content:raw});
      active.lastError=null;active.recoveryKey='';api.newIdentity();success=true;
      if(portable?.repairedEnds)onRepair?.(portable.repairedEnds);
      api.status((portable?.unlinked?'Opened a new tab. The original was not available here, so names remain as returned.':active.origin.kind==='imagined'?'Agent-authored diagram opened in a new tab. Save to keep your own copy.':active.origin.kind==='example'?'Example opened as an editable copy. Save creates a local project.':active.origin.kind==='git'?'Imported from GitHub. Save creates a local copy; it does not update GitHub.':json?(active.session.state().dirty?'Project opened. Labels were fitted and the 24-unit gap checked; save to retain the adjustments.':active.session.state().connected?'Project opened with its working file connected.':supported()?'Project opened as a copy. Use Save to choose its working file.':'Project opened. This browser uses downloaded copies.'):'Mermaid imported. Save creates an editable JSON project.')+repairNotice(portable?.repairedEnds)+(portable?.reroutedIds?.length?` Automatically routed ${portable.reroutedIds.length} connector${portable.reroutedIds.length===1?'':'s'}.`:''));return true;
    }catch(err){if(beforeLoad||throwErrors)throw err;api.error(err);return false;}
    finally{
      if(candidate&&!success){tabs.splice(tabs.indexOf(candidate),1);candidate.session.stop();active=original;api.activate(original.app,{clearError:false});}
      switching=false;changed();render();api.update();
      if(success&&candidate)tabElements.get(active.id)?.button.scrollIntoView({block:'nearest',inline:'nearest'});
      if(replace&&active.session.state().autosave)active.session.setAutosave(true);
    }
  }
  const imaginedFilename=title=>title.replace(/[<>:\x22/\\|?*]/g,'-')+'.mermaid-project.json';
  function rememberRevision(token,mapping){
    revisions.set(token,mapping);
    while(revisions.size>6)revisions.delete(revisions.keys().next().value);
  }
  function openImagined(title,model,options){
    return load({name:imaginedFilename(title),text:()=>JSON.stringify(model)},null,
      {...options,forceNew:true,remote:true,source:{kind:'imagined',title}});
  }
  function importGitHub(result,{signal,beforeLoad}={}){
    if(result.kind!=='file')throw new Error('Choose a specific GitHub diagram file.');
    if(result.format==='json')validateModel(JSON.parse(result.source));
    return load({name:result.name,text:async()=>result.source},null,{remote:true,source:{kind:'git'},beforeLoad,signal});
  }
  const githubDialog=$('github-dialog');
  const githubUI=githubDialog&&createGitHubImportDialog({dialog:githubDialog,openFile:async result=>{try{await importGitHub(result);}catch(err){api.error(err);}}});
  function showGitHub(){if(canChange())githubUI?.show();}
  function fallbackOpen(){$('file-input').click();}
  async function openSelection(entries){
    if(!entries.length||!canChange())return;
    if(entries.length===1&&!zipFilename(entries[0].name))return load(entries[0].file||await entries[0].handle.getFile(),entries[0].handle);
    if(entries.length>MAX_BATCH_ITEMS){api.error(new Error('Select no more than 16 files at once.'));return;}
    batchOpening=true;const pending=[],skipped=[];let opened=0,bytes=0,repairedEnds=0;
    try{
      api.lock(true,'Reading selected diagrams…');
      try{
        function enqueue(file,handle){
          if(!diagramFilename(file.name)||!file.size||file.size>MAX_DIAGRAM_BYTES){
            skipped.push(`${file.name} (unsupported, empty or over 4 MiB)`);return;
          }
          bytes+=file.size;
          if(pending.length>=MAX_BATCH_ITEMS||bytes>16*1024*1024)throw new Error('Open up to 16 diagrams and 16 MiB of diagram data at a time.');
          pending.push({file,handle});
        }
        for(const {file:copy,handle,name} of entries){
          let file;try{file=copy||await handle.getFile();}catch{skipped.push(`${name} (could not read)`);continue;}
          if(!zipFilename(file.name)){enqueue(file,handle);continue;}
          let result;
          try{result=await readDiagramZip(file);}catch(err){skipped.push(`${file.name}: ${err.message}`);continue;}
          if(!result.files.length&&!result.skipped.length)skipped.push(`${file.name} (no supported diagrams)`);
          for(const item of result.skipped)skipped.push(`${item} (skipped in ${file.name})`);
          for(const child of result.files)enqueue(child,null);
        }
      }finally{api.lock(false);}
      for(const {file,handle} of pending){
        try{if(await load(file,handle,{forceNew:true,fromBatch:true,throwErrors:true,onRepair:n=>repairedEnds+=n}))opened++;else skipped.push(`${file.name} (not a valid diagram)`);}
        catch(err){skipped.push(`${file.name} (${err.message||'not a valid diagram'})`);}
      }
      const summary=opened?`Opened ${opened} diagram${opened===1?'':'s'} in tabs.`:'No diagrams were opened.';
      if(skipped.length)api.error(new Error(`${summary} Skipped ${skipped.length}: ${skipped.slice(0,4).join('; ')}${skipped.length>4?`; and ${skipped.length-4} more`:''}.`));
      api.status(summary+repairNotice(repairedEnds)+(skipped.length?` ${skipped.length} skipped.`:''));
    }catch(err){api.error(err);}
    finally{batchOpening=false;render();api.update();}
  }
  async function open(){
    if(!canChange())return;
    if(!canPick('Open')){fallbackOpen();return;}
    picking=true;let handles;
    try{handles=await window.showOpenFilePicker({multiple:true,types:[{description:'Diagrams and ZIP archives',accept:{'application/json':['.json'],'text/plain':['.mmd','.mermaid','.txt'],'application/zip':['.zip']}}]});}
    catch(err){if(fallback(err)){api.status('The file picker was blocked. Open a copy here, or click Open again to retry connecting the original file.');fallbackOpen();}else if(err.name!=='AbortError')api.error(err);return;}
    finally{picking=false;}
    try{await openSelection(handles.map(handle=>({handle,name:handle.name})));}catch(err){api.error(err);}
  }
  function newDiagram(){
    if(!canChange())return;
    stash();switching=true;
    try{blankTabAfterClose();api.status('New diagram tab. Add nodes and zones, or paste Mermaid.');}
    finally{switching=false;changed();render();api.update();focusTab(active);}
  }
  async function reload(){
    if(!active.session.state().handle||!canChange())return;
    const answer=await ask('Reload changed file','Reload the disk file and discard your current diagram edits?',[['reload','Reload file'],['cancel','Cancel']]);
    if(answer!=='reload')return;const handle=active.session.state().handle;await load({name:handle.name,text:async()=>await (await handle.getFile()).text()},handle,{replace:true});
  }
  async function restore(){
    if(!recovery||!canChange())return;const record=recovery;
    const ok=await load({name:record.filename?.endsWith('.json')?record.filename:'Recovered diagram.mermaid-project.json',text:async()=>record.content},null,{remote:true,source:{kind:'recovery'},draft:record.sourceDraft,recoveryName:record.filename||'Untitled'});
    if(!ok)return;
    if(rootStore.owns(record,{scope:tabId}))rootStore.remove(record);
    recovery=recoveryCandidate(true);active.recoveryKey='';recover();render();api.status('Browser recovery restored. Use Save to choose or reconnect the working file.');
  }
  async function openRecent(record){
    if(!canChange())return;
    let file;
    try{
      if(record.handle){
        picking=true;
        if(record.handle.queryPermission){let granted=await record.handle.queryPermission({mode:'read'});if(granted!=='granted')granted=await record.handle.requestPermission({mode:'read'});if(granted!=='granted')throw new Error('Access to this recent file was not granted. Open it with the file picker to reconnect.');}
        file=await record.handle.getFile();
      }else file={name:record.name,text:async()=>record.content};
    }catch(err){api.error(new Error(err.name==='NotFoundError'?'This recent file was moved or deleted. Use Open to find it again.':err.message));return;}
    finally{picking=false;}
    await load(file,record.handle||null);
  }
  async function showRecent(){
    if(picking||switching||batchOpening)return;await recentFiles.refresh();
    const dialog=$('file-dialog'),list=$('file-dialog-list'),actions=$('file-dialog-actions');
    if(dialog.open)return;
    $('file-dialog-title').textContent='Recent files';$('file-dialog-message').textContent='Choose a file to open. Browser copies reopen the last imported copy.';
    list.hidden=false;list.replaceChildren();actions.replaceChildren();
    const close=()=>dialog.close();
    const records=recentFiles.list();
    for(const record of records){const row=document.createElement('div');row.className='recent-file-row';const choose=document.createElement('button');choose.className='recent-file';choose.setAttribute('aria-label',`Open ${record.name}`);const name=document.createElement('strong'),detail=document.createElement('span');name.textContent=record.name;detail.textContent=record.handle?'Local file':'Browser copy';choose.append(name,detail);choose.addEventListener('click',()=>{close();openRecent(record);});const remove=document.createElement('button');remove.textContent='×';remove.setAttribute('aria-label',`Remove ${record.name} from recent files`);remove.addEventListener('click',async()=>{await recentFiles.remove(record.id);row.remove();if(!list.children.length)list.textContent='No recent files yet.';});row.append(choose,remove);list.append(row);}
    if(!records.length)list.textContent='No recent files yet.';
    const done=document.createElement('button');done.textContent='Close';done.addEventListener('click',close);actions.append(done);
    dialog.showModal();(list.querySelector('button')||done).focus();
  }
  $('file-input').addEventListener('change',event=>{const files=Array.from(event.target.files||[]);event.target.value='';void openSelection(files.map(file=>({file,name:file.name}))).catch(api.error);});
  window.addEventListener('beforeunload',event=>{if(!started)return;changed();recover();if(tabs.some(t=>t.session.state().dirty||(t===active?api.sourceDraft():t.draft)!==null)){event.preventDefault();event.returnValue='';}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){changed();recover();}});
  // Inactive tabs already hold the most recent validated canvas saved by stash().
  // Read those snapshots without activating a tab or touching its file handle.
  function comparisonTabs(){
    return tabs.flatMap((t,i)=>{
      if(t===active)return [];
      const state=t.session.state(),draft=t.draft!==null;
      const title=describeDocument(state,t.origin,draft).title;
      return [{label:title+' · Tab '+(i+1)+(draft?' · Source draft not applied':state.dirty?' · Unsaved edits':''),text:state.text}];
    });
  }
  function deckTabs(){
    return tabs.map(t=>{
      const state=t.session.state(),current=t===active,draft=(current?api.sourceDraft():t.draft)!==null;
      const model=JSON.parse(current?snapshot():state.text);
      return {id:t.id,title:describeDocument(state,t.origin,draft).title,model,
        active:current,draft,dirty:state.dirty,empty:!model.nodes.length&&!model.zones.length};
    });
  }
  return{changed,render,load,comparisonTabs,deckTabs,state:()=>({...active.session.state(),supported:supported(),hasRecovery}),save,open,newDiagram,downloadCopy,toggleAutosave,showRecent,showGitHub,importGitHub,openImagined,rememberRevision,
    start(){active.session.setDocument({content:snapshot(),saved:true});started=true;render();},
    showRecovery(){try{recovery=recoveryCandidate();if(!recovery)api.status('No browser recovery copy is available.');noticeKey='';render();if(recovery&&!active.session.state().paused)expandNotice(true,true);}catch{api.status('Browser recovery is unavailable in this browser.');}},
    dialogOpen:()=>$('file-dialog').open||Boolean(githubUI?.isOpen())};
}
