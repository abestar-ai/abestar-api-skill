// 429 的處理依 code 決定：配額用完不重試，限流等下一分鐘，上游忙碌退避重試
const { ABESTAR_API_KEY: apiKey, ABESTAR_BASE_URL: baseUrl, RETRY_WAIT_SECONDS } = process.env;
if (!apiKey || !baseUrl) throw new Error('請設定 ABESTAR_API_KEY 與 ABESTAR_BASE_URL');

const MAX_ATTEMPTS = 4;
const maxWaitSeconds = Number(RETRY_WAIT_SECONDS ?? 60);
const sleep = (seconds) => new Promise((r) => setTimeout(r, seconds * 1000));

function waitSeconds(code, attempt) {
    if (code.startsWith('rate_limited_')) return maxWaitSeconds;
    if (code === 'translation_rate_limit' || code === 'asr_rate_limit') return Math.min(2 ** attempt, maxWaitSeconds);
    return null; // 其他錯誤（含 quota_exceeded_*）重試無效
}

async function translate(text) {
    for (let attempt = 1; ; attempt++) {
        const res = await fetch(`${baseUrl}/api/v1/translations/text`, {
            method: 'POST',
            headers: { 'x-api-key': apiKey, 'content-type': 'application/json' },
            body: JSON.stringify({ text, target_language: 'zh-TW' }),
        });
        const body = await res.json();
        if (res.ok) return body.translated_text;
        const wait = waitSeconds(body.error.code, attempt);
        if (wait === null || attempt === MAX_ATTEMPTS) throw new Error(`${body.error.code}: ${body.error.message}`);
        await sleep(wait);
    }
}

console.log(await translate(process.argv[2] ?? 'Hello, world.'));
