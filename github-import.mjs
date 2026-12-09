// Browser-only, anonymous reads through the GitHub Contents API. Never follow
// response links or redirects; construct all endpoints from validated segments.
const SITE='https://github.com', API='https://api.github.com';
const MAX_BYTES=1024*1024, MAX_RESPONSE=1700000, MAX_LINK=2048, MAX_LIST=200;
const validRepo=value=>typeof value==='string'&&/^[A-Za-z0-9_.-]{1,100}$/.test(value)&&!['.','..'].includes(value);
const validSegment=value=>typeof value==='string'&&value.length>0&&value.length<=255&&!['.','..'].includes(value)&&!/[\\/\u0000-\u001f\u007f]/.test(value);
const fmt=path=>/\.json$/i.test(path)?'json':/\.(?:mmd|mermaid)$/i.test(path)?'mermaid':null;
const encode=encodeURIComponent;
const friendlyLink=({owner,repo,ref,path,kind})=>[SITE,encode(owner),encode(repo),kind==='file'?'blob':'tree',encode(ref),...path.map(encode)].join('/');
function refName(value){
 if(typeof value!=='string'||!value.length||value.length>255||value.startsWith('-')||/[\u0000-\u0020\u007f~^:?*\[\\]/.test(value)||value.includes('..')||value.includes('@{')||value==='@'||value.endsWith('.')||value.split('/').some(part=>!validSegment(part)||part.startsWith('.')||part.endsWith('.lock')))throw new Error('This link contains an invalid Git ref.');
 return value;
}
export function parseGitHubLink(link){
 if(typeof link!=='string'||link.length>MAX_LINK||/[\\\u0000-\u001f\u007f]/.test(link)||!/^https:\/\/github\.com\//i.test(link.trim()))throw new Error('Paste an HTTPS link from github.com.');
 const url=new URL(link.trim());
 if(url.origin!==SITE||url.username||url.password||url.port)throw new Error('Only public github.com links are supported.');
 let parts;
 try{parts=url.pathname.slice(1).replace(/\/$/,'').split('/').map(decodeURIComponent);}
 catch{throw new Error('This GitHub link has invalid escaping.');}
 const [owner,repoLabel,kind,ref,...path]=parts,repo=repoLabel?.replace(/\.git$/i,'');
 if(!/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(owner)||!validRepo(repo)||!validRepo(repoLabel))throw new Error('Paste a GitHub repository, folder, or diagram file link.');
 if(parts.length===2)return {owner,repo,ref:null,path:[],kind:'folder'};
 if(!['tree','blob'].includes(kind)||!ref||!path.every(validSegment)||(kind==='blob'&&!path.length))throw new Error('Use a GitHub repository, tree, or blob link.');
 const format=kind==='blob'?fmt(path.at(-1)):null;
 if(kind==='blob'&&!format)throw new Error('Choose a .mmd, .mermaid, or Studio .json project file.');
 return {owner,repo,ref:refName(ref),path,kind:kind==='blob'?'file':'folder',format};
}
function checkCancelled(signal){if(signal?.aborted)throw new Error('GitHub read cancelled. No edits applied.');}
async function readJSON(response,signal){
 if(!response.body?.getReader)throw new Error('This browser cannot read the GitHub response safely.');
 const declared=Number(response.headers.get('content-length'));
 if(declared>MAX_RESPONSE){await response.body.cancel().catch(()=>{});throw new Error('The GitHub response is too large. Choose a smaller file or folder.');}
 const reader=response.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});let length=0,result='';
 try{
  for(;;){checkCancelled(signal);const {value,done}=await reader.read();if(done)break;length+=value.byteLength;if(length>MAX_RESPONSE)throw new Error('The GitHub response is too large. Choose a smaller file or folder.');result+=decoder.decode(value,{stream:true});}
  result+=decoder.decode();return JSON.parse(result);
 }catch(error){await reader.cancel().catch(()=>{});throw error;}finally{reader.releaseLock();}
}
async function github(path,{fetcher,signal}){
 checkCancelled(signal);let response;
 try{response=await fetcher(API+path,{method:'GET',headers:{Accept:'application/vnd.github+json'},credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal});}
 catch{checkCancelled(signal);throw new Error('Could not reach GitHub. Confirm the link points to a public repository.');}
 if(response.status===404)throw new Error('GitHub did not find this public repo, ref or path. Private repos are not supported. For a branch name with slashes, use a commit permalink or encode the slashes as %2F.');
 if([403,429].includes(response.status))throw new Error('GitHub is limiting anonymous requests. Try again later or open a local copy.');
 if(!response.ok||response.redirected)throw new Error('GitHub did not return a public file or folder.');
 return readJSON(response,signal);
}
function safeEntry(item,target){
 if(!item||!validSegment(item.name)||(!['dir','file'].includes(item.type)))return null;
 const path=[...target.path,item.name],kind=item.type==='dir'?'folder':'file',format=kind==='file'?fmt(item.name):null;
 if(item.path!==path.join('/')||(kind==='file'&&!format))return null;
 return {name:item.name,kind,format,path:item.path,url:friendlyLink({...target,path,kind})};
}
async function retrieve(link,{fetcher,signal}){
 const target=parseGitHubLink(link),repoPath='/repos/'+encode(target.owner)+'/'+encode(target.repo);
 if(target.ref===null){const repo=await github(repoPath,{fetcher,signal});if(!repo||repo.private!==false)throw new Error('Only public GitHub repositories are supported.');target.ref=refName(repo.default_branch);}
 const path='/contents'+(target.path.length?'/'+target.path.map(encode).join('/'):'');
 const value=await github(repoPath+path+'?ref='+encode(target.ref),{fetcher,signal});
 checkCancelled(signal);
 if(target.kind==='folder'){
  if(!Array.isArray(value))throw new Error('This GitHub link does not point to a folder.');
  const available=value.map(item=>safeEntry(item,target)).filter(Boolean).sort((a,b)=>a.kind===b.kind?a.name.localeCompare(b.name):a.kind==='folder'?-1:1);
  return {kind:'folder',name:target.path.at(-1)||target.repo,path:target.path.join('/'),url:friendlyLink(target),entries:available.slice(0,MAX_LIST),truncated:value.length>=1000||available.length>MAX_LIST};
 }
 if(value?.type!=='file'||value.path!==target.path.join('/')||value.name!==target.path.at(-1)||!/^[a-f\d]{40}$/i.test(value.sha||''))throw new Error('This GitHub link does not point to a readable diagram file.');
 if(!Number.isInteger(value.size)||value.size<1||value.size>MAX_BYTES||value.encoding!=='base64'||typeof value.content!=='string')throw new Error('Choose a non-empty GitHub diagram file up to 1 MiB.');
 const base64=value.content.replace(/[\r\n]/g,'');
 if(base64.length!==4*Math.ceil(value.size/3))throw new Error('The GitHub file did not match its advertised size.');
 let source;
 try{const bytes=Uint8Array.from(atob(base64),character=>character.charCodeAt(0));if(bytes.length!==value.size)throw new Error();source=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
 catch{throw new Error('The GitHub file is not valid UTF-8 text.');}
 return {kind:'file',format:target.format,name:value.name,path:value.path,url:friendlyLink(target),sha:value.sha,bytes:value.size,source};
}
export async function readGitHubDiagram(link,{fetcher=globalThis.fetch,signal}={}){
 const controller=new AbortController();
 const abort=()=>controller.abort();
 if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
 const timeout=setTimeout(abort,12000);
 try{return await retrieve(link,{fetcher,signal:controller.signal});}
 catch(error){if(controller.signal.aborted&&!signal?.aborted)throw new Error('GitHub did not respond in time. Try again.');throw error;}
 finally{clearTimeout(timeout);signal?.removeEventListener('abort',abort);}
}
export function describeGitHubResult(result){
 if(result.kind!=='file')return result;
 const {source,...info}=result;
 return info;
}
