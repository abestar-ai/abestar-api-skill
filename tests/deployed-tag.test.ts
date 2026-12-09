import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickDeployedTag } from '../scripts/lib/deployed-tag.ts';

test('取最新且部署成功的 tag', () => {
    const deployed = new Set(['v1.4.3', 'v1.4.2']);
    assert.equal(pickDeployedTag(['v1.4.4', 'v1.4.3', 'v1.4.2'], (t) => deployed.has(t)), 'v1.4.3');
});

test('版本號依數字排序，不是字串', () => {
    assert.equal(pickDeployedTag(['v1.4.9', 'v1.4.10'], () => true), 'v1.4.10');
});

test('略過非版本 tag', () => {
    assert.equal(pickDeployedTag(['nightly', 'v1.0.0'], () => true), 'v1.0.0');
});

test('沒有已部署的 tag 回 null', () => {
    assert.equal(pickDeployedTag(['v1.0.0'], () => false), null);
});
