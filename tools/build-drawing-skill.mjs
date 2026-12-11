import {writeFile} from 'node:fs/promises';
import {repoDrawingSkill} from '../drawing-skill.mjs';
const location=new URL('../.agents/skills/studio-imagined-drawing/SKILL.md',import.meta.url);
await writeFile(location,repoDrawingSkill());
