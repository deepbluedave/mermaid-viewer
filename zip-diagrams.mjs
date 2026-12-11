// Local-only, bounded ZIP reader. Only the file's central directory is indexed;
// individual diagram entries are streamed from their verified local records.
export const MAX_BATCH_ITEMS=16;
export const MAX_DIAGRAM_BYTES=4*1024*1024;
const MAX_ARCHIVE_BYTES=16*1024*1024,MAX_TOTAL_BYTES=16*1024*1024,MAX_DIRECTORY_ENTRIES=256,MAX_RATIO=400;
export const diagramFilename=name=>/\.(json|mmd|mermaid|txt)$/i.test(name);
export const zipFilename=name=>/\.zip$/i.test(name);
const decode=new TextDecoder('utf-8',{fatal:true}), filenameFallback=new TextDecoder('windows-1252');
const mask=0x800|0x8|0x6;
const fail=message=>{throw new Error(message);};
function directory(view){
  const {byteLength:n}=view,word=i=>view.getUint16(i,true),int=i=>view.getUint32(i,true);
  for(let i=n-22;i>=Math.max(0,n-65557);i--){
    if(int(i)!==0x06054b50||i+22+word(i+20)!==n)continue;
    if(word(i+4)||word(i+6)||word(i+8)!==word(i+10))fail('Multi-disk ZIP archives are not supported.');
    const count=word(i+10),start=int(i+16),size=int(i+12);
    if(count>MAX_DIRECTORY_ENTRIES||start+size!==i)fail('The ZIP directory is invalid or exceeds 256 entries.');
    return {count,start,end:i};
  }
  fail('The ZIP directory could not be read.');
}
const crcTable=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);return i;});
function crc32(bytes){let crc=0xffffffff;for(const b of bytes)crc=(crc>>>8)^crcTable[(crc^b)&255];return (crc^0xffffffff)>>>0;}
function safeEntryName(name){
  // Ignore OS sidecars and folders. No archive pathname becomes a disk path.
  if(name.endsWith('/')||name.startsWith('__MACOSX/'))return null;
  if(!name||/[\\\x00-\x1f\x7f]/.test(name)||/^[A-Za-z]:/.test(name)||name.split('/').some(p=>!p||p==='.'||p==='..'))return null;
  const basename=name.split('/').at(-1);
  return basename.length<=200&&!basename.startsWith('.')?basename:null;
}
async function bytesOf(view,entry,start) {
  const word=i=>view.getUint16(i,true),int=i=>view.getUint32(i,true);
  const {offset,flags,method,crc,size,compressed,filename}=entry;
  if(offset+30>start||int(offset)!==0x04034b50||word(offset+6)!==flags||word(offset+8)!==method)fail('Invalid ZIP entry header.');
  const length=word(offset+26),data=offset+30+length+word(offset+28);
  if(data>start||data+compressed>start||length!==filename.length)fail('Invalid ZIP entry offset.');
  const local=new Uint8Array(view.buffer,offset+30,length);
  if(local.some((b,i)=>b!==filename[i]))fail('ZIP entry name does not match its header.');
  if(!(flags&8)&&(int(offset+14)!==crc||int(offset+18)!==compressed||int(offset+22)!==size))fail('ZIP entry sizes do not match its header.');
  const stored=new Uint8Array(view.buffer,data,compressed);
  let result=stored;
  if(method===8){
    const reader=new Blob([stored]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    result=new Uint8Array(size);
    let at=0;
    try{
      for(;;){const {done,value}=await reader.read();if(done)break;if(at+value.byteLength>size)fail('ZIP entry exceeds its declared size.');result.set(value,at);at+=value.byteLength;}
      if(at!==size)fail('ZIP entry does not match its declared size.');
    }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  }
  if(result.byteLength!==size||crc32(result)!==crc)fail('ZIP entry checksum or size does not match.');
  return result;
}
export async function readDiagramZip(file){
  if(file.size>MAX_ARCHIVE_BYTES)fail('ZIP archives must be 16 MiB or smaller.');
  const buffer=await file.arrayBuffer();
  if(buffer.byteLength>MAX_ARCHIVE_BYTES)fail('ZIP archives must be 16 MiB or smaller.');
  const view=new DataView(buffer),word=i=>view.getUint16(i,true),int=i=>view.getUint32(i,true);
  const {count,start,end}=directory(view),candidates=[],skipped=[];
  let pos=start,total=0;
  for(let i=0;i<count;i++){
    if(pos+46>end||int(pos)!==0x02014b50)fail('The ZIP directory is invalid.');
    const length=word(pos+28),next=pos+46+length+word(pos+30)+word(pos+32);
    if(next>end||word(pos+34)!==0)fail('The ZIP directory is invalid.');
    const filename=new Uint8Array(buffer,pos+46,length),flags=word(pos+8),method=word(pos+10);
    let path;try{path=(flags&0x800?decode:filenameFallback).decode(filename);}catch{path='';}
    const name=safeEntryName(path),entry={name,filename,flags,method,crc:int(pos+16),compressed:int(pos+20),size:int(pos+24),offset:int(pos+42)};
    const attributes=int(pos+38),directoryEntry=path.endsWith('/')||(attributes&0x10),unixType=(attributes>>>28)&15;
    pos=next;
    if(directoryEntry||path.startsWith('__MACOSX/')||path.split('/').at(-1)==='.DS_Store')continue;
    if(!name||!diagramFilename(name)||[10,6,2].includes(unixType)){skipped.push(name||'Unsupported entry');continue;}
    if(flags&~mask||![0,8].includes(method)||!entry.size||entry.size>MAX_DIAGRAM_BYTES||!entry.compressed||entry.size>entry.compressed*MAX_RATIO){skipped.push(name);continue;}
    if(candidates.length>=MAX_BATCH_ITEMS)fail('A ZIP can contain up to 16 supported diagrams.');
    total+=entry.size;
    if(total>MAX_TOTAL_BYTES)fail('The diagrams in this ZIP exceed 16 MiB uncompressed.');
    candidates.push(entry);
  }
  if(pos!==end)fail('The ZIP directory has unexpected data.');
  const files=[];
  for(const entry of candidates){
    try{const bytes=await bytesOf(view,entry,start);files.push({name:entry.name,size:bytes.byteLength,text:async()=>decode.decode(bytes)});}
    catch{skipped.push(entry.name);}
  }
  return {files,skipped};
}
