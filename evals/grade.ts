import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { startMock } from './mock-server/server.ts';
import type { Lang, Run, Task } from './tasks.ts';

const RUN_TIMEOUT_MS = 20_000;

export const entryFor = (lang: Lang) => (lang === 'node' ? 'main.mjs' : 'main.py');

function execute(dir: string, lang: Lang, python: string, env: Record<string, string>) {
    const [cmd, arg] = lang === 'node' ? [process.execPath, 'main.mjs'] : [python, 'main.py'];
    return new Promise<{ stdout: string; stderr: string; code: number | null }>((resolve) => {
        const child = spawn(cmd, [arg], { cwd: dir, env: { PATH: process.env.PATH, HOME: dir, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
        let stdout = '';
        let stderr = '';
        child.stdout.on('data', (d) => { stdout += d; });
        child.stderr.on('data', (d) => { stderr += d; });
        const timer = setTimeout(() => child.kill('SIGKILL'), RUN_TIMEOUT_MS);
        child.on('close', (code) => { clearTimeout(timer); resolve({ stdout, stderr, code }); });
    });
}

async function gradeRun(run: Run, dir: string, lang: Lang, python: string): Promise<string[]> {
    const mock = await startMock({ scenario: run.scenario });
    try {
        const result = await execute(dir, lang, python, { ABESTAR_API_KEY: 'test-key', ABESTAR_BASE_URL: mock.url, ...run.env });
        return run.check({ ...result, requests: mock.requests, dir }).map((m) => `${run.label}: ${m}`);
    } finally {
        await mock.close();
    }
}

/** 回傳失敗原因，空陣列＝通過 */
export async function gradeTask(task: Task, dir: string, lang: Lang, python = 'python3'): Promise<string[]> {
    const failures = task.staticCheck?.(dir, lang) ?? [];
    for (const run of task.runs) failures.push(...(await gradeRun(run, dir, lang, python)));
    return failures;
}

export const workFile = (dir: string, lang: Lang) => join(dir, entryFor(lang));
