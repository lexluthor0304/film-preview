import { test } from 'node:test';
import assert from 'node:assert/strict';
import { supportedLocales } from '../lib/i18n.js';
import { buildWebManifest } from '../lib/web-manifest.js';

test('インストールしたアプリは、追加したときの言語で開く', () => {
  assert.equal(buildWebManifest('en').start_url, '/');
  assert.equal(buildWebManifest('zh').start_url, '/zh');
  assert.deepEqual(
    buildWebManifest('ja').shortcuts.map(({ name, url }) => [name, url]),
    [['ライトボックス', '/ja/light'], ['使い方', '/ja/how-to-use'], ['FAQ', '/ja/faq']],
  );
  assert.equal(buildWebManifest('he').dir, 'rtl');
});

test('どの言語でも同じアプリとして扱われ、文言が欠けていない', () => {
  for (const locale of supportedLocales) {
    const manifest = buildWebManifest(locale);
    assert.equal(manifest.id, '/', locale);
    assert.equal(manifest.name, buildWebManifest('en').name, locale);
    assert.ok(manifest.start_url.startsWith(manifest.scope), locale);
    for (const text of [manifest.description, manifest.screenshots[0].label, ...manifest.shortcuts.map((s) => s.name)]) {
      assert.ok(text, `${locale} に空の文言`);
    }
  }
});
