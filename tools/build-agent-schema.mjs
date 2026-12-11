import {writeFile} from 'node:fs/promises';
import {imaginedDiagramSchema,imaginedTitleSchema} from '../imagined-diagram.mjs';
import {DRAWING_FORMAT} from '../drawing-skill.mjs';

export function standaloneDrawingSchema(){
  return {
    $schema:'https://json-schema.org/draft/2020-12/schema',
    title:'Diagram Studio standalone drawing',
    description:'Standalone .imagined.json file: include exact points for every connection.',
    type:'object',additionalProperties:false,required:['format','version','title','diagram'],
    properties:{
      format:{const:DRAWING_FORMAT},version:{const:1},title:imaginedTitleSchema,
      revision:{type:'string',maxLength:100,pattern:'^[-A-Za-z0-9]+$'},
      diagram:structuredClone(imaginedDiagramSchema)
    }
  };
}
if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1]){
  await writeFile(new URL('../standalone-layout.schema.json',import.meta.url),JSON.stringify(standaloneDrawingSchema(),null,2)+'\n');
}
