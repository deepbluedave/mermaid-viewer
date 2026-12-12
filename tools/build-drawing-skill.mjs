import {writeFile} from 'node:fs/promises';
import {browserFreeDrawingExamples,browserFreeDrawingGuide,repoDrawingSkill} from '../drawing-skill.mjs';

await Promise.all([
  writeFile(new URL('../.agents/skills/studio-imagined-drawing/SKILL.md',import.meta.url),repoDrawingSkill()),
  writeFile(new URL('../agent.md',import.meta.url),browserFreeDrawingGuide()),
  writeFile(new URL('../agent-examples.md',import.meta.url),browserFreeDrawingExamples())
]);
