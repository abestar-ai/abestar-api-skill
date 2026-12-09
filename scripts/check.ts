/** 擋合併的硬檢查。掃的是會交給使用者的內容，scripts、tests、evals 不算。 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { generateAgents } from './lib/agents.ts';
import { checkEntrySize, checkInternalInfo, checkLinks, checkSecrets, checkVersion, type RepoFile } from './lib/checks.ts';

const SKILL = 'skills/abestar-api';
const SHIPPED = [SKILL, 'README.md', 'CHANGELOG.md', 'LICENSE', 'install.sh', 'commands', '.claude-plugin'];

const read = (p: string) => readFileSync(p, 'utf8');

function walk(path: string): string[] {
    if (!existsSync(path)) return [];
    if (!statSync(path).isDirectory()) return [path];
    return readdirSync(path).filter((n) => n !== 'node_modules' && n !== '__pycache__').flatMap((n) => walk(join(path, n)));
}

/** 清單本身就是要隱藏的字串，所以不進 repo：本機放 .internal-patterns，CI 放 secret */
function internalPatterns(): RegExp[] {
    const raw = process.env.INTERNAL_SCAN_PATTERNS ?? (existsSync('.internal-patterns') ? read('.internal-patterns') : '');
    const patterns = raw.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => new RegExp(l, 'i'));
    if (patterns.length === 0) {
        console.error('✖ 缺內部資訊掃描清單：設定 INTERNAL_SCAN_PATTERNS 或 .internal-patterns');
        process.exit(1);
    }
    return patterns;
}

const files: RepoFile[] = SHIPPED.flatMap(walk).map((path) => ({ path, text: read(path) }));

function checkGenerated(): string[] {
    const source = JSON.parse(read(`${SKILL}/references/source.json`)) as { files: Record<string, string> };
    const refs = Object.entries(source.files)
        .filter(([name, hash]) => createHash('sha256').update(read(`${SKILL}/references/${name}`)).digest('hex') !== hash)
        .map(([name]) => `${SKILL}/references/${name} 被手改過，要用同步腳本更新`);
    return [...refs, ...(read(`${SKILL}/AGENTS.md`) === generateAgents(read(`${SKILL}/SKILL.md`)) ? [] : ['AGENTS.md 和 SKILL.md 不一致，執行 node scripts/gen-agents.ts'])];
}

const { version } = JSON.parse(read('package.json')) as { version: string };
const errors = [
    ...checkInternalInfo(files, internalPatterns()),
    ...checkSecrets(files),
    ...checkEntrySize(read(`${SKILL}/SKILL.md`)),
    ...checkLinks(files),
    ...checkVersion(version, read(`${SKILL}/SKILL.md`), read('CHANGELOG.md')),
    ...checkGenerated(),
];
for (const e of errors) console.error(`✖ ${e}`);
console.log(errors.length ? `${errors.length} 項檢查失敗` : '全部檢查通過');
process.exit(errors.length ? 1 : 0);
