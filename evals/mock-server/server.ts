/** 依線上行為實作的嚴格 mock。範例測試與評測判定共用，差異由發版前的契約測試把關。 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

export type Scenario = 'quota' | 'rate_limited' | 'upstream_busy' | 'over_quota' | 'sse_business_error' | 'sse_exception' | 'sse_truncated' | 'upload_reset';

export interface RecordedRequest {
    method: string;
    path: string;
    headers: IncomingMessage['headers'];
    body?: unknown;
    /** multipart 的欄位順序 */
    parts?: string[];
    params?: Record<string, unknown>;
}

const JSON_AUDIO_MAX = 1024 * 1024;
const MULTIPART_MAX = 15 * 1024 * 1024;
const LANGS = new Set(['zh-TW', 'zh-CN', 'en-US', 'ja-JP', 'ko-KR', 'th-TH', 'vi-VN', 'fr-FR', 'de-DE', 'es-ES']);

const errorBody = (code: string, message: string, details: unknown = null) => ({ error: { code, message, details, request_id: 'mock-request' } });
const send = (res: ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
};
const fail = (res: ServerResponse, status: number, code: string, message: string) => send(res, status, errorBody(code, message));

const readBody = async (req: IncomingMessage) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    return Buffer.concat(chunks);
};

function parseMultipart(raw: Buffer, boundary: string) {
    const sep = `--${boundary}`;
    return raw.toString('latin1').split(sep).slice(1, -1).map((chunk) => {
        const split = chunk.indexOf('\r\n\r\n');
        const head = chunk.slice(0, split);
        return {
            name: /name="([^"]*)"/.exec(head)?.[1] ?? '',
            isFile: /filename="/.test(head),
            value: Buffer.from(chunk.slice(split + 4, -2), 'latin1').toString('utf8'),
        };
    });
}

function streamPackets(res: ServerResponse, scenario: Scenario | undefined, head: object, tail: object) {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
    const write = (p: object) => res.write(`data: ${JSON.stringify(p)}\n\n`);
    write(head);
    write({ type: 'chunk', data: '第一段' });
    if (scenario === 'sse_business_error') {
        write({ type: 'error', data: { code: 'translation_failed', message: 'upstream failed', request_id: 'mock-request' } });
        return res.end();
    }
    if (scenario === 'sse_exception') {
        res.write(`event: error\ndata: ${JSON.stringify(errorBody('internal_server_error', 'Internal server error'))}\n\n`);
        return res.end();
    }
    if (scenario === 'sse_truncated') return res.end();
    write({ type: 'chunk', data: '第二段' });
    write(tail);
    write({ type: 'meta', data: { usage: { quota_percent: { used: 12 } } } });
    res.end();
}

export async function startMock(opts: { scenario?: Scenario } = {}) {
    const { scenario } = opts;
    const requests: RecordedRequest[] = [];
    let onceFired = false;
    const used = scenario === 'over_quota' ? 104 : 12;

    /** 配額用完每次都失敗；限流與上游忙碌只失敗一次，用來驗證重試 */
    const blocked = (res: ServerResponse, rateCode: string): boolean => {
        if (scenario === 'quota') { fail(res, 429, 'quota_exceeded_user', 'quota exceeded'); return true; }
        if ((scenario === 'rate_limited' || scenario === 'upstream_busy') && !onceFired) {
            onceFired = true;
            fail(res, 429, scenario === 'rate_limited' ? 'rate_limited_key' : rateCode, 'too many requests');
            return true;
        }
        return false;
    };

    function translation(res: ServerResponse, b: Record<string, unknown>) {
        if (typeof b.text !== 'string' || b.text.length < 1 || b.text.length > 5000) return fail(res, 400, 'validation_error', 'text must be 1-5000 chars');
        if (typeof b.target_language !== 'string' || !LANGS.has(b.target_language)) return fail(res, 400, 'validation_error', 'target_language is required');
        if (b.stream === true && b.forced_replacement_dictionary_id) return fail(res, 400, 'validation_error', 'forced_replacement_dictionary_id cannot be used with stream');
        if (blocked(res, 'translation_rate_limit')) return;
        if (b.stream === true) return streamPackets(res, scenario, { type: 'head', data: { source_lang: 'en-US' } }, { type: 'tail' });
        send(res, 200, { translated_text: `譯文：${b.text}`, detected_source_lang: 'en-US', usage: { quota_percent: { used } }, forced_replacement_count: 0 });
    }

    function transcribe(res: ServerResponse, p: Record<string, unknown>) {
        const language = p.language ?? 'auto';
        if (p.stream === true && p.forced_replacement_dictionary_id) return fail(res, 400, 'validation_error', 'forced_replacement_dictionary_id cannot be used with stream');
        if (language === 'auto' && p.vocabulary_dictionary_id) return fail(res, 400, 'validation_error', 'language must be set when using vocabulary_dictionary_id');
        if (blocked(res, 'asr_rate_limit')) return;
        const segments = p.timestamp_format ? [{ start: 0, end: 1.5, text: '辨識結果全文' }] : null;
        if (p.stream === true) return streamPackets(res, scenario, { type: 'head', data: { detected_language: 'zh-TW' } }, { type: 'tail', data: segments ? { segments } : {} });
        send(res, 200, {
            text: '辨識結果全文',
            detected_language: 'zh-TW',
            segments: p.timestamp_format === 'json' ? segments : null,
            timestamps: p.timestamp_format === 'srt' ? '1\n00:00:00,000 --> 00:00:01,500\n辨識結果全文\n' : null,
            usage: { quota_percent: { used } },
            forced_replacement_count: 0,
            vocabulary_used: Boolean(p.vocabulary_dictionary_id),
        });
    }

    function multipart(req: IncomingMessage, res: ServerResponse, raw: Buffer, rec: RecordedRequest) {
        if (raw.length > MULTIPART_MAX) return fail(res, 413, 'file_too_large', 'file too large');
        const boundary = /boundary=(?:"([^"]+)"|([^;]+))/.exec(req.headers['content-type'] ?? '');
        const parts = parseMultipart(raw, boundary?.[1] ?? boundary?.[2] ?? '');
        rec.parts = parts.map((p) => p.name);
        const file = parts.findIndex((p) => p.isFile);
        if (file === -1) return fail(res, 422, 'multipart_file_missing', 'audio file is missing');
        if (parts[file].name !== 'audio') return fail(res, 400, 'multipart_unexpected_file', "only 'audio' is accepted");
        const params = parts.slice(0, file).find((p) => p.name === 'params');
        if (!params) {
            if (scenario === 'upload_reset') { req.socket.destroy(); return; }
            res.once('finish', () => req.socket.destroy());
            return fail(res, 400, 'multipart_field_order', "'params' field must be sent before the 'audio' file part");
        }
        try {
            rec.params = JSON.parse(params.value) as Record<string, unknown>;
        } catch {
            return fail(res, 400, 'bad_request', "'params' must be a JSON object");
        }
        transcribe(res, rec.params);
    }

    const server = createServer(async (req, res) => {
        const path = new URL(req.url ?? '/', 'http://mock').pathname;
        const rec: RecordedRequest = { method: req.method ?? '', path, headers: req.headers };
        requests.push(rec);
        const raw = await readBody(req);
        if (req.headers['x-api-key'] !== 'test-key') return send(res, 401, errorBody('unauthorized', 'invalid api key', { reason: 'invalid_api_key' }));

        if (req.method === 'GET' && path === '/api/v1/usage') return send(res, 200, { user_percent: used, key_percent: used });
        if (req.method === 'GET' && /^\/api\/v1\/dictionaries\/[\w-]+\/terms$/.test(path)) {
            return send(res, 200, { items: [{ id: 'term-1', language: 'zh-TW', from: '世界', to: '地球', case_sensitive: false }], meta: { total_items: 1, current_page: 1, per_page: 100, total_pages: 1, has_next: false, has_previous: false } });
        }
        const dictionary = /^\/api\/v1\/dictionaries\/([\w-]+)$/.exec(path);
        if (req.method === 'GET' && dictionary) return send(res, 200, { id: dictionary[1], name: 'mock', type: 'forced_replacement', description: null });
        if (req.method !== 'POST') return fail(res, 404, 'resource_not_found', 'not found');

        if ((req.headers['content-type'] ?? '').startsWith('multipart/form-data') && path === '/api/v1/audio/transcriptions') return multipart(req, res, raw, rec);
        let body: Record<string, unknown>;
        try {
            body = JSON.parse(raw.toString('utf8')) as Record<string, unknown>;
        } catch {
            return fail(res, 400, 'validation_error', 'body must be JSON');
        }
        rec.body = body;
        if (path === '/api/v1/translations/text') return translation(res, body);
        if (path === '/api/v1/audio/transcriptions') {
            if (typeof body.audio_data !== 'string') return fail(res, 400, 'validation_error', 'audio_data is required');
            if (Math.floor((body.audio_data.length * 3) / 4) > JSON_AUDIO_MAX) return fail(res, 413, 'file_too_large', 'audio_data exceeds 1 MB');
            return transcribe(res, body);
        }
        fail(res, 404, 'resource_not_found', 'not found');
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const { port } = server.address() as AddressInfo;
    return {
        url: `http://127.0.0.1:${port}`,
        requests,
        close: () => new Promise<void>((r) => { server.closeAllConnections(); server.close(() => r()); }),
    };
}

if (import.meta.main) {
    const m = await startMock({ scenario: process.argv[2] as Scenario | undefined });
    console.log(m.url);
}
