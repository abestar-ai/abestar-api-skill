#!/usr/bin/env bash
# 用法：./install.sh --target claude|cursor|codex|agents|gemini [--dest <專案目錄>] [--global]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE="$ROOT/skills/abestar-api"
PARTS=(SKILL.md guides references examples)
START='<!-- abestar-api-skill:start -->'
END='<!-- abestar-api-skill:end -->'
target=''
dest="$PWD"
global=0

while [ $# -gt 0 ]; do
    case "$1" in
        --target) target="$2"; shift 2 ;;
        --dest) dest="$2"; shift 2 ;;
        --global) global=1; shift ;;
        *) echo "未知參數：$1" >&2; exit 1 ;;
    esac
done

copy_parts() {
    rm -rf "$1"
    mkdir -p "$1"
    for part in "${PARTS[@]}"; do cp -R "$SOURCE/$part" "$1/"; done
}

install_claude() {
    local root="$dest"
    [ "$global" -eq 1 ] && root="$HOME"
    copy_parts "$root/.claude/skills/abestar-api"
    mkdir -p "$root/.claude/commands"
    cp "$ROOT"/commands/*.md "$root/.claude/commands/"
}

# 只更新起訖標記之間，使用者自己的入口檔內容不動
install_agents_entry() {
    local file="$dest/$1"
    copy_parts "$dest/.abestar-api-skill"
    cp "$SOURCE/AGENTS.md" "$dest/.abestar-api-skill/"
    touch "$file"
    local kept
    kept="$(sed "/$START/,/$END/d" "$file")"
    {
        [ -n "$kept" ] && printf '%s\n\n' "$kept"
        printf '%s\n## Abestar API\n\n串接 Abestar API（翻譯、語音辨識、字庫、用量）時，先讀 `.abestar-api-skill/AGENTS.md`，依裡面的路由表讀對應文件。\n%s\n' "$START" "$END"
    } > "$file.tmp"
    mv "$file.tmp" "$file"
}

case "$target" in
    claude) install_claude ;;
    cursor|codex|agents|gemini)
        [ "$global" -eq 0 ] || { echo "$target 只支援專案安裝" >&2; exit 1; }
        entry=AGENTS.md
        [ "$target" = gemini ] && entry=GEMINI.md
        install_agents_entry "$entry"
        ;;
    *) echo "--target 要是 claude、cursor、codex、agents 或 gemini" >&2; exit 1 ;;
esac

echo "已安裝。驗證：問 AI「Abestar ASR 的預設模型代碼是什麼？」，答 tranc-adv-v1 就成功了。"
