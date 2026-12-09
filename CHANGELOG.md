# Changelog

## 0.2.1

README 補上各工具的實測狀態：Codex 用 `npx skills add` 安裝已實測。

## 0.2.0

改成插件結構：Claude Code 可用 `/plugin marketplace add` 安裝，其他工具可用 `npx skills add`。Skill 移到 `skills/abestar-api/`，加上 MIT 授權。

## 0.1.0

第一版：文字翻譯、語音辨識、SSE、字庫、用量（含每筆請求用量查詢）。支援 Claude Code、Gemini CLI，以及讀 `AGENTS.md` 的工具（Cursor、Codex 等）。API 文件同步自 Abestar API v1.4.7。
