# 語音辨識

`POST /api/v1/audio/transcriptions`。完整欄位見 [asr](../references/asr.md)。

## 怎麼送音檔

| 音檔大小 | 方式 |
|---|---|
| 解碼後 1 MB 以內 | JSON，`audio_data` 放 Base64 |
| 15 MB 以內 | multipart |
| 更大 | 先切段，分段送出 |

沒把握時用 multipart，它涵蓋兩種大小。

## multipart 的格式

只有兩個 part，順序固定：

1. `params`：所有參數組成的 JSON 字串。
2. `audio`：音檔。

```bash
curl -sS -X POST "$ABESTAR_BASE_URL/api/v1/audio/transcriptions" \
  -H "x-api-key: $ABESTAR_API_KEY" \
  -F 'params={"language":"zh-TW","timestamp_format":"srt"}' \
  -F "audio=@sample.wav"
```

範例：`examples/node/asr-multipart.mjs`、`examples/python/asr_multipart.py`。

## 字幕

`timestamp_format` 用 `srt` 或 `webvtt` 時，字幕字串在回應的 `timestamps`。用 `json` 時看 `segments`。

## 語言

`language` 預設 `auto`。已知語言就明確指定，要用詞彙字庫時一定要指定。
