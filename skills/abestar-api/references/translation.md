## 翻譯（Translation）

### POST · /api/v1/translations/text

POST **文字翻譯** 需 API Key

**功能說明**：將輸入文字翻譯為指定的目標語言，支援 JSON 單次回應與 SSE 串流。可搭配詞彙字庫（vocabulary）提升術語一致性，或搭配強制替換字庫（forced replacement）套用指定的文字替換規則。

**請求參數**（`application/json`）

| 欄位                               | 必填 | 型別    | 允許值與限制                                                          | 預設值           |
| :--------------------------------- | :--- | :------ | :-------------------------------------------------------------------- | :--------------- |
| `text`                             | 是   | string  | 1–5000 字元                                                           | —                |
| `target_language`                  | 是   | string  | 語言代碼，見附錄（27 種）                           | —                |
| `source_language`                  | 否   | string  | `auto` 或語言代碼（27 種）                                            | `auto`           |
| `model`                            | 否   | string  | `PSSC-V2-251215` / `PSSC-V3-251215`                                   | `PSSC-V3-251215` |
| `stream`                           | 否   | boolean | `true` / `false`                                                      | `false`          |
| `context`                          | 否   | array   | 物件陣列，每項為 `{ "speech": string }`                               | `[]`             |
| `domain`                           | 否   | string  | 任意字串（領域提示，如 `medical`）                                    | `general`        |
| `vocabulary_dictionary_id`         | 否   | string  | UUID                                                                  | —                |
| `forced_replacement_dictionary_id` | 否   | string  | UUID（**`stream=true` 時不可使用**）                                  | —                |
| `harm_content_filter`              | 否   | boolean | `true` / `false`                                                      | `false`          |
| `punctuation`                      | 否   | boolean | `true` / `false`                                                      | `false`          |
| `number_format`                    | 否   | string  | `spoken` / `arabic`                                                   | `spoken`         |
| `date_format`                      | 否   | string  | `natural` / `yyyy-MM-dd` / `yyyy/MM/dd` / `MM/dd/yyyy` / `dd-MM-yyyy` | `natural`        |

**互斥規則**：`stream=true` 時不得提供 `forced_replacement_dictionary_id` —— 串流無法對已送出的文字做後處理。同時提供會回 `400 validation_error`，錯誤 `path` 指向 `forced_replacement_dictionary_id`。

**cURL 呼叫範例**

```bash
# JSON
curl -sS -X POST "$BASE_URL/api/v1/translations/text" \
  -H "x-api-key: $API_KEY" \
  -H "Content-Type: application/json" \
  --data '{ "text": "Hello, world.", "source_language": "en-US", "target_language": "zh-TW" }'

# SSE
curl -N -X POST "$BASE_URL/api/v1/translations/text" \
  -H "x-api-key: $API_KEY" \
  -H "Content-Type: application/json" \
  --data '{ "text": "Hello, world.", "target_language": "zh-TW", "stream": true }'
```

**回應 — JSON 模式（`stream=false`）**：`200 OK`

```json
{
  "translated_text": "你好，世界。",
  "detected_source_lang": "en-US",
  "usage": { "quota_percent": { "used": 12 } },
  "forced_replacement_count": 0
}
```

| 欄位                       | 型別           | 說明                                                                     |
| :------------------------- | :------------- | :------------------------------------------------------------------------ |
| `translated_text`          | string         | 翻譯結果                                                                 |
| `detected_source_lang`     | string \| null | `source_language=auto` 時為偵測結果；已指定來源語言時通常回傳該值；無法判斷為 `null` |
| `usage.quota_percent.used` | number         | 本次請求完成後，帳戶當期已使用配額百分比。**不做上限裁切，可能大於 100**  |
| `forced_replacement_count` | number         | 實際套用的強制替換次數                                                   |

**回應 — 串流模式（`stream=true`）**：`200 OK`、`Content-Type: text/event-stream`

事件依序為 `head` → `chunk`（一至多則）→ `tail` → `meta`。傳輸格式與錯誤事件的差異見SSE 串流機制。

| `type`  | `data` 結構                                        | 說明                             |
| :------ | :------------------------------------------------- | :------------------------------- |
| `head`  | `{ "source_lang": string }`                        | 起始事件，帶來源語言             |
| `chunk` | string（直接是字串，非物件）                       | 一段翻譯結果，需自行串接         |
| `tail`  | **無 `data` 欄位**                                 | 內容結束                         |
| `meta`  | `{ "usage": { "quota_percent": { "used": number } } }` | 用量結算                      |
| `error` | `{ "code", "message", "details"?, "request_id"? }`  | 業務錯誤；另一種錯誤格式見SSE 串流機制 |

### GET · /translations/languages

GET **支援語言清單** 公開

**功能說明**：取得翻譯支援的語言代碼與名稱。**不需認證**。

```json
{
  "languages": [
    { "code": "en-US", "name": "English (US)" },
    { "code": "zh-TW", "name": "..." }
  ]
}
```

### GET · /translations/models

GET **翻譯模型清單** 公開

**功能說明**：取得可用的翻譯模型代碼、名稱與說明。**不需認證**。

```json
{
  "models": [
    { "code": "PSSC-V2-251215", "name": "PSSC V2", "description": "第二代翻譯模型，改善翻譯品質" },
    { "code": "PSSC-V3-251215", "name": "PSSC V3", "description": "第三代翻譯模型，最佳翻譯品質" }
  ]
}
```
