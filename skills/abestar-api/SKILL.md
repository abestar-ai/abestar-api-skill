---
name: abestar-api
version: 0.2.1
description: 串接 Abestar API 時使用：文字翻譯、語音辨識（ASR、語音轉文字、字幕）、SSE 串流、字庫、用量查詢、錯誤排查、上線檢查。Use when integrating the Abestar API for translation, speech-to-text, transcription, subtitles, dictionaries or usage, or when debugging Abestar errors such as multipart_field_order or quota_exceeded.
---

# Abestar API 串接

用使用者提問的語言回覆。規格以 `references/` 為準，不要憑印象寫欄位名。

## 串接流程

1. 釐清要用的服務、程式語言，以及程式跑在後端還是瀏覽器。
2. 查下方路由表，只讀需要的文件。
3. 寫程式，參考 `examples/` 的同類範例。
4. 用測試金鑰跑過，確認成功與失敗路徑。
5. 要上線時讀 `guides/go-live.md`。

## 路由表

| 需求 | 先讀 | 規格 | 範例 |
|---|---|---|---|
| 第一次串接、金鑰設定 | [quickstart](guides/quickstart.md) | [conventions](references/conventions.md) | `examples/*/translate.*` |
| 文字翻譯 | [translation](guides/translation.md) | [translation](references/translation.md) | `examples/*/translate.*` |
| 語音辨識、字幕 | [asr-upload](guides/asr-upload.md) | [asr](references/asr.md) | `examples/*/asr*` |
| 邊收邊顯示（SSE） | [sse-client](guides/sse-client.md) | [conventions](references/conventions.md) | `examples/*/translate?stream*` |
| 專有名詞、字庫 | [dictionary](guides/dictionary.md) | [dictionary](references/dictionary.md) | — |
| 錯誤、重試、429 | [errors-and-retry](guides/errors-and-retry.md) | [errors](references/errors.md) | `examples/node/retry.mjs` |
| 用量查詢 | — | [usage](references/usage.md) | — |
| 語言代碼 | — | [languages](references/languages.md) | — |
| 上線檢查 | [go-live](guides/go-live.md) | — | — |

## 安全規則

- 金鑰只從環境變數讀：`ABESTAR_API_KEY`、`ABESTAR_BASE_URL`。缺少時直接報錯，不送請求。
- 不把金鑰寫進程式碼、版本控制或 log。
- 瀏覽器不可直接呼叫 Abestar。前端呼叫自己的後端，由後端帶金鑰轉送。

## AI 常犯錯誤

| 項目 | 正確做法 |
|---|---|
| multipart 參數 | 所有參數放進一個 `params` 欄位（JSON 字串），排在 `audio` 檔案之前。個別表單欄位會被忽略 |
| multipart 順序錯誤 | 回 `400 multipart_field_order` 並中止上傳，客戶端可能只看到連線被重置 |
| multipart 的 Content-Type | 交給 HTTP client 帶 boundary，不要手動設定 |
| Python `requests` | 用 `files=[...]` 串列放 `params` 和 `audio`，不要用 `data=`，否則欄位會排到檔案之後 |
| SSE client | `EventSource` 不能 POST 也不能帶 header，要自己讀回應串流 |
| SSE 錯誤 | 兩種都要處理：`data: {"type":"error","data":{...}}`，以及 `event: error` 加 `data: {"error":{...}}` |
| SSE 中斷 | 沒收到 `meta` 就結束，視為失敗 |
| SSE `tail` | 翻譯沒有 `data`，ASR 有，解析不可共用 |
| 串流互斥 | `stream=true` 不可搭配 `forced_replacement_dictionary_id`，要替換就改用 JSON 模式 |
| 語言互斥 | `language=auto`（預設值）不可搭配 `vocabulary_dictionary_id`，要指定明確語言 |
| `punctuation` 預設 | ASR 是 `true`，翻譯是 `false`，翻譯要標點就明確設定 |
| 欄位名 | 翻譯回應是 `detected_source_lang`，ASR 是 `detected_language` |
| 音檔上限 | JSON 解碼後 1 MB；multipart 15 MB |
| 429 | 看 `code`：`quota_exceeded_*` 重試無效；`rate_limited_*` 等下一分鐘；`asr_rate_limit`、`translation_rate_limit` 退避重試 |
| 用量百分比 | 可能大於 100，不要假設落在 0–100 |
| 錯誤判斷 | 用 `error.code`，不要解析 `message`。回報問題時附 `error.request_id` |
