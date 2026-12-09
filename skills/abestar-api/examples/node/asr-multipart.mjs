// 大音檔（15 MB 以內）用 multipart：node asr-multipart.mjs sample.wav zh-TW
import { readFileSync } from 'node:fs';

const { ABESTAR_API_KEY: apiKey, ABESTAR_BASE_URL: baseUrl } = process.env;
if (!apiKey || !baseUrl) throw new Error('請設定 ABESTAR_API_KEY 與 ABESTAR_BASE_URL');

const [file = 'sample.wav', language = 'zh-TW'] = process.argv.slice(2);
const form = new FormData();
// 所有參數放進一個 params JSON，而且要排在 audio 之前
form.append('params', JSON.stringify({ language, timestamp_format: 'srt' }));
form.append('audio', new Blob([readFileSync(file)]), 'audio.wav');

const res = await fetch(`${baseUrl}/api/v1/audio/transcriptions`, {
    method: 'POST',
    headers: { 'x-api-key': apiKey }, // Content-Type 由 fetch 帶 boundary，不要手動設定
    body: form,
});
const body = await res.json();
if (!res.ok) throw new Error(`${body.error.code}: ${body.error.message}`);

console.log(body.text);
console.log(body.timestamps);
