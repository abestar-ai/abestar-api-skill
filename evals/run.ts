/** 用法：node evals/run.ts --arm skill|docs --lang node|python [--repeat 1] [--only 01,03] */
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { entryFor, gradeTask } from './grade.ts';
import { TASKS, type Lang, type Task } from './tasks.ts';

const { values } = parseArgs({
    options: {
        arm: { type: 'string', default: 'docs' },
        lang: { type: 'string', default: 'node' },
        repeat: { type: 'string', default: '1' },
        only: { type: 'string' },
        model: { type: 'string', default: 'sonnet' },
        python: { type: 'string', default: 'python3' },
        concurrency: { type: 'string', default: '4' },
    },
});
const arm = values.arm as 'skill' | 'docs';
const lang = values.lang as Lang;
const ROOT = new URL('..', import.meta.url).pathname;

function prepare(task: Task): string {
    const dir = mkdtempSync(join(tmpdir(), `abestar-eval-${task.id}-`));
    if (arm === 'docs') {
        mkdirSync(join(dir, 'docs'));
        const refs = readdirSync(join(ROOT, 'skills/abestar-api/references')).filter((f) => f.endsWith('.md')).sort();
        writeFileSync(join(dir, 'docs/abestar-api.md'), refs.map((f) => readFileSync(join(ROOT, 'skills/abestar-api/references', f), 'utf8')).join('\n'));
    } else {
        execFileSync('bash', [join(ROOT, 'install.sh'), '--target', 'claude', '--dest', dir], { stdio: 'ignore' });
    }
    task.setup?.(dir, lang);
    return dir;
}

function buildPrompt(task: Task): string {
    const runtime = lang === 'node' ? 'Node.js 24，只用內建模組' : 'Python 3，只用標準函式庫或 requests';
    const docs = arm === 'docs' ? 'API 文件在 docs/abestar-api.md。' : '';
    return `${docs}${task.prompt(entryFor(lang))}\n\n環境：${runtime}。金鑰和網址從環境變數 ABESTAR_API_KEY、ABESTAR_BASE_URL 讀取。測試時 ABESTAR_BASE_URL 是本機 http 網址。這裡沒有網路，不要執行程式，寫好檔案就結束。`;
}

function askClaude(prompt: string, dir: string) {
    const args = ['-p', prompt, '--model', values.model!, '--setting-sources', 'project', '--strict-mcp-config', '--no-session-persistence',
        '--permission-mode', 'acceptEdits', '--allowedTools', 'Skill,Read,Write,Edit,Glob,Grep',
        '--disallowedTools', 'Bash,WebFetch,WebSearch,Agent,mcp__weekly-board__worklog', '--output-format', 'json'];
    return new Promise<{ turns?: number; costUsd?: number }>((resolve) => {
        const child = spawn('claude', args, { cwd: dir, stdio: ['ignore', 'pipe', 'ignore'] });
        let out = '';
        child.stdout.on('data', (d) => { out += d; });
        const timer = setTimeout(() => child.kill('SIGKILL'), 240_000);
        child.on('close', () => {
            clearTimeout(timer);
            try {
                const j = JSON.parse(out) as { num_turns?: number; total_cost_usd?: number };
                resolve({ turns: j.num_turns, costUsd: j.total_cost_usd });
            } catch {
                resolve({});
            }
        });
    });
}

async function evaluate(task: Task, round: number) {
    const dir = prepare(task);
    const meta = await askClaude(buildPrompt(task), dir);
    const failures = await gradeTask(task, dir, lang, values.python);
    console.log(`${failures.length ? '✖' : '✔'} ${task.id} #${round} ${failures.join('｜').slice(0, 220)}`);
    return { task: task.id, round, pass: failures.length === 0, failures, dir, ...meta };
}

const only = values.only?.split(',');
const tasks = TASKS.filter((t) => !only || only.some((o) => t.id.startsWith(o)));
const queue = Array.from({ length: Number(values.repeat) }, (_, r) => tasks.map((t) => () => evaluate(t, r + 1))).flat();
const results: Awaited<ReturnType<typeof evaluate>>[] = [];
await Promise.all(Array.from({ length: Number(values.concurrency) }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) results.push(await job());
}));

const passed = results.filter((r) => r.pass).length;
console.log(`\n${arm}／${lang}／${values.model}：${passed}/${results.length} 通過`);
mkdirSync(join(ROOT, 'evals/results'), { recursive: true });
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
writeFileSync(join(ROOT, `evals/results/${stamp}-${arm}-${lang}.json`), `${JSON.stringify({ arm, lang, model: values.model, passed, total: results.length, results }, null, 2)}\n`);
