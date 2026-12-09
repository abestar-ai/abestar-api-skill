# 文字翻譯

`POST /api/v1/translations/text`，`text`（1–5000 字元）和 `target_language` 必填。完整欄位見 [translation](../references/translation.md)。

## 怎麼選

| 情境 | 做法 |
|---|---|
| 需要完整結果才能繼續 | JSON（預設） |
| 要讓使用者盡快看到文字 | `stream: true`，見 [sse-client.md](sse-client.md) |
| 要套用強制替換字庫 | 只能用 JSON |
| 字幕、要有標點 | 明確設定 `punctuation: true`，翻譯的預設是 `false` |

超過 5000 字元要自己分段，分段點選在句尾。

## 讀結果

```text
translated_text        譯文
detected_source_lang   來源語言，可能是 null
usage.quota_percent.used 已用額度百分比，可能大於 100
```

範例：`examples/node/translate.mjs`、`examples/python/translate.py`。
