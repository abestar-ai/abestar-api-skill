## 通用約定

### Base URL 與路由分層

| 項目     | 值                                |
| :------- | :-------------------------------- |
| Base URL | `https://abemono.abestar.com.tw`  |

本文件其餘部分以**相對路徑**描述端點，實際呼叫時接在 Base URL 之後。

路由前綴決定**認證方式**，共三層：

| 前綴        | 認證                          | 用途                                       |
| :---------- | :---------------------------- | :----------------------------------------- |
| `/auth/*`   | 無（公開）                    | 登入、換發 token、金鑰驗證                 |
| `/jwt/*`    | `Authorization: Bearer <JWT>` | 帳戶自助管理：金鑰 CRUD、個人資料、登入階段 |
| `/api/v1/*` | `X-API-Key`                   | **服務呼叫**：翻譯、語音辨識、字庫、用量   |

**兩種憑證用途不同，不能互換。** JWT 代表「這個人」，用來管理帳號與金鑰；API Key 代表「這支程式」，用來呼叫服務。客戶端整合服務時使用的是 **API Key**。

### Request Headers

| Header          | 何時需要             | 值                                         |
| :-------------- | :------------------- | :----------------------------------------- |
| `X-API-Key`     | 所有 `/api/v1/*`     | 客戶登入 Abestar 後台後自行建立的金鑰      |
| `Authorization` | 所有 `/jwt/*`        | `Bearer <access token>`                    |
| `Content-Type`  | 有 request body 時   | `application/json` 或 `multipart/form-data` |

### SSE 串流機制

部分端點支援 `stream=true`，改以 Server-Sent Events 逐段回傳。

**回應標頭**：`Content-Type: text/event-stream`、`Cache-Control: no-cache`、`Connection: keep-alive`、`X-Accel-Buffering: no`

**事件順序**：`head` → `chunk`（一至多則）→ `tail` → `meta`。各服務的 `data` 結構見各自端點章節。

🔴 **錯誤有兩種格式，而且都和正常封包不同，client 必須分別處理。**

| | 送出的內容 |
| :--- | :--- |
| 正常封包 | `data: {"type":"head",...}\n\n` —— **沒有** `event:` 欄位，種類寫在 JSON 的 `type` 裡 |
| 業務錯誤（上游失敗、內容過濾等） | `data: {"type":"error","data":{"code":...}}\n\n` —— **沒有** `event:` 欄位，和正常封包同一條路徑 |
| 未預期例外 | `event: error\ndata: {"error":{"code":...}}\n\n` —— **有**具名 `event:` 欄位，內容包在 `error` 內 |

⚠️ `EventSource` 只能發 GET 也不能帶 header，呼叫這些端點要用 `fetch` 讀取回應串流，並自行解析 `event:` 與 `data:`。沒有收到 `meta` 就結束，一律視為失敗。

兩種錯誤的欄位都是 `code` / `message` / `details` / `request_id`，見錯誤回應格式。

### JSON 與 SSE 如何選擇

| 情境                                   | 建議 |
| :------------------------------------- | :--- |
| 需要完整結果才能繼續（存檔、後處理）   | JSON |
| 要讓使用者盡快看到逐段輸出（即時字幕） | SSE  |
| 需要伺服器端後處理（如強制替換字庫）   | JSON —— 串流模式不支援輸出後處理 |
