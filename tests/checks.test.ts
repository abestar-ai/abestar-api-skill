import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkEntrySize, checkInternalInfo, checkLinks, checkSecrets, checkVersion, type RepoFile } from '../scripts/lib/checks.ts';

const file = (path: string, text: string): RepoFile => ({ path, text });

test('內部資訊：命中清單就失敗', () => {
    const patterns = [/secret-vendor/i, /\bsrc\/[\w-]/];
    assert.equal(checkInternalInfo([file('guides/a.md', '底層是 Secret-Vendor')], patterns).length, 1);
    assert.equal(checkInternalInfo([file('guides/a.md', 'src/modules/a.ts')], patterns).length, 1);
    assert.deepEqual(checkInternalInfo([file('guides/a.md', 'POST /api/v1/translations/text')], patterns), []);
});

test('機密：私鑰與疑似金鑰', () => {
    assert.equal(checkSecrets([file('a.md', '-----BEGIN PRIVATE KEY-----')]).length, 1);
    assert.equal(checkSecrets([file('a.md', 'ABESTAR_API_KEY=sk_abcdefghijklmnop1234')]).length, 1);
    assert.deepEqual(checkSecrets([file('a.md', 'ABESTAR_API_KEY=your-key')]), []);
});

test('入口大小：超過 150 行失敗', () => {
    assert.equal(checkEntrySize('a\n'.repeat(151)).length, 1);
    assert.deepEqual(checkEntrySize('a\n'.repeat(150)), []);
});

test('連結：相對連結要存在，外部與錨點略過', () => {
    const files = [file('SKILL.md', '[a](guides/a.md) [b](guides/b.md) [c](https://x.y) [d](#z)'), file('guides/a.md', '[up](../SKILL.md)')];
    assert.deepEqual(checkLinks(files), ['SKILL.md: 連結不存在 guides/b.md']);
});

test('版本：三處要一致', () => {
    assert.deepEqual(checkVersion('0.1.0', '---\nversion: 0.1.0\n---\n', '## 0.1.0\n'), []);
    assert.equal(checkVersion('0.1.0', '---\nversion: 0.2.0\n---\n', '## 0.1.0\n').length, 1);
    assert.equal(checkVersion('0.1.0', '---\nversion: 0.1.0\n---\n', '## 0.0.9\n').length, 1);
});
