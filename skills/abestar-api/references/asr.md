## 語音辨識（ASR）

### POST · /api/v1/audio/transcriptions

POST **語音轉文字** 需 API Key

**功能說明**：將音檔轉為文字，支援 JSON 單次回應與 SSE 串流。可要求時間軸（字幕格式）、講者分離，並搭配詞彙字庫或強制替換字庫。

#### 兩種送檔方式

| 方式                                     | 音檔怎麼帶                       | 音檔大小上限        |
| :--------------------------------------- | :------------------------------- | :------------------ |
| **JSON**（`application/json`）           | `audio_data` 欄位，Base64 字串   | **1 MB**（解碼後） |
| **Multipart**（`multipart/form-data`）   | 檔案 part                        | **15 MB**           |

🔴 **Multipart 的所有參數要放進一個 `params` 欄位（JSON 字串），而且必須排在 `audio` 檔案之前。** 個別的表單欄位（例如 `language=zh-TW`）會被忽略。

伺服器是邊接收邊送出的 —— 音檔開始串流時，參數必須已經到齊。

| 違規情形             | 回應                          |
| :------------------- | :---------------------------- |
| `params` 排在音檔之後，或沒有 `params` | `400 multipart_field_order`，伺服器會中止上傳，客戶端可能只看到連線被重置 |
| 完全沒有音檔 part    | `422 multipart_file_missing`  |
| 出現非預期的檔案 part | `400 multipart_unexpected_file` |

#### 請求參數

兩種送檔方式的參數相同（JSON 走 body 欄位，multipart 放在 `params` 欄位的 JSON 內）。

| 欄位                               | 必填 | 型別    | 允許值與限制                                                          | 預設值          |
| :--------------------------------- | :--- | :------ | :-------------------------------------------------------------------- | :-------------- |
| `audio_data`                       | JSON 必填 | string  | Base64 音檔。**multipart 不使用此欄位**                          | —               |
| `language`                         | 否   | string  | `auto` 或語言代碼（27 種）                                            | `auto`          |
| `model`                            | 否   | string  | `tranc-adv-v1` / `tranc-pro-v1`                                       | `tranc-adv-v1`  |
| `stream`                           | 否   | boolean | `true` / `false`                                                      | `false`         |
| `context`                          | 否   | array   | 物件陣列，每項為 `{ "speech": string }`                               | `[]`            |
| `domain`                           | 否   | string  | 任意字串（領域提示）                                                  | `general`       |
| `vocabulary_dictionary_id`         | 否   | string  | UUID（**`language=auto` 時不可使用**）                                | —               |
| `forced_replacement_dictionary_id` | 否   | string  | UUID（**`stream=true` 時不可使用**）                                  | —               |
| `timestamp_format`                 | 否   | string  | `json` / `srt` / `webvtt`                                             | —（不產生時間軸）|
| `diarization`                      | 否   | boolean | `true` / `false`（講者分離）                                          | `false`         |
| `harm_content_filter`              | 否   | boolean | `true` / `false`                                                      | `false`         |
| `punctuation`                      | 否   | boolean | `true` / `false`                                                      | **`true`**      |
| `number_format`                    | 否   | string  | `spoken` / `arabic`                                                   | `spoken`        |
| `date_format`                      | 否   | string  | `natural` / `yyyy-MM-dd` / `yyyy/MM/dd` / `MM/dd/yyyy` / `dd-MM-yyyy` | `natural`       |
| `processing_mode`                  | 否   | string  | `fast` / `balanced`                                                   | `balanced`      |

**互斥規則共兩條**，違反皆回 `400 validation_error`：

| # | 規則                                                  | 錯誤指向的欄位                     |
| :-: | :--------------------------------------------------- | :--------------------------------- |
| 1 | `stream=true` 時不得提供 `forced_replacement_dictionary_id` | `forced_replacement_dictionary_id` |
| 2 | `language=auto` 時不得提供 `vocabulary_dictionary_id`  | `language`                         |

第 2 條的理由：詞彙字庫要依明確語言才能套用，自動偵測無法事先決定語言。

⚠️ `punctuation` 的預設是 **`true`**，與翻譯端點（預設 `false`）相反。

**cURL 呼叫範例**

```bash
# Base64（JSON），音檔 1 MB 以內
curl -sS -X POST "$BASE_URL/api/v1/audio/transcriptions" \
  -H "x-api-key: $API_KEY" \
  -H "Content-Type: application/json" \
  --data "{\"audio_data\":\"$(base64 -w0 sample.wav)\",\"language\":\"zh-TW\"}"

# Multipart，音檔 15 MB 以內 —— ⚠️ params 要排在 audio 之前
curl -sS -X POST "$BASE_URL/api/v1/audio/transcriptions" \
  -H "x-api-key: $API_KEY" \
  -F 'params={"language":"zh-TW","timestamp_format":"srt"}' \
  -F "audio=@sample.wav"
```

#### 回應 — JSON 模式（`stream=false`）：`200 OK`

```json
{
  "text": "辨識結果全文",
  "detected_language": "zh-TW",
  "segments": null,
  "timestamps": null,
  "usage": { "quota_percent": { "used": 12 } },
  "forced_replacement_count": 0,
  "vocabulary_used": false
}
```

| 欄位                       | 型別             | 說明                                                                |
| :------------------------- | :--------------- | :------------------------------------------------------------------ |
| `text`                     | string           | 辨識結果全文                                                        |
| `detected_language`        | string           | 偵測到的語言；無法判斷時為 `und`                                    |
| `segments`                 | array \| `null`  | 分段結果；未要求 `timestamp_format` 時為 `null`                     |
| `timestamps`               | string \| `null` | 依 `timestamp_format` 產生的字幕字串（`srt` / `webvtt`）；未要求為 `null` |
| `usage.quota_percent.used` | number           | 本次完成後帳戶當期已使用配額百分比。**不做上限裁切，可能大於 100**   |
| `forced_replacement_count` | number           | 實際套用的強制替換次數                                              |
| `vocabulary_used`          | boolean          | 本次是否實際套用詞彙字庫                                            |

#### 回應 — 串流模式（`stream=true`）

`200 OK`、`Content-Type: text/event-stream`。事件依序為 `head` → `chunk` → `tail` → `meta`。傳輸格式與錯誤事件的差異見SSE 串流機制。

| `type`  | `data` 結構                                                                            | 說明                     |
| :------ | :------------------------------------------------------------------------------------- | :----------------------- |
| `head`  | `{ "detected_language": string }`                                                      | 起始事件                 |
| `chunk` | string（直接是字串，非物件）                                                           | 一段辨識結果，需自行串接 |
| `tail`  | `{ "segments"?: [...] }`                                                               | 內容結束；有要求時間軸時帶分段 |
| `meta`  | `{ "usage": { "quota_percent": { "used": number } }, "vocabulary_used": boolean, "forced_replacement_count": number }` | 用量與後處理結算 |
| `error` | `{ "code", "message", "details"?, "request_id"? }`                                      | 業務錯誤；另一種錯誤格式見SSE 串流機制 |

⚠️ 翻譯端點的 `tail` **沒有** `data`，ASR 的 `tail` **有**。兩者不可共用同一段 client 解析邏輯。

### GET · /audio/languages

GET **支援語言清單** 公開

**功能說明**：取得語音辨識支援的語言代碼與名稱。**不需認證**。與翻譯共用同一份語言清單（27 種）。

```json
{
  "languages": [
    { "code": "en-US", "name": "English (US)" },
    { "code": "zh-TW", "name": "..." }
  ]
}
```

### GET · /audio/models

GET **ASR 模型清單** 公開

**功能說明**：取得可用的語音辨識模型。**不需認證**。

```json
{
  "models": [
    { "code": "tranc-adv-v1", "name": "Advanced V1", "description": "進階辨識，適合品質需求較高的情境" },
    { "code": "tranc-pro-v1", "name": "Professional V1", "description": "高精度辨識，適合專業領域" }
  ]
}
```
