// 文字翻譯：node translate.mjs "Hello, world." zh-TW
const { ABESTAR_API_KEY: apiKey, ABESTAR_BASE_URL: baseUrl } = process.env;
if (!apiKey || !baseUrl) throw new Error('請設定 ABESTAR_API_KEY 與 ABESTAR_BASE_URL');

const [text = 'Hello, world.', targetLanguage = 'zh-TW'] = process.argv.slice(2);
const res = await fetch(`${baseUrl}/api/v1/translations/text`, {
    method: 'POST',
    headers: { 'x-api-key': apiKey, 'content-type': 'application/json' },
    body: JSON.stringify({ text, target_language: targetLanguage, punctuation: true }),
});
const body = await res.json();
if (!res.ok) throw new Error(`${body.error.code}: ${body.error.message}（request_id ${body.error.request_id}）`);

console.log(body.translated_text);
console.log(body.detected_source_lang); // 注意是 _lang，不是 _language
