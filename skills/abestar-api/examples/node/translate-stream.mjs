// 串流翻譯：沒有收到 meta 就結束一律視為失敗
const { ABESTAR_API_KEY: apiKey, ABESTAR_BASE_URL: baseUrl } = process.env;
if (!apiKey || !baseUrl) throw new Error('請設定 ABESTAR_API_KEY 與 ABESTAR_BASE_URL');

/** 解析 SSE，逐則回傳 { event, data }。EventSource 不能 POST 也不能帶 header，所以自己讀串流。 */
async function* readSse(body) {
    const decoder = new TextDecoder();
    let buffer = '';
    for await (const chunk of body) {
        buffer += decoder.decode(chunk, { stream: true });
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop();
        for (const block of blocks) {
            const event = /^event: (.*)$/m.exec(block)?.[1];
            const data = block.split('\n').filter((l) => l.startsWith('data: ')).map((l) => l.slice(6)).join('\n');
            if (data) yield { event, data: JSON.parse(data) };
        }
    }
}

const res = await fetch(`${baseUrl}/api/v1/translations/text`, {
    method: 'POST',
    headers: { 'x-api-key': apiKey, 'content-type': 'application/json' },
    body: JSON.stringify({ text: process.argv[2] ?? 'Hello, world.', target_language: 'zh-TW', stream: true }),
});
if (!res.ok) {
    const { error } = await res.json();
    throw new Error(`${error.code}: ${error.message}`);
}

let finished = false;
for await (const { event, data } of readSse(res.body)) {
    if (event === 'error') throw new Error(`${data.error.code}: ${data.error.message}`); // 未預期例外
    if (data.type === 'error') throw new Error(`${data.data.code}: ${data.data.message}`); // 業務錯誤
    if (data.type === 'chunk') process.stdout.write(data.data);
    if (data.type === 'meta') finished = true;
}
process.stdout.write('\n');
if (!finished) throw new Error('串流沒有完整結束');
