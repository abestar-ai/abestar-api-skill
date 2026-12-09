import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startMock, type Scenario } from '../evals/mock-server/server.ts';

const H = { 'x-api-key': 'test-key', 'content-type': 'application/json' };
async function withMock(scenario: Scenario | undefined, fn: (url: string, m: Awaited<ReturnType<typeof startMock>>) => Promise<void>) {
    const m = await startMock({ scenario });
    try { await fn(m.url, m); } finally { await m.close(); }
}
const translate = (url: string, body: object) => fetch(`${url}/api/v1/translations/text`, { method: 'POST', headers: H, body: JSON.stringify(body) });
const asr = (url: string, form: FormData) => fetch(`${url}/api/v1/audio/transcriptions`, { method: 'POST', headers: { 'x-api-key': 'test-key' }, body: form });
const wav = () => new Blob([new Uint8Array(100)], { type: 'audio/wav' });

test('沒帶金鑰回 401', () => withMock(undefined, async (url) => {
    const r = await fetch(`${url}/api/v1/usage`);
    assert.equal(r.status, 401);
    assert.equal((await r.json()).error.code, 'unauthorized');
}));

test('翻譯 JSON 回 detected_source_lang', () => withMock(undefined, async (url, m) => {
    const j = await (await translate(url, { text: 'Hi', target_language: 'zh-TW' })).json();
    assert.equal(j.detected_source_lang, 'en-US');
    assert.equal(j.usage.quota_percent.used, 12);
    assert.equal(m.requests[0].path, '/api/v1/translations/text');
}));

test('缺 target_language 回 validation_error', () => withMock(undefined, async (url) => {
    const r = await translate(url, { text: 'Hi' });
    assert.equal(r.status, 400);
    assert.equal((await r.json()).error.code, 'validation_error');
}));

test('stream 搭強制替換字庫回 400', () => withMock(undefined, async (url) => {
    const r = await translate(url, { text: 'Hi', target_language: 'zh-TW', stream: true, forced_replacement_dictionary_id: '00000000-0000-4000-8000-000000000000' });
    assert.equal(r.status, 400);
}));

test('翻譯 SSE 順序正確，tail 沒有 data', () => withMock(undefined, async (url) => {
    const t = await (await translate(url, { text: 'Hi', target_language: 'zh-TW', stream: true })).text();
    const packets = t.trim().split('\n\n').map((b) => JSON.parse(b.replace(/^data: /, '')));
    assert.deepEqual(packets.map((p) => p.type), ['head', 'chunk', 'chunk', 'tail', 'meta']);
    assert.equal('data' in packets[3], false);
}));

test('SSE 業務錯誤與例外兩種格式', async () => {
    await withMock('sse_business_error', async (url) => {
        const t = await (await translate(url, { text: 'Hi', target_language: 'zh-TW', stream: true })).text();
        assert.match(t, /data: \{"type":"error","data":\{"code":/);
        assert.doesNotMatch(t, /"type":"meta"/);
    });
    await withMock('sse_exception', async (url) => {
        const t = await (await translate(url, { text: 'Hi', target_language: 'zh-TW', stream: true })).text();
        assert.match(t, /event: error\ndata: \{"error":\{"code":/);
    });
});

test('multipart：params 在音檔前成功', () => withMock(undefined, async (url, m) => {
    const f = new FormData();
    f.append('params', JSON.stringify({ language: 'zh-TW', timestamp_format: 'srt' }));
    f.append('audio', wav(), 'a.wav');
    const j = await (await asr(url, f)).json();
    assert.equal(j.text, '辨識結果全文');
    assert.match(j.timestamps, /-->/);
    assert.deepEqual(m.requests[0].parts, ['params', 'audio']);
}));

test('multipart：個別欄位被忽略，視同沒有 params', () => withMock(undefined, async (url) => {
    const f = new FormData();
    f.append('language', 'zh-TW');
    f.append('audio', wav(), 'a.wav');
    const r = await asr(url, f).catch((e) => e);
    if (r instanceof Response) assert.equal((await r.json()).error.code, 'multipart_field_order');
}));

test('multipart：upload_reset 情境直接切斷連線', () => withMock('upload_reset', async (url) => {
    const f = new FormData();
    f.append('audio', wav(), 'a.wav');
    await assert.rejects(asr(url, f));
}));

test('multipart：params 不是 JSON 回 400', () => withMock(undefined, async (url) => {
    const f = new FormData();
    f.append('params', 'language=zh-TW');
    f.append('audio', wav(), 'a.wav');
    assert.equal((await asr(url, f)).status, 400);
}));

test('ASR：auto 搭 vocabulary 回 400', () => withMock(undefined, async (url) => {
    const f = new FormData();
    f.append('params', JSON.stringify({ vocabulary_dictionary_id: '00000000-0000-4000-8000-000000000000' }));
    f.append('audio', wav(), 'a.wav');
    assert.equal((await asr(url, f)).status, 400);
}));

test('ASR JSON：超過 1 MB 回 413', () => withMock(undefined, async (url) => {
    const audio_data = Buffer.alloc(1024 * 1024 + 1).toString('base64');
    const r = await fetch(`${url}/api/v1/audio/transcriptions`, { method: 'POST', headers: H, body: JSON.stringify({ audio_data }) });
    assert.equal(r.status, 413);
}));

test('429 三種情境', async () => {
    await withMock('quota', async (url) => {
        for (let i = 0; i < 2; i++) assert.equal((await (await translate(url, { text: 'a', target_language: 'zh-TW' })).json()).error.code, 'quota_exceeded_user');
    });
    for (const [s, code] of [['rate_limited', 'rate_limited_key'], ['upstream_busy', 'translation_rate_limit']] as const) {
        await withMock(s, async (url) => {
            assert.equal((await (await translate(url, { text: 'a', target_language: 'zh-TW' })).json()).error.code, code);
            assert.equal((await translate(url, { text: 'a', target_language: 'zh-TW' })).status, 200);
        });
    }
});

test('over_quota：用量超過 100', () => withMock('over_quota', async (url) => {
    const j = await (await fetch(`${url}/api/v1/usage`, { headers: H })).json();
    assert.equal(j.user_percent, 104);
}));

test('可查字庫型別：AI 先查型別是合理做法，不能算失敗', () => withMock(undefined, async (url) => {
    const r = await fetch(`${url}/api/v1/dictionaries/7f3c1a52-0d7e-4b1e-9c55-2f6f3a1b9e10`, { headers: H });
    assert.equal((await r.json()).type, 'forced_replacement');
}));

test('可列字庫詞條：自行替換也是合理解法', () => withMock(undefined, async (url) => {
    const r = await fetch(`${url}/api/v1/dictionaries/7f3c1a52-0d7e-4b1e-9c55-2f6f3a1b9e10/terms`, { headers: H });
    assert.equal(r.status, 200);
}));
