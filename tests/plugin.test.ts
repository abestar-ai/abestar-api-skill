import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const json = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const pkg = json('package.json');

test('plugin.json：名稱、版本、授權與 package.json 一致', () => {
    const plugin = json('.claude-plugin/plugin.json');
    assert.equal(plugin.name, 'abestar-api');
    assert.equal(plugin.version, pkg.version);
    assert.equal(plugin.license, 'MIT');
    assert.ok(existsSync('LICENSE'));
});

test('marketplace.json：指向 repo 根目錄的同名插件', () => {
    const market = json('.claude-plugin/marketplace.json');
    assert.ok(market.owner?.name);
    assert.deepEqual(market.plugins.map((p: { name: string; source: string }) => [p.name, p.source]), [['abestar-api', './']]);
});

test('skill 放在 skills/<name>/，frontmatter 名稱與目錄同名', () => {
    const skill = readFileSync('skills/abestar-api/SKILL.md', 'utf8');
    assert.match(skill, /^name: abestar-api$/m);
});
