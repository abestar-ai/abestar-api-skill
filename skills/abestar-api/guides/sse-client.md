# SSE 串流

翻譯與語音辨識都支援 `stream: true`，事件順序是 `head` → `chunk` → `tail` → `meta`。

## 要自己讀串流

`EventSource` 只能 GET，也不能帶 `X-API-Key`，所以不能用。用 `fetch`（Node、瀏覽器經後端）或 `requests` 的 `stream=True` 讀回應，按空行切開每則事件。

## 判斷結果

| 收到 | 意義 |
|---|---|
| `{"type":"chunk","data":"..."}` | 一段文字，`data` 是字串，要自己串接 |
| `{"type":"meta",...}` | 成功結束 |
| `{"type":"error","data":{...}}` | 業務錯誤 |
| `event: error` 加 `{"error":{...}}` | 未預期例外 |
| 連線結束但沒有 `meta` | 失敗 |

HTTP 狀態是 200 不代表成功，錯誤可能在串流中途發生。已輸出的文字不完整，呼叫端要能處理。

範例：`examples/node/translate-stream.mjs`、`examples/python/translate_stream.py`。
