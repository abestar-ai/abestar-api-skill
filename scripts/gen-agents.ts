import { readFileSync, writeFileSync } from 'node:fs';
import { generateAgents } from './lib/agents.ts';

const SKILL = 'skills/abestar-api';
writeFileSync(`${SKILL}/AGENTS.md`, generateAgents(readFileSync(`${SKILL}/SKILL.md`, 'utf8')));
