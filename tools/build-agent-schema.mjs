import {writeFile} from 'node:fs/promises';
import {imaginedDiagramSchema,imaginedTitleSchema} from '../imagined-diagram.mjs';
import {DRAWING_FORMAT} from '../drawing-skill.mjs';

export function browserDrawingSchema({standalone=false}={}){
  const diagram=structuredClone(imaginedDiagramSchema);
  const edge=diagram.properties.connections.items;
  if(!standalone){
    edge.required=edge.required.filter(k=>k!=='points');
    edge.properties.bends={...structuredClone(edge.properties.points),minItems:0,maxItems:30,description:'Interior orthogonal waypoints only. The browser supplies the side midpoints.'};
    edge.not={required:['points','bends']};
  }
  return {
    $schema:'https://json-schema.org/draft/2020-12/schema',
    title:standalone?'Diagram Studio standalone drawing':'Diagram Studio browser drawing',
    description:standalone?'Standalone .imagined.json file: include exact points for every connection.':'Submit to agent.html or the Imagine browser panel. For a portable file, supply exact points for all edges.',
    type:'object',additionalProperties:false,required:['format','version','title','diagram'],
    properties:{
      format:{const:DRAWING_FORMAT},version:{const:1},title:imaginedTitleSchema,
      revision:{type:'string',maxLength:100,pattern:'^[-A-Za-z0-9]+$'},
      diagram
    }
  };
}
if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1]){
  await writeFile(new URL('../imagined-layout.schema.json',import.meta.url),JSON.stringify(browserDrawingSchema(),null,2)+'\n');
  await writeFile(new URL('../standalone-layout.schema.json',import.meta.url),JSON.stringify(browserDrawingSchema({standalone:true}),null,2)+'\n');
}
