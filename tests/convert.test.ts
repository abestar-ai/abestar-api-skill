import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convertFragment } from '../scripts/lib/convert.ts';

test('移除多行註解，內部路徑不殘留', () => {
    const out = convertFragment('<!--\n  src/modules/asr/x.ts:1\n  INTERNAL_NOTES\n-->\n\n## 標題\n');
    assert.equal(out, '## 標題\n');
});

test('移除 span 錨點與 div，保留內容', () => {
    const out = convertFragment('## 語音 <span id="sec-asr"></span>\n\n<div class="rule">\n\n內容\n\n</div>\n');
    assert.equal(out, '## 語音\n\n內容\n');
});

test('移除行內標籤 span，保留文字', () => {
    const out = convertFragment('<span class="method post">POST</span> **語音轉文字**\n');
    assert.equal(out, 'POST **語音轉文字**\n');
});

test('程式碼區塊內的內容不動', () => {
    const md = '```html\n<div class="x"><!-- keep --></div>\n```\n';
    assert.equal(convertFragment(md), md);
});

test('保留表格', () => {
    const md = '| a | b |\n| :-- | :-- |\n| 1 | 2 |\n';
    assert.equal(convertFragment(md), md);
});

test('站內錨點連結改成純文字', () => {
    assert.equal(convertFragment('見[SSE 串流機制](#sec-sse)。\n'), '見SSE 串流機制。\n');
});
