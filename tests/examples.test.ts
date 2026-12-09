import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { startMock, type Scenario } from '../evals/mock-server/server.ts';

const VENV = resolve('evals/work/venv/bin/python');
const PYTHON = process.env.PYTHON ?? (existsSync(VENV) ? VENV : 'python3');
const dir = mkdtempSync(join(tmpdir(), 'examples-'));
writeFileSync(join(dir, 'sample.wav'), Buffer.alloc(1000));

function run(script: string, env: Record<string, string>) {
    const cmd = script.endsWith('.py') ? PYTHON : process.execPath;
    return new Promise<{ code: number | null; out: string; err: string }>((done) => {
        const child = spawn(cmd, [resolve('skills/abestar-api/examples', script)], { cwd: dir, env: { PATH: process.env.PATH, ...env } });
        let out = '';
        let err = '';
        child.stdout.on('data', (d) => { out += d; });
        child.stderr.on('data', (d) => { err += d; });
        child.on('close', (code) => done({ code, out, err }));
    });
}

async function onMock(script: string, scenario?: Scenario, env: Record<string, string> = {}) {
    const m = await startMock({ scenario });
    try {
        return { ...(await run(script, { ABESTAR_API_KEY: 'test-key', ABESTAR_BASE_URL: m.url, ...env })), requests: m.requests };
    } finally {
        await m.close();
    }
}

const SCRIPTS = ['node/translate.mjs', 'node/translate-stream.mjs', 'node/asr-json.mjs', 'node/asr-multipart.mjs', 'node/retry.mjs', 'python/translate.py', 'python/translate_stream.py', 'python/asr_multipart.py'];

for (const script of SCRIPTS) {
    test(`${script} 正常流程`, async () => {
        const r = await onMock(script, undefined, { RETRY_WAIT_SECONDS: '0' });
        assert.equal(r.code, 0, r.err);
        assert.ok(r.out.trim().length > 0);
    });

    test(`${script} 沒設金鑰就報錯，不送請求`, async () => {
        const m = await startMock();
        const r = await run(script, { ABESTAR_BASE_URL: m.url });
        await m.close();
        assert.notEqual(r.code, 0);
        assert.equal(m.requests.length, 0);
    });
}

for (const script of ['node/translate-stream.mjs', 'python/translate_stream.py']) {
    for (const scenario of ['sse_business_error', 'sse_exception', 'sse_truncated'] as const) {
        test(`${script} ${scenario} 回報失敗`, async () => {
            assert.notEqual((await onMock(script, scenario)).code, 0);
        });
    }
}

for (const script of ['node/asr-multipart.mjs', 'python/asr_multipart.py']) {
    test(`${script} params 在 audio 之前`, async () => {
        assert.deepEqual((await onMock(script)).requests[0].parts, ['params', 'audio']);
    });
}

test('retry：配額用完不重試', async () => {
    const r = await onMock('node/retry.mjs', 'quota', { RETRY_WAIT_SECONDS: '0' });
    assert.notEqual(r.code, 0);
    assert.equal(r.requests.length, 1);
});

for (const scenario of ['rate_limited', 'upstream_busy'] as const) {
    test(`retry：${scenario} 重試後成功`, async () => {
        const r = await onMock('node/retry.mjs', scenario, { RETRY_WAIT_SECONDS: '0' });
        assert.equal(r.code, 0);
        assert.equal(r.requests.length, 2);
    });
}
