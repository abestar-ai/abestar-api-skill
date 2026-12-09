# 錯誤與重試

錯誤回應是 `{ "error": { "code", "message", "details", "request_id" } }`。程式判斷用 `code`，回報問題時附 `request_id`。完整代碼見 [errors](../references/errors.md)。

## 429 怎麼處理

同樣是 429，處理方式不同：

| `code` | 原因 | 處理 |
|---|---|---|
| `quota_exceeded_user`、`quota_exceeded_key` | 額度用完 | 不重試，通知管理者 |
| `rate_limited_user`、`rate_limited_key` | 超過每分鐘請求數 | 等下一分鐘再試 |
| `asr_rate_limit`、`translation_rate_limit` | 上游忙碌 | 指數退避重試，設定次數上限 |

範例：`examples/node/retry.mjs`。

## 常見錯誤

| 現象 | 原因 | 處理 |
|---|---|---|
| `401 unauthorized` | 金鑰錯誤、停用或沒帶 | 看 `details.reason` |
| `400 multipart_field_order` 或連線被重置 | `params` 不在音檔之前，或用了個別表單欄位 | 見 [asr-upload.md](asr-upload.md) |
| `422 multipart_file_missing` | 沒有音檔 | part 名稱要是 `audio` |
| `400 validation_error` | 欄位錯誤或違反互斥規則 | 看 `details` |
| `413 file_too_large` | 音檔過大 | JSON 改 multipart，或切段 |
| 串流沒有 `meta` 就結束 | 中途失敗 | 見 [sse-client.md](sse-client.md) |

其他 5xx 可退避重試幾次，仍失敗就帶 `request_id` 回報。
