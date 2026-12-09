/** 從 Mono 的指定 ref 生成 skills/abestar-api/references/。用法：node scripts/sync-from-mono.ts --repo <mono> --ref <ref> */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { convertFragment } from './lib/convert.ts';

export const FRAGMENTS: Record<string, string> = {
    'conventions.md': 'CONVENTIONS.md',
    'errors.md': 'ERRORS.md',
    'translation.md': 'EP-TRANSLATION.md',
    'asr.md': 'EP-ASR.md',
    'dictionary.md': 'EP-DICTIONARY.md',
    'usage.md': 'EP-USAGE.md',
    'languages.md': 'APPENDIX-LANGUAGES.md',
};

const { values } = parseArgs({ options: { repo: { type: 'string' }, ref: { type: 'string' } } });
if (!values.repo || !values.ref) throw new Error('需要 --repo 與 --ref');
const { repo, ref } = values;
const git = (...args: string[]) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' });

const OUT = 'skills/abestar-api/references';
mkdirSync(OUT, { recursive: true });
const files: Record<string, string> = {};
for (const [name, fragment] of Object.entries(FRAGMENTS)) {
    const out = convertFragment(git('show', `${ref}:docs/references/API/ssot/${fragment}`));
    writeFileSync(`${OUT}/${name}`, out);
    files[name] = createHash('sha256').update(out).digest('hex');
}
const source = { ref, commit: git('rev-parse', ref).trim(), files };
writeFileSync(`${OUT}/source.json`, `${JSON.stringify(source, null, 2)}\n`);
console.log(`已同步 ${Object.keys(files).length} 份，來源 ${ref} ${source.commit.slice(0, 8)}`);
