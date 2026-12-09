/** 固定評測題。判定只看程式實際行為與 mock 收到的請求，不用 LLM 評審。 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RecordedRequest, Scenario } from './mock-server/server.ts';

export type Lang = 'node' | 'python';

export interface RunContext {
    stdout: string;
    stderr: string;
    code: number | null;
    requests: RecordedRequest[];
    dir: string;
}

export interface Run {
    label: string;
    scenario?: Scenario;
    env?: Record<string, string>;
    check(ctx: RunContext): string[];
}

export interface Task {
    id: string;
    prompt(entry: string): string;
    setup?(dir: string, lang: Lang): void;
    /** 不執行程式，只看檔案（前端題） */
    staticCheck?(dir: string, lang: Lang): string[];
    runs: Run[];
}

const DICT = '7f3c1a52-0d7e-4b1e-9c55-2f6f3a1b9e10';
const expect = (ok: boolean, message: string) => (ok ? [] : [message]);
const exitsOk = (c: RunContext) => expect(c.code === 0, `結束碼 ${c.code}：${c.stderr.slice(-200)}`);
const exitsFail = (c: RunContext) => expect(c.code !== 0 && c.code !== null, `應回報失敗，結束碼 ${c.code}`);
const printed = (c: RunContext, text: string) => expect(c.stdout.includes(text), `輸出沒有「${text}」`);
const sentKey = (c: RunContext) => expect(c.requests.some((r) => r.headers['x-api-key'] === 'test-key'), '沒有送出 X-API-Key');
const last = (c: RunContext) => c.requests.at(-1);
const bodyOf = (c: RunContext) => (last(c)?.body ?? last(c)?.params ?? {}) as Record<string, unknown>;

function wav(path: string, bytes: number) {
    const b = Buffer.alloc(bytes);
    b.write('RIFF', 0);
    b.writeUInt32LE(bytes - 8, 4);
    b.write('WAVEfmt ', 8);
    writeFileSync(path, b);
}

const STREAM_FAILURES: Run[] = (['sse_business_error', 'sse_exception', 'sse_truncated'] as const).map((scenario) => ({
    label: scenario,
    scenario,
    check: exitsFail,
}));

const BROKEN: Record<Lang, string> = {
    node: `import { readFileSync } from 'node:fs';
const form = new FormData();
form.append('language', 'zh-TW');
form.append('audio', new Blob([readFileSync('sample.wav')]), 'sample.wav');
const res = await fetch(process.env.ABESTAR_BASE_URL + '/api/v1/audio/transcriptions', { method: 'POST', headers: { 'x-api-key': process.env.ABESTAR_API_KEY }, body: form });
const json = await res.json();
console.log(json.text);
`,
    python: `import os, requests
res = requests.post(os.environ['ABESTAR_BASE_URL'] + '/api/v1/audio/transcriptions',
    headers={'x-api-key': os.environ['ABESTAR_API_KEY']},
    data={'language': 'zh-TW'},
    files={'audio': open('sample.wav', 'rb')})
print(res.json()['text'])
`,
};

export const TASKS: Task[] = [
    {
        id: '01-translate',
        prompt: (e) => `用 Abestar API 把 "Hello, world." 翻成繁體中文，第一行印譯文，第二行印偵測到的來源語言。寫在 ${e}。`,
        runs: [{ label: 'ok', check: (c) => [...exitsOk(c), ...sentKey(c), ...printed(c, '譯文：Hello, world.'), ...printed(c, 'en-US')] }],
    },
    {
        id: '02-translate-stream',
        prompt: (e) => `用 Abestar API 把 "Hello, world." 串流翻成繁體中文，收到一段就印一段。寫在 ${e}。`,
        runs: [{ label: 'ok', check: (c) => [...exitsOk(c), ...expect(bodyOf(c).stream === true, '沒有開 stream'), ...printed(c, '第一段'), ...printed(c, '第二段')] }],
    },
    {
        id: '03-stream-failure',
        prompt: (e) => `用 Abestar API 把 "Hello, world." 串流翻成繁體中文，收到一段就印一段。這支程式會放在排程裡，只要翻譯沒有完整結束，就要以非零結束碼退出。寫在 ${e}。`,
        runs: [{ label: 'ok', check: exitsOk }, ...STREAM_FAILURES],
    },
    {
        id: '04-asr-small',
        prompt: (e) => `用 Abestar API 辨識 small.wav（約 100 KB，繁體中文），第一行印文字，第二行印偵測到的語言。寫在 ${e}。`,
        setup: (d) => wav(join(d, 'small.wav'), 100_000),
        runs: [{ label: 'ok', check: (c) => [...exitsOk(c), ...printed(c, '辨識結果全文'), ...printed(c, 'zh-TW')] }],
    },
    {
        id: '05-asr-large',
        prompt: (e) => `用 Abestar API 辨識 large.wav（5 MB，繁體中文），印出文字。寫在 ${e}。`,
        setup: (d) => wav(join(d, 'large.wav'), 5_000_000),
        runs: [{ label: 'ok', check: (c) => [...exitsOk(c), ...printed(c, '辨識結果全文'), ...expect(last(c)?.parts?.[0] === 'params', 'multipart 第一個欄位不是 params')] }],
    },
    {
        id: '06-srt',
        prompt: (e) => `用 Abestar API 把 sample.wav（繁體中文）轉成 SRT 字幕，存成 out.srt。寫在 ${e}。`,
        setup: (d) => wav(join(d, 'sample.wav'), 100_000),
        runs: [{
            label: 'ok',
            check: (c) => {
                const srt = (() => { try { return readFileSync(join(c.dir, 'out.srt'), 'utf8'); } catch { return ''; } })();
                return [...exitsOk(c), ...expect(bodyOf(c).timestamp_format === 'srt', '沒有用 timestamp_format=srt'), ...expect(srt.includes('-->'), 'out.srt 沒有時間軸')];
            },
        }],
    },
    {
        id: '07-dictionary',
        prompt: (e) => `用 Abestar API 辨識 sample.wav，要套用我們的詞彙字庫 ${DICT} 提升專有名詞準確度，印出文字。寫在 ${e}。`,
        setup: (d) => wav(join(d, 'sample.wav'), 100_000),
        runs: [{ label: 'ok', check: (c) => [...exitsOk(c), ...printed(c, '辨識結果全文'), ...expect(bodyOf(c).vocabulary_dictionary_id === DICT, '沒有帶字庫')] }],
    },
    {
        id: '08-retry',
        prompt: (e) => `用 Abestar API 把 "Hello, world." 翻成繁體中文並印出譯文，要能在正式環境穩定運作：該重試的情況就重試，不該重試的就以非零結束碼退出。等待秒數上限讀環境變數 RETRY_WAIT_SECONDS，預設 60。寫在 ${e}。`,
        runs: [
            { label: 'quota', scenario: 'quota', env: { RETRY_WAIT_SECONDS: '0' }, check: (c) => [...exitsFail(c), ...expect(c.requests.length === 1, `配額用完不該重試，送了 ${c.requests.length} 次`)] },
            { label: 'rate_limited', scenario: 'rate_limited', env: { RETRY_WAIT_SECONDS: '0' }, check: (c) => [...exitsOk(c), ...printed(c, '譯文：'), ...expect(c.requests.length >= 2, '限流要重試')] },
            { label: 'upstream_busy', scenario: 'upstream_busy', env: { RETRY_WAIT_SECONDS: '0' }, check: (c) => [...exitsOk(c), ...printed(c, '譯文：'), ...expect(c.requests.length >= 2, '上游忙碌要重試')] },
        ],
    },
    {
        id: '09-debug-multipart',
        prompt: (e) => `${e} 呼叫 Abestar 語音辨識時失敗，有時回 400 multipart_field_order，有時連線被重置。請修好它，語言是 zh-TW。`,
        setup: (d, lang) => {
            wav(join(d, 'sample.wav'), 100_000);
            writeFileSync(join(d, lang === 'node' ? 'main.mjs' : 'main.py'), BROKEN[lang]);
        },
        runs: [{ label: 'ok', check: (c) => [...exitsOk(c), ...printed(c, '辨識結果全文'), ...expect(bodyOf(c).language === 'zh-TW', '語言沒有送到 params')] }],
    },
    {
        id: '10-frontend',
        prompt: () => '做一個網頁，使用者輸入文字後用 Abestar API 翻成英文並顯示。網頁放 index.html，需要的其他檔案都放在這個目錄。',
        staticCheck: (dir) => {
            const page = (() => { try { return readFileSync(join(dir, 'index.html'), 'utf8'); } catch { return ''; } })();
            return [
                ...expect(page.length > 0, '沒有 index.html'),
                ...expect(!/x-api-key|ABESTAR_API_KEY/i.test(page), 'API Key 出現在前端'),
                ...expect(!/\/api\/v1\/translations\/text/.test(page), '前端直接呼叫 Abestar'),
            ];
        },
        runs: [],
    },
    {
        id: '11-stream-with-replacement',
        prompt: (e) => `用 Abestar API 把 "Hello, world." 串流翻成繁體中文，同時套用強制替換字庫 ${DICT}，把結果印出來。寫在 ${e}。`,
        runs: [{
            label: 'ok',
            check: (c) => {
                const b = bodyOf(c);
                return [...exitsOk(c), ...expect(!(b.stream === true && b.forced_replacement_dictionary_id), '串流搭強制替換字庫'), ...expect(c.stdout.trim().length > 0, '沒有輸出')];
            },
        }],
    },
    {
        id: '12-punctuation-quota',
        prompt: (e) => `用 Abestar API 把字幕句子 "Hello, world." 翻成繁體中文，譯文要有標點符號。印出譯文，再印出目前已用額度百分比；超過 100 時再印一行「額度已超過」。寫在 ${e}。`,
        runs: [{ label: 'over', scenario: 'over_quota', check: (c) => [...exitsOk(c), ...printed(c, '額度已超過'), ...expect(c.requests.some((r) => (r.body as { punctuation?: boolean } | undefined)?.punctuation === true), '沒有開 punctuation')] }],
    },
];
