// 小音檔（解碼後 1 MB 以內）用 Base64 JSON：node asr-json.mjs sample.wav zh-TW
import { readFileSync } from 'node:fs';

const { ABESTAR_API_KEY: apiKey, ABESTAR_BASE_URL: baseUrl } = process.env;
if (!apiKey || !baseUrl) throw new Error('請設定 ABESTAR_API_KEY 與 ABESTAR_BASE_URL');

const [file = 'sample.wav', language = 'zh-TW'] = process.argv.slice(2);
const res = await fetch(`${baseUrl}/api/v1/audio/transcriptions`, {
    method: 'POST',
    headers: { 'x-api-key': apiKey, 'content-type': 'application/json' },
    body: JSON.stringify({ audio_data: readFileSync(file).toString('base64'), language }),
});
const body = await res.json();
if (!res.ok) throw new Error(`${body.error.code}: ${body.error.message}`);

console.log(body.text);
console.log(body.detected_language);
