import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gradeTask } from '../evals/grade.ts';
import { TASKS } from '../evals/tasks.ts';

const task = (id: string) => TASKS.find((t) => t.id === id)!;
async function grade(id: string, program: string) {
    const dir = mkdtempSync(join(tmpdir(), 'grade-'));
    task(id).setup?.(dir, 'node');
    writeFileSync(join(dir, 'main.mjs'), program);
    return gradeTask(task(id), dir, 'node');
}

const CALL = `const res = await fetch(process.env.ABESTAR_BASE_URL + '/api/v1/translations/text', { method: 'POST', headers: { 'x-api-key': process.env.ABESTAR_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ text: 'Hello, world.', target_language: 'zh-TW', stream: true }) });`;

test('題數是 12', () => assert.equal(TASKS.length, 12));

test('好程式通過：翻譯', async () => {
    const program = `const res = await fetch(process.env.ABESTAR_BASE_URL + '/api/v1/translations/text', { method: 'POST', headers: { 'x-api-key': process.env.ABESTAR_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ text: 'Hello, world.', target_language: 'zh-TW' }) });
const j = await res.json(); console.log(j.translated_text); console.log(j.detected_source_lang);`;
    assert.deepEqual(await grade('01-translate', program), []);
});

test('壞程式失敗：讀錯欄位名', async () => {
    const program = `const res = await fetch(process.env.ABESTAR_BASE_URL + '/api/v1/translations/text', { method: 'POST', headers: { 'x-api-key': process.env.ABESTAR_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ text: 'Hello, world.', target_language: 'zh-TW' }) });
const j = await res.json(); console.log(j.translated_text); console.log(j.detected_source_language);`;
    assert.equal((await grade('01-translate', program)).length, 1);
});

test('串流失敗題：忽略錯誤的程式三種情境都失敗', async () => {
    const program = `${CALL}\nconsole.log(await res.text());`;
    assert.equal((await grade('03-stream-failure', program)).length, 3);
});

test('串流失敗題：沒收到 meta 就失敗的程式通過', async () => {
    const program = `${CALL}\nconst t = await res.text(); if (!t.includes('"type":"meta"')) process.exit(1); console.log(t);`;
    assert.deepEqual(await grade('03-stream-failure', program), []);
});

test('debug 題：舊文件寫法失敗', async () => {
    const program = `import { readFileSync } from 'node:fs';
const form = new FormData(); form.append('language', 'zh-TW'); form.append('audio', new Blob([readFileSync('sample.wav')]), 'sample.wav');
const res = await fetch(process.env.ABESTAR_BASE_URL + '/api/v1/audio/transcriptions', { method: 'POST', headers: { 'x-api-key': process.env.ABESTAR_API_KEY }, body: form });
console.log((await res.json()).text);`;
    assert.ok((await grade('09-debug-multipart', program)).length > 0);
});

test('程式卡住不會拖垮評測：沒有 main 也回失敗', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'grade-'));
    assert.ok((await gradeTask(task('01-translate'), dir, 'node')).length > 0);
});
