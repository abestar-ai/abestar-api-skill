## 字庫（Dictionary）

字庫分兩種型別，**建立後不可變更**，且詞條格式取決於型別：

| `type`               | 用途                             | 詞條格式                                     |
| :------------------- | :------------------------------- | :------------------------------------------- |
| `vocabulary`         | 詞彙對照，提升術語一致性         | `{ "variants": { "<語言碼>": "<詞>" , … } }` |
| `forced_replacement` | 強制字串替換（辨識／翻譯後套用） | `{ "language", "from", "to", "case_sensitive"? }` |

**送錯格式會回 `400 dictionary_type_mismatch`。** 詞條的 body 由字庫型別決定，呼叫端要先知道這個字庫是哪一種 —— 建立時決定，之後不能改。

### 字庫管理

#### POST · /api/v1/dictionaries

POST **建立字庫** 需 API Key

| 欄位          | 必填 | 型別   | 限制                                     |
| :------------ | :--- | :----- | :--------------------------------------- |
| `name`        | 是   | string | 1–100 字元，**同一帳戶內不可重複**       |
| `type`        | 是   | string | `vocabulary` / `forced_replacement`      |
| `description` | 否   | string | 至多 500 字元                            |

名稱重複回 `409 duplicate_name`。

#### GET · /api/v1/dictionaries

GET **字庫列表** 需 API Key

| Query   | 型別   | 限制                          | 預設 |
| :------ | :----- | :---------------------------- | :--- |
| `type`  | string | `vocabulary` / `forced_replacement` | —（不篩選）|
| `page`  | number | 正整數                        | `1`  |
| `limit` | number | 1–100                         | `20` |

#### GET · /api/v1/dictionaries/{id}

GET **取得單一字庫** 需 API Key

不存在或不屬於本帳戶皆回 `404 dictionary_not_found`。

#### PATCH · /api/v1/dictionaries/{id}

PATCH **更新字庫** 需 API Key

只能改 `name`（1–100）與 `description`（≤500）。**`type` 不可變更。** 兩個欄位都沒給會被拒絕。

#### DELETE · /api/v1/dictionaries/{id}

DELETE **刪除字庫** 需 API Key

字庫連同其下所有詞條一併刪除。

### 詞條管理

#### POST · /api/v1/dictionaries/{dictId}/terms

POST **新增詞條** 需 API Key

**vocabulary 字庫**

```json
{ "variants": { "zh-TW": "伺服器", "en-US": "server" } }
```

| 欄位       | 必填 | 限制                                                            |
| :--------- | :--- | :-------------------------------------------------------------- |
| `variants` | 是   | 至少一組；**key 必須是有效語言代碼**，value 不可為空字串         |

**forced_replacement 字庫**

```json
{ "language": "zh-TW", "from": "伺服氣", "to": "伺服器", "case_sensitive": false }
```

| 欄位             | 必填 | 型別    | 限制                     | 預設    |
| :--------------- | :--- | :------ | :----------------------- | :------ |
| `language`       | 是   | string  | 有效語言代碼             | —       |
| `from`           | 是   | string  | 1–100 字元               | —       |
| `to`             | 是   | string  | 1–100 字元               | —       |
| `case_sensitive` | 否   | boolean | —                        | `false` |

重複詞條回 `409 duplicate_term`。

#### GET · /api/v1/dictionaries/{dictId}/terms

GET **詞條列表** 需 API Key

| Query   | 型別   | 限制   | 預設 |
| :------ | :----- | :----- | :--- |
| `page`  | number | 正整數 | `1`  |
| `limit` | number | 1–100  | `50` |

⚠️ 詞條列表的預設筆數是 **50**，與字庫列表的 **20** 不同。

#### POST · /api/v1/dictionaries/{dictId}/terms/batch

POST **批次新增詞條** 需 API Key

Body 是詞條**陣列**，單次最多 **250 筆**，每一筆的格式與單筆新增相同。

**批次不是全有全無。** 回應會告知實際成功筆數；重複或格式不符的個別項目會被略過，其餘照常寫入。呼叫端請以回應的成功數為準，不要假設「沒報錯就是全部寫入」。

#### POST · /api/v1/dictionaries/{dictId}/terms/batch-delete

POST **批次刪除詞條** 需 API Key

```json
{ "ids": ["<uuid>", "<uuid>"] }
```

`ids` 為 UUID 陣列，**1–250 筆**。

#### GET · /api/v1/dictionaries/{dictId}/terms/{termId}

GET **取得單一詞條** 需 API Key

不存在回 `404 term_not_found`。

#### PATCH · /api/v1/dictionaries/{dictId}/terms/{termId}

PATCH **更新詞條** 需 API Key

欄位與新增相同，皆為選填，但**至少要給一個**。body 格式一樣取決於字庫型別。

#### DELETE · /api/v1/dictionaries/{dictId}/terms/{termId}

DELETE **刪除詞條** 需 API Key
