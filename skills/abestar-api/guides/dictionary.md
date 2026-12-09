# 字庫

| 型別 | 用途 | 限制 |
|---|---|---|
| `vocabulary` | 提升專有名詞準確度 | 語音辨識時 `language` 不可為 `auto` |
| `forced_replacement` | 辨識或翻譯後強制替換字串 | 不可搭配 `stream: true` |

字庫型別建立後不能改，詞條格式由型別決定，送錯回 `400 dictionary_type_mismatch`。

使用時在請求帶 `vocabulary_dictionary_id` 或 `forced_replacement_dictionary_id`。回應的 `vocabulary_used`、`forced_replacement_count` 可確認是否實際套用。

管理字庫的端點見 [dictionary](../references/dictionary.md)。
