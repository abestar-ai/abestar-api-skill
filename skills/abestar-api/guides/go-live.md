# 上線檢查

逐項確認：

- [ ] 金鑰只放在環境變數或機密管理服務，不在程式碼、版本控制與 log。
- [ ] 正式環境用正式金鑰與 `https://abemono.abestar.com.tw`，到 Abestar 後台建立，不沿用測試金鑰。
- [ ] 瀏覽器與 App 不直接持有金鑰，經由自己的後端呼叫。
- [ ] 429 依 `code` 分開處理，見 [errors-and-retry.md](errors-and-retry.md)。
- [ ] 串流有處理兩種錯誤格式與沒有 `meta` 的情況。
- [ ] 設定請求逾時，語音辨識要預留音檔上傳與處理時間。
- [ ] log 有記錄 `error.request_id`。
- [ ] 有監控用量：`GET /api/v1/usage`，數值可能大於 100。
