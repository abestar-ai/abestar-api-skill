# 第一次串接

1. 登入 Abestar 後台建立 API Key。Key 只顯示一次，請立即保存。
2. 設定環境變數：

```bash
export ABESTAR_API_KEY=your-key
export ABESTAR_BASE_URL=https://abemono.abestar.com.tw
```

測試環境的網址隨測試金鑰提供。

3. 試呼叫：

```bash
curl -sS "$ABESTAR_BASE_URL/api/v1/usage" -H "x-api-key: $ABESTAR_API_KEY"
```

回 `{"user_percent":...,"key_percent":...}` 就代表金鑰可用。這個端點不扣額度。

## 認證

服務呼叫都走 `/api/v1/*`，帶 `X-API-Key` header。瀏覽器不可直接呼叫，見 [SKILL.md](../SKILL.md) 的安全規則。

## 下一步

- 翻譯：[translation.md](translation.md)
- 語音辨識：[asr-upload.md](asr-upload.md)
