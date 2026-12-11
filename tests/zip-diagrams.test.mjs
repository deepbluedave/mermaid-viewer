import test from 'node:test';
import assert from 'node:assert/strict';
import {deflateRawSync} from 'node:zlib';
import {readDiagramZip,diagramFilename,zipFilename} from '../zip-diagrams.mjs';

function archive(entries) {
  const local=[],central=[];let at=0;
  for(const {name,text='abc',method=0,flags=0x800,checksum=0x352441c2,attrs=0,size} of entries){
    const fname=Buffer.from(name),plain=Buffer.from(text),data=method===8?deflateRawSync(plain):plain,header=Buffer.alloc(30),record=Buffer.alloc(46);
    header.writeUInt32LE(0x04034b50);header.writeUInt16LE(flags,6);header.writeUInt16LE(method,8);header.writeUInt32LE(checksum,14);header.writeUInt32LE(data.length,18);header.writeUInt32LE(size??plain.length,22);header.writeUInt16LE(fname.length,26);
    record.writeUInt32LE(0x02014b50);record.writeUInt16LE(flags,8);record.writeUInt16LE(method,10);record.writeUInt32LE(checksum,16);record.writeUInt32LE(data.length,20);record.writeUInt32LE(size??plain.length,24);record.writeUInt16LE(fname.length,28);record.writeUInt32LE(attrs,38);record.writeUInt32LE(at,42);
    local.push(header,fname,data);central.push(record,fname);at+=header.length+fname.length+data.length;
  }
  const dir=Buffer.concat(central),end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(dir.length,12);end.writeUInt32LE(at,16);
  return new Blob([...local,dir,end]);
}
test('reads stored, deflated, UTF-8 and nested folder diagrams in ZIP order',async()=>{
  const zip=archive([{name:'Folder/Résilience.mmd',method:8},{name:'Diagram.imagined.json'},{name:'Notes.md'},{name:'__MACOSX/._Diagram.mmd'}]);
  const result=await readDiagramZip(zip);
  assert.deepEqual(result.files.map(x=>x.name),['Résilience.mmd','Diagram.imagined.json']);
  assert.deepEqual(await Promise.all(result.files.map(x=>x.text())),['abc','abc']);
  assert.deepEqual(result.skipped,['Notes.md']);
  assert.equal(diagramFilename('x.ZIP'),false);
  assert.equal(zipFilename('Bundle.ZIP'),true);
});
test('ignores unsupported names, encrypted entries, links, CRC errors and oversize output',async()=>{
  const result=await readDiagramZip(archive([
    {name:'../travel.json'},{name:'/root.json'},{name:'link.json',attrs:0xa0000000},
    {name:'encrypted.json',flags:0x801},{name:'nested.zip'},{name:'bad-crc.mermaid',checksum:0},
    {name:'huge.mmd',size:5*1024*1024},{name:'invalid-size.mmd',method:8,size:2},{name:'good.txt'}
  ]));
  assert.deepEqual(result.files.map(x=>x.name),['good.txt']);
  assert.equal(result.skipped.length,8);
});
test('rejects corrupt archives, more than 16 diagrams and archives larger than 16 MiB',async()=>{
  await assert.rejects(readDiagramZip(new Blob(['not a zip'])),/directory/);
  await assert.rejects(readDiagramZip(archive(Array.from({length:17},(_,i)=>({name:i+'.mmd'})))),/16 supported/);
  await assert.rejects(readDiagramZip({size:16*1024*1024+1}),/16 MiB/);
});
