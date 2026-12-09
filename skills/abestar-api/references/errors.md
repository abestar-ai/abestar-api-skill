## 錯誤回應格式

所有失敗回應共用同一個外層結構：

```json
{
  "error": {
    "code": "validation_error",
    "message": "target_language is required",
    "details": { "field": "target_language" },
    "request_id": "01J8Z0K3Q4..."
  }
}
```

| 欄位         | 型別             | 說明                                                             |
| :----------- | :--------------- | :--------------------------------------------------------------- |
| `code`       | string           | 對外錯誤代碼，見下表。**程式判斷請以此欄為準**，不要解析 `message` |
| `message`    | string           | 人類可讀說明。部分代碼會被替換為通用訊息（下表「`message`」欄）   |
| `details`    | object \| `null` | 補充資訊（如欄位級驗證結果）。部分代碼固定為 `null`               |
| `request_id` | string           | 本次請求識別碼。**回報問題時請附上**                             |

**同一個 HTTP 狀態碼可能對應多個 `code`。** 例如 `429` 同時用於配額用盡（`quota_exceeded_*`）與每分鐘請求數超限（`rate_limited_*`），兩者處置完全不同 —— 前者要加額度，後者等下一分鐘即恢復。**只看 HTTP 狀態碼無法區分**。

### 認證失敗的 `details.reason`

`401 unauthorized` 會在 `details.reason` 標明原因：

| `reason`                 | 意思                               |
| :----------------------- | :--------------------------------- |
| `api_key_missing`        | 請求未帶 `X-API-Key`               |
| `api_key_invalid_format` | 格式不合（長度／前綴／字元集）     |
| `api_key_invalid`        | 金鑰無效，或帳戶當前無有效合約     |
| `api_key_revoked`        | 這把金鑰曾經存在，但已被撤銷       |

### 錯誤代碼一覽

「`message`／`details`」欄表示該代碼的回應內容是否被遮蔽：**遮蔽**代表回傳通用訊息 / `null`，詳細原因只留在伺服器日誌，請憑 `request_id` 回報。

| 對外 `code` | HTTP | 分類 | `message` | `details` |
| :---------- | :--: | :--- | :-------: | :-------: |
| `asr_content_policy_violation` | 400 | 語音辨識 | 透傳 | 透傳 |
| `asr_model_not_found` | 400 | 語音辨識 | 透傳 | 透傳 |
| `bad_request` | 400 | 通用 | 透傳 | 透傳 |
| `content_policy_violation` | 400 | 翻譯 | 透傳 | 透傳 |
| `dictionary_type_mismatch` | 400 | 字庫 | 透傳 | 透傳 |
| `multipart_field_order` | 400 | 通用 | 透傳 | 透傳 |
| `multipart_unexpected_file` | 400 | 通用 | 透傳 | 透傳 |
| `text_too_long` | 400 | 翻譯 | 透傳 | 透傳 |
| `unsupported_language_pair` | 400 | 翻譯 | 透傳 | 透傳 |
| `validation_error` | 400 | 通用 | 透傳 | 透傳 |
| `unauthorized` | 401 | 通用 | 透傳 | 透傳 |
| `forbidden` | 403 | 通用 | 透傳 | 透傳 |
| `dictionary_not_found` | 404 | 字庫 | 透傳 | 透傳 |
| `model_not_found` | 404 | 翻譯 | 透傳 | 透傳 |
| `resource_not_found` | 404 | 通用 | 透傳 | 透傳 |
| `term_not_found` | 404 | 字庫 | 透傳 | 透傳 |
| `conflict` | 409 | 通用 | 透傳 | `null` |
| `duplicate_name` | 409 | 字庫 | 透傳 | 透傳 |
| `duplicate_term` | 409 | 字庫 | 透傳 | 透傳 |
| `audio_too_long` | 413 | 語音辨識 | 透傳 | 透傳 |
| `file_too_large` | 413 | 通用 | 透傳 | 透傳 |
| `unsupported_media_type` | 415 | 通用 | 透傳 | 透傳 |
| `asr_audio_decode_error` | 422 | 語音辨識 | 透傳 | `null` |
| `multipart_file_missing` | 422 | 通用 | 透傳 | 透傳 |
| `unsupported_audio_format` | 422 | 語音辨識 | 透傳 | 透傳 |
| `asr_rate_limit` | 429 | 語音辨識 | 透傳 | `null` |
| `insufficient_quota` | 429 | 配額 | 透傳 | 透傳 |
| `quota_exceeded_key` | 429 | 配額 | 透傳 | 透傳 |
| `quota_exceeded_user` | 429 | 配額 | 透傳 | 透傳 |
| `rate_limited_key` | 429 | 限流 | 透傳 | 透傳 |
| `rate_limited_user` | 429 | 限流 | 透傳 | 透傳 |
| `translation_rate_limit` | 429 | 翻譯 | 透傳 | `null` |
| `internal_server_error` | 500 | 通用 | 遮蔽 | `null` |
| `not_implemented` | 501 | 通用 | 透傳 | 透傳 |
| `asr_failed` | 502 | 語音辨識 | 遮蔽 | `null` |
| `translation_failed` | 502 | 翻譯 | 遮蔽 | `null` |
| `asr_service_busy` | 503 | 語音辨識 | 透傳 | `null` |
| `service_unavailable` | 503 | 通用 | 遮蔽 | `null` |
| `asr_timeout` | 504 | 語音辨識 | 透傳 | `null` |
| `translation_timeout` | 504 | 翻譯 | 透傳 | `null` |

> `internal_server_error` 由五個內部狀況共用（資料庫、未預期例外、環境設定、外部服務、檔案系統）。
> 對外一律遮蔽 —— 這是刻意的：那些訊息含內部結構資訊。**請提供 `request_id`**，伺服器端查得到實際原因。
