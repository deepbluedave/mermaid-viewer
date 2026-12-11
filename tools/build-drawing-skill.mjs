import {writeFile} from 'node:fs/promises';
import {browserFreeDrawingGuide,repoDrawingSkill,openDrawingEnvelope} from '../drawing-skill.mjs';

import {agentExample} from '../agent-examples.mjs';
import {expandImagineShortcuts,formatImagineJSON} from '../imagine-entry.mjs';

const ids=['starter','label-icons','canvas-text','icon-turn','decision','floor'];
const examples=ids.map(id=>{
  const file=expandImagineShortcuts(agentExample(id));
  openDrawingEnvelope(file);
  return [new URL('../diagrams/examples/agent-'+id+'.imagined.json',import.meta.url),formatImagineJSON(file)+'\n'];
});
await Promise.all([
  ...examples.map(([path,content])=>writeFile(path,content)),
  writeFile(new URL('../.agents/skills/studio-imagined-drawing/SKILL.md',import.meta.url),repoDrawingSkill()),
  writeFile(new URL('../agent.md',import.meta.url),browserFreeDrawingGuide())
]);
