import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGitHubLink,readGitHubDiagram} from '../github-import.mjs?v=editor-five-1';
import {createDiagramTools} from '../webmcp.mjs?v=editor-five-1';
import {emptyModel} from '../core.mjs?v=editor-five-1';

const blob='https://github.com/dave/studio/blob/main/maps/scene.mmd';
const dir='https://github.com/dave/studio/tree/main/maps';
const source='flowchart TD\n  A[Hello π] --> B[World]\n';
function file(path='maps/scene.mmd',text=source){
 const bytes=Buffer.from(text);
 return {type:'file',path,name:path.split('/').at(-1),sha:'1'.repeat(40),size:bytes.length,encoding:'base64',content:bytes.toString('base64')};
}
const json=(body,status=200)=>new Response(JSON.stringify(body),{status});
test('only canonical public GitHub names and read routes are accepted',()=>{
 const actual=parseGitHubLink(blob+'?plain=1#L20');
 assert.deepEqual(actual,{owner:'dave',repo:'studio',kind:'file',ref:'main',path:['maps','scene.mmd'],format:'mermaid'});
 assert.deepEqual(parseGitHubLink('https://github.com/dave/studio.git/').path,[]);
 assert.equal(parseGitHubLink('https://github.com/dave/studio/tree/feature%2Fcats/maps').ref,'feature/cats');
 for(const url of [
  'http://github.com/dave/studio','https://github.com.evil.test/dave/studio','https://github.com@other.test/dave/studio',
  'https://user@github.com/dave/studio','https://github.com:444/dave/studio','https://github.com/dave/studio/pull/1',
  'https://github.com/dave/studio/blob/main/maps/program.js','https://github.com/dave/studio/blob/main/maps%2Fscene.mmd',
  'https://github.com/dave/studio/blob/main/maps/%5cscene.mmd',
  'https://github.com/dave/studio/blob/main/maps/%00scene.mmd'
 ])assert.throws(()=>parseGitHubLink(url),url);
});
test('anonymous file fetch stays on GitHub, rejects redirects and decodes UTF-8',async()=>{
 let request;
 const result=await readGitHubDiagram(blob,{fetcher:async(...args)=>{request=args;return json(file());}});
 assert.equal(result.source,source);
 assert.equal(result.format,'mermaid');
 assert.equal(request[0],'https://api.github.com/repos/dave/studio/contents/maps/scene.mmd?ref=main');
 assert.equal(request[1].redirect,'error');
 assert.equal(request[1].credentials,'omit');
 assert.equal(request[1].referrerPolicy,'no-referrer');
 await assert.rejects(readGitHubDiagram(blob,{fetcher:async()=>new Response(null,{status:302,headers:{Location:'https://other.test/'}})}),/public file or folder/);
 await assert.rejects(readGitHubDiagram(blob,{fetcher:async()=>json({},404)}),/Private repos are not supported/);
 await assert.rejects(readGitHubDiagram(blob,{fetcher:async()=>json({},429)}),/anonymous/);
});
test('root resolves the default branch and folder lists only direct valid entries',async()=>{
 let calls=[];
 const result=await readGitHubDiagram('https://github.com/dave/studio',{fetcher:async url=>{
  calls.push(url);
  return calls.length===1?json({private:false,default_branch:'dev/stable'}):json([
   {type:'file',name:'Native project.json',path:'Native project.json',html_url:'https://other.test'},
   {type:'file',name:'other.bin',path:'other.bin'},
   {type:'dir',name:'maps',path:'maps'},
   {type:'file',name:'spoof.mmd',path:'another/place.mmd'},
   {type:'symlink',name:'symlink.mmd',path:'symlink.mmd'}
  ]);
 }});
 assert.deepEqual(calls,['https://api.github.com/repos/dave/studio','https://api.github.com/repos/dave/studio/contents?ref=dev%2Fstable']);
 assert.deepEqual(result.entries.map(x=>x.url),['https://github.com/dave/studio/tree/dev%2Fstable/maps','https://github.com/dave/studio/blob/dev%2Fstable/Native%20project.json']);
});
test('limits response and content sizes and rejects mismatched results and cancellation',async()=>{
 await assert.rejects(readGitHubDiagram(blob,{fetcher:async()=>json({...file(),size:1048577})}),/up to 1 MiB/);
 await assert.rejects(readGitHubDiagram(blob,{fetcher:async()=>json({...file(),size:1})}),/advertised size/);
 await assert.rejects(readGitHubDiagram(blob,{fetcher:async()=>json(file('other.mmd'))}),/readable diagram file/);
 await assert.rejects(readGitHubDiagram(dir,{fetcher:async()=>json(file())}),/folder/);
 await assert.rejects(readGitHubDiagram(dir,{fetcher:async()=>new Response('X'.repeat(1700001))}),/too large/);
 const abort=new AbortController();abort.abort();let started=false;
 await assert.rejects(readGitHubDiagram(blob,{signal:abort.signal,fetcher:async()=>{started=true;return json(file());}}),/cancelled/);
 assert.equal(started,false);
});
test('WebMCP inspect is read-only and open rejects stale, dirty and cancelled actions',async()=>{
 let revision=7,dirty=false,blocked=null,fetches=0,opened=0,dropStale=false,dropAtLoad=false;
 const host={
  read:()=>({model:emptyModel(),revision,selection:new Set(),file:{dirty},blocked}),
  fetchGitHub:async()=>{fetches++;if(dropStale)revision++;return json(file());},
  importGitHub:async(result,{beforeLoad})=>{if(dropAtLoad)dirty=true;beforeLoad();assert.equal(result.source,source);opened++;revision++;return true;}
 };
 const tools=createDiagramTools(host);
 const inspect=tools.find(t=>t.name==='inspect_github_diagram'),open=tools.find(t=>t.name==='open_github_diagram');
 assert.equal(inspect.annotations.readOnlyHint,true);
 const observed=await inspect.execute({url:blob});assert.equal(observed.name,'scene.mmd');assert(!('source' in observed));assert.equal(opened,0);
 await assert.rejects(open.execute({url:blob,expectedRevision:6}),/Stale/);
 dirty=true;await assert.rejects(open.execute({url:blob,expectedRevision:7}),/unsaved/);dirty=false;
 blocked='Apply your draft';await assert.rejects(open.execute({url:blob,expectedRevision:7}),/draft/);blocked=null;
 assert.equal(fetches,1);
 dropStale=true;await assert.rejects(open.execute({url:blob,expectedRevision:7}),/Stale/);dropStale=false;
 dropAtLoad=true;await assert.rejects(open.execute({url:blob,expectedRevision:8}),/unsaved/);dropAtLoad=false;dirty=false;
 assert.equal(opened,0);assert.equal((await open.execute({url:blob,expectedRevision:8})).revision,9);assert.equal(opened,1);
});
