import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {iconPacks,loadIconPack,ensureIconPacks,iconData,iconBody,iconCatalog,searchIcons,mermaidIconPacks,needsIconPack} from '../icons.mjs?v=editor-five-1';
import {emptyModel,validateModel,toMermaid,ensureLabelFit,resizeNode,moveSelection,NODE_GAP,nodeMetrics} from '../core.mjs?v=editor-five-1';

const root=new URL('../',import.meta.url),calls=[];
globalThis.fetch=async url=>{assert.equal(url.protocol,'file:');assert(url.pathname.startsWith(new URL('vendor/icons/',root).pathname));calls.push(url.pathname);return new Response(await readFile(url),{headers:{'Content-Type':'application/json'}});};
const samples=['tabler:ai-agent','lucide:bot','carbon:ai-agent-invocation','ph:robot-duotone','fluent-color:agents-24','logos:redis'];
test('all six full packs have pinned data, catalog entries, license files and verified hashes',async()=>{
 const manifest=JSON.parse(await readFile(new URL('vendor/icons/manifest.json',root))),catalog=await iconCatalog();
 assert.equal(manifest.length,6);assert.equal(catalog.length,7);
 for(const entry of manifest){const bytes=await readFile(new URL(`vendor/icons/${entry.prefix}.json`,root)),data=JSON.parse(bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256);assert.equal(catalog.find(p=>p.prefix===entry.prefix).names.length,Object.keys(data.icons).length+Object.keys(data.aliases||{}).length);assert((await readFile(new URL(`vendor/icons/${entry.prefix}-LICENSE.txt`,root),'utf8')).length>500);}
});
test('known packs load from bundled files and concurrent requests share one read',async()=>{assert(needsIconPack('tabler:ai-agent'));const before=calls.length;const [a,b]=await Promise.all([loadIconPack('tabler'),loadIconPack('tabler')]);assert.equal(a,b);assert.equal(calls.length,before+1);assert(!needsIconPack('tabler:ai-agent'));assert.equal(await loadIconPack('missing'),null);});
test('each pack resolves a real glyph; built-in studio references still work',async()=>{await ensureIconPacks(samples);for(const ref of [...samples,'studio:agent']){const glyph=iconData(ref);assert(glyph.available,ref);const box=glyph.viewBox.split(' ').map(Number);assert.equal(box.length,4);assert(box.every(Number.isFinite)&&box[2]>0&&box[3]>0);assert(glyph.body.length>20);}});
test('wide logos retain their view box and coloured artwork retains its fills and gradients',async()=>{await loadIconPack('logos');const glyph=iconData('logos:google');const [,,width,height]=glyph.viewBox.split(' ').map(Number);assert(width>height*2,'wordmark aspect ratio');assert(/fill="#/.test(iconData('logos:redis').body),'brand palette');await loadIconPack('fluent-color');assert(/linearGradient/.test(iconData('fluent-color:agents-24').body),'Fluent gradients');});
test('repeated gradient icons receive unique IDs and all references stay internal',()=>{const a=iconBody('fluent-color:agents-24'),b=iconBody('fluent-color:agents-24');const ids=body=>[...body.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);assert(ids(a).length);assert(ids(a).every(id=>!ids(b).includes(id)));for(const body of [a,b])for(const [,id]of body.matchAll(/url\(#([^)]+)\)/g))assert(ids(body).includes(id));});
test('Iconify aliases use their inherited shapes and transformations',async()=>{const pack=await loadIconPack('tabler'),name=Object.keys(pack.aliases)[0];assert(iconData('tabler:'+name).available);assert(iconData('tabler:'+name).body.length);});
test('unknown names and object prototype names use a stable fallback without network requests',()=>{const before=calls.length;for(const ref of ['missing:robot','tabler:missing-icon-name','tabler:constructor','logos:__proto__'])assert(!iconData(ref).available);assert.equal(calls.length,before);});
test('search spans packs, uses multiple words and aliases, and filters a single pack',async()=>{const catalog=await iconCatalog();assert(searchIcons(catalog,'ai agent').items.some(i=>i.reference==='tabler:ai-agent'));assert(searchIcons(catalog,'robot','ph').items.every(i=>i.reference.startsWith('ph:')));assert(searchIcons(catalog,'human').items.some(i=>i.reference==='studio:human'));assert.equal(searchIcons(catalog,'xyz-no-such-icon').total,0);assert(searchIcons(catalog,'FLUENT agents').items.some(i=>i.reference==='fluent-color:agents-24'));});
test('pagination reaches every icon and initial browsing offers useful icons across all packs',async()=>{const catalog=await iconCatalog(),first=searchIcons(catalog,'','',0,96),second=searchIcons(catalog,'','',96,96);assert.equal(first.total,catalog.reduce((sum,p)=>sum+p.names.length,0));for(const pack of iconPacks)assert(first.items.some(i=>i.reference.startsWith(pack.prefix+':')));assert(!first.items.some(a=>second.items.some(b=>a.reference===b.reference)));assert.equal(searchIcons(catalog,'','logos',0,5000).items.length,catalog.find(p=>p.prefix==='logos').count);});
test('Mermaid uses the same seven local packs and loaders',async()=>{const registrations=mermaidIconPacks();assert.equal(registrations.length,7);assert(registrations.find(p=>p.name==='studio').icons);for(const entry of registrations.filter(p=>p.loader))assert.equal((await entry.loader()).prefix,entry.name);});
test('standard numeric icon names save, export and retain portable fallbacks',()=>{const model=emptyModel();model.nodes.push({id:'Brand',shape:'icon',icon:'logos:500px',label:'Brand',x:0,y:0,width:150,height:100,parentId:null});validateModel(model);const native=toMermaid(model),portable=toMermaid(model,{portable:true});assert(native.includes('icon: "logos:500px"'));assert(!portable.includes('@{'));assert(portable.includes('Brand["Brand"]'));assert(portable.includes('"icon":"logos:500px"'));});

const iconNode=(id,label,x=0,extra={})=>({id,label,x,y:0,width:120,height:90,parentId:null,shape:'icon',icon:'logos:aws-ec2',...extra});
test('AWS glyph nodes close the invisible horizontal gap without changing rectangle clearance',()=>{
 const model=emptyModel(),a=iconNode('A','EC2'),b=iconNode('B','S3',300);
 model.nodes=[a,b];resizeNode(a);resizeNode(b);
 assert.equal(a.width,56);assert.equal(b.width,56);
 moveSelection(model,new Set(['B']),-230,0,{spacing:true});
 assert.ok(Math.abs(b.x-a.x-a.width-NODE_GAP)<.001);
 assert.ok(Math.abs((b.x+b.width/2-24)-(a.x+a.width/2+24)-32)<.001);
 const rect={...a,shape:'rectangle'};assert.equal(nodeMetrics(rect).width,120);
});
test('compact icons respect captions, large glyphs and saved geometry',()=>{
 const model=emptyModel(),short=iconNode('A','EC2'),long=iconNode('B','Elastic Load Balancer'),large=iconNode('C','S3',400,{iconSize:104}),legacy=iconNode('D','EC2',600),manual=iconNode('E','S3',820,{manualSize:{width:160,height:110}});
 model.nodes=[short,long,large,legacy,manual];
 for(const n of [short,long,large,manual])resizeNode(n);
 assert.ok(long.width>short.width);assert.equal(large.width,112);
 assert.equal(manual.width,160);
 const saved=structuredClone(model);
 ensureLabelFit(model);assert.deepEqual(model,saved,'reopen keeps compact and deliberately wide nodes');
 legacy.iconSize=148;ensureLabelFit(model);
 assert.equal(legacy.width,156);assert.equal(legacy.height,190);
});

test('a label icon reserves space while the node stays rectangular and portable',()=>{
 const m=emptyModel(),n={id:'Repo',label:'GitHub repository',shape:'rounded',x:25,y:30,width:220,height:62,parentId:null,manualSize:{width:220,height:62}};
 m.nodes=[n];const original=nodeMetrics(n);
 n.labelIcon='logos:github-icon';
 validateModel(m);assert.equal(n.shape,'rounded');
 assert.deepEqual(nodeMetrics(n),original,'spacious box needs no geometry change');
 assert.match(toMermaid(m),/"labelIcon":"logos:github-icon"/);
 assert.doesNotMatch(toMermaid(m),/Repo@\{/);
 n.manualSize.width=105;n.width=105;assert.ok(nodeMetrics(n).lines.length>1,'label wraps beside icon');
 assert.throws(()=>validateModel({...m,nodes:[{...n,labelIcon:'https://example.test/a.svg'}]}),/label icon reference/);
});
