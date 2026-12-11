import {readFile,stat} from 'node:fs/promises';
import {MAX_DRAWING_BYTES,openDrawingEnvelope,parseDrawingJSON} from '../drawing-skill.mjs';

try{
  if(process.argv.length!==3)throw new Error('Usage: node tools/check-imagined-layout.mjs diagram.imagined.json');
  const file=process.argv[2];
  if((await stat(file)).size>MAX_DRAWING_BYTES)throw new Error('Imagined layouts must be 512 KiB or smaller.');
  const {title,model,unlinked}=openDrawingEnvelope(parseDrawingJSON(await readFile(file,'utf8')));
  console.log(`Valid Studio layout: ${title} (${model.nodes.length} nodes, ${model.zones.length} zones, ${model.edges.length} connections).`);
  if(unlinked)console.log('Revision token not resolved here; this file was checked as a standalone drawing.');
}catch(error){
  console.error(error.message);
  process.exitCode=1;
}
