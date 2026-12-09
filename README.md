# Abestar API Skill

讓 AI 寫程式工具正確串接 Abestar API：文字翻譯、語音辨識、SSE 串流、字庫與用量。

An Agent Skill that teaches AI coding tools (Claude Code, Codex, Cursor, GitHub Copilot, Gemini CLI) how to integrate the Abestar API correctly: text translation, speech-to-text, SSE streaming, custom dictionaries and usage. Install it, then ask your assistant something like "integrate Abestar speech-to-text in Python and output SRT". It follows the API's request rules, error codes and retry guidance instead of guessing field names. Licensed under MIT.

## 安裝

**Claude Code**（插件，含 `/abestar-*` 指令）

```text
/plugin marketplace add abestar-ai/abestar-api-skill
/plugin install abestar-api@abestar-ai
```

**Codex、Cursor、GitHub Copilot、Gemini CLI 等支援 Agent Skills 的工具**

```bash
npx skills add abestar-ai/abestar-api-skill
```

| 工具 | 安裝方式 | 實測 |
|---|---|---|
| Claude Code | 插件市集 | 從 GitHub 安裝後問預設模型代碼，答對並引用 skill 檔案 |
| Codex | `npx skills add` | 同上（Codex CLI 0.175.0），讀的是 `.agents/skills/abestar-api` |
| Cursor、GitHub Copilot、Gemini CLI | `npx skills add` | 未實測 |

**手動安裝**（固定版本、或工具不在上面）

```bash
git clone --branch v0.2.1 https://github.com/abestar-ai/abestar-api-skill
cd <你的專案>
../abestar-api-skill/install.sh --target <target>
```

| 工具 | target | 寫入 | 實測 |
|---|---|---|---|
| Claude Code | `claude` | `.claude/skills/`、`.claude/commands/` | 12 題評測 |
| Gemini CLI | `gemini` | `GEMINI.md` 入口 | 安裝＋冒煙測試 |
| 其他讀 `AGENTS.md` 的工具 | `agents` | `AGENTS.md` 入口 | 用 Gemini CLI 讀 `AGENTS.md` 冒煙測試 |

`cursor`、`codex` 與 `agents` 相同；手動安裝的這三個 target 尚未用該工具實測（Codex 用 `npx skills add` 已實測）。除了 Claude Code，其他都只支援專案安裝；Claude Code 可加 `--global` 裝到使用者目錄。Gemini CLI 第一次在專案開啟時要信任該資料夾，入口檔才會載入。

**確認安裝成功**：問 AI「Abestar ASR 的預設模型代碼是什麼？」，答 `tranc-adv-v1` 就代表已載入。這個代碼在網路上查得到，工具若會上網搜尋，請確認它讀的是 skill 檔案而不是搜尋結果。

## 使用

```bash
export ABESTAR_API_KEY=your-key
export ABESTAR_BASE_URL=https://abemono.abestar.com.tw
```

接著用自然語言描述需求，例如「幫我用 Python 串 Abestar 語音辨識，把音檔轉成 SRT」。

Claude Code 另有 `/abestar-translate`、`/abestar-asr`、`/abestar-debug`、`/abestar-go-live`。

## 評測結果

2026-11-06，v0.1.0，12 題 × Node、Python × 每題 3 次，AI 寫的程式實際對 mock server 執行（原始結果在 `evals/results/`）：

| 模型 | 只給正確文件 | 裝 skill | 估算成本（API 等值） | 中位對話輪數 |
|---|---|---|---|---|
| Sonnet | 72/72 | 72/72 | US$8.24 → 6.63 | 3–4 → 8–9 |
| Haiku | 72/72 | 71/72 | US$0.63 → 0.54 | 4 → 10 |

裝 skill 沒有提高通過率，成本約低 14–20%，但對話輪數較多。Skill 的價值是不用自己找文件、版本可固定，不是比文件更準。尚未對實際服務跑契約測試。

## 維護

```bash
npm test                 # 單元、mock、範例、安裝
npm run check            # 內部資訊、機密、生成檔、連結、版本
node scripts/sync-from-mono.ts --repo <mono> --ref <tag>
node evals/run.ts --arm skill --lang node
```

`skills/abestar-api/references/` 由同步腳本生成，不可手改。

`npm run check` 需要內部資訊掃描清單：本機放 `.internal-patterns`（一行一個 regex，不進版控），CI 放 `INTERNAL_SCAN_PATTERNS` secret。同步要在能連到內部 repo 的環境執行。

## 授權

MIT，見 [LICENSE](LICENSE)。
