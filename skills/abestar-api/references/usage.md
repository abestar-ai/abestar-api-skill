## GET · /api/v1/usage

GET **用量查詢** 需 API Key

**功能說明**：查詢當期的配額使用百分比，分別提供帳戶層級（user）與目前 API Key 層級（key）的結果。此端點為唯讀，**不會扣減配額**，亦不計入每分鐘請求數（RPM），可供用戶端定期查詢並顯示用量。

**請求參數**：無

**cURL 呼叫範例**

```bash
curl -sS "$BASE_URL/api/v1/usage" \
  -H "x-api-key: $API_KEY"
```

**回應**：`200 OK`

```json
{
  "user_percent": 0,
  "key_percent": 0
}
```

| 欄位           | 型別   | 說明                                                     |
| :------------- | :----- | :------------------------------------------------------- |
| `user_percent` | number | 帳戶當期**已使用**配額百分比（`used ÷ userCap × 100`）   |
| `key_percent`  | number | 此 API Key 當期**已使用**配額百分比（`used ÷ keyCap × 100`）|

**數值可能大於 100**：本端點**不做上限裁切**。實際扣減量在請求完成後結算，若結算值大於事前預扣值，百分比就會超過 100 —— 這是忠實反映，不是錯誤。用戶端請勿假設回傳值落在 0–100。

## GET · /api/v1/usage/requests

GET **每筆請求用量** 需 API Key

**功能說明**：列出**目前這把 API Key** 每一筆請求的用量，新的在前。同帳戶其他金鑰的請求不會出現。與用量百分比相同，此端點唯讀、**不扣配額**，也不計入 RPM。

**請求參數**（query string）：

| 欄位     | 必填 | 型別    | 允許值與限制                                             | 預設值            |
| :------- | :--- | :------ | :------------------------------------------------------- | :---------------- |
| `from`   | 否   | string  | `YYYY-MM-DD`（台北時間的日期），含當天                   | `to` 往前 29 天   |
| `to`     | 否   | string  | `YYYY-MM-DD`（台北時間的日期），含當天                   | 今天              |
| `limit`  | 否   | integer | 1–100                                                    | `50`              |
| `cursor` | 否   | string  | 上一頁回傳的 `next_cursor`，原樣帶回                     | —                 |

`from` 到 `to` 最長 **90 天**；`from` 晚於 `to`、日期格式錯誤、`limit` 超出範圍或 `cursor` 無效，皆回 `400 validation_error`。

**cURL 呼叫範例**

```bash
curl -sS "$BASE_URL/api/v1/usage/requests?from=2026-11-01&to=2026-11-18&limit=20" \
  -H "x-api-key: $API_KEY"
```

**回應**：`200 OK`

```json
{
  "requests": [
    {
      "id": "0b1f6c1e-7c1a-4d55-9a57-2f6f6b0c9d11",
      "created_at": "2026-11-18T02:15:04.123Z",
      "model": "tranc-adv-v1",
      "success": true,
      "usage_unit": 24580000
    }
  ],
  "next_cursor": "MTc2MzQ0..."
}
```

| 欄位                    | 型別             | 說明                                                                 |
| :---------------------- | :--------------- | :------------------------------------------------------------------- |
| `requests[].id`         | string           | 這筆用量紀錄的識別碼                                                 |
| `requests[].created_at` | string           | 請求時間（ISO 8601，UTC）                                            |
| `requests[].model`      | string \| `null` | 請求使用的模型代碼；`tranc-` 開頭為語音辨識，`PSSC-V` 開頭為翻譯     |
| `requests[].success`    | boolean          | 請求是否成功完成                                                     |
| `requests[].usage_unit` | number           | 這筆請求實際扣除的用量單位，與即時串流 `finished` 訊息的 `usage_unit` 同一單位 |
| `next_cursor`           | string \| `null` | 還有下一頁時，帶進下一次請求的 `cursor`；`null` 表示已是最後一頁     |

即時串流不是一條連線一筆：語音每 60 秒記一筆，帶 `target_language` 時每句譯文另記一筆。
