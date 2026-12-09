import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateAgents } from '../scripts/lib/agents.ts';

const install = (dest: string, target: string, ...extra: string[]) =>
    execFileSync('bash', ['install.sh', '--target', target, '--dest', dest, ...extra], { encoding: 'utf8', env: { ...process.env, HOME: dest } });
const project = () => mkdtempSync(join(tmpdir(), 'install-'));
const count = (text: string, part: string) => text.split(part).length - 1;

test('claude：skill 與指令到位', () => {
    const d = project();
    install(d, 'claude');
    assert.ok(existsSync(join(d, '.claude/skills/abestar-api/SKILL.md')));
    assert.ok(existsSync(join(d, '.claude/skills/abestar-api/references/asr.md')));
    assert.ok(existsSync(join(d, '.claude/commands/abestar-debug.md')));
});

test('claude --global：裝到使用者目錄', () => {
    const d = project();
    install(d, 'claude', '--global');
    assert.ok(existsSync(join(d, '.claude/skills/abestar-api/SKILL.md')));
});

for (const [target, entry] of [['cursor', 'AGENTS.md'], ['codex', 'AGENTS.md'], ['agents', 'AGENTS.md'], ['gemini', 'GEMINI.md']]) {
    test(`${target}：重跑不重複，保留既有內容`, () => {
        const d = project();
        writeFileSync(join(d, entry), '# 我們的規則\n');
        install(d, target);
        install(d, target);
        const text = readFileSync(join(d, entry), 'utf8');
        assert.ok(text.startsWith('# 我們的規則\n'));
        assert.equal(count(text, 'abestar-api-skill:start'), 1);
        assert.ok(existsSync(join(d, '.abestar-api-skill/AGENTS.md')));
    });
}

test('gemini：入口寫進 GEMINI.md，不動 AGENTS.md', () => {
    const d = project();
    install(d, 'gemini');
    assert.ok(existsSync(join(d, 'GEMINI.md')));
    assert.ok(!existsSync(join(d, 'AGENTS.md')));
});

test('不支援的 target 失敗', () => {
    assert.throws(() => install(project(), 'vim'));
});

test('AGENTS.md：去掉 frontmatter、保留內容', () => {
    const out = generateAgents('---\nname: x\n---\n\n# 標題\n\n內容\n');
    assert.ok(!out.includes('name: x'));
    assert.ok(out.includes('# 標題\n\n內容'));
    assert.ok(out.includes('由 SKILL.md 生成'));
});

test('斜線指令只能由使用者叫用，否則 AI 問答會誤觸', () => {
    const d = project();
    install(d, 'claude');
    for (const name of ['abestar-translate', 'abestar-asr', 'abestar-debug', 'abestar-go-live']) {
        assert.match(readFileSync(join(d, `.claude/commands/${name}.md`), 'utf8'), /^disable-model-invocation: true$/m);
    }
});
