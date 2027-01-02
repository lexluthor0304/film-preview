import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

test('アイコンとスクリーンショットは、書いてある大きさと形式のファイルがある', () => {
  const { icons, screenshots } = buildWebManifest('en');
  assert.ok(icons.some(({ purpose }) => purpose === 'maskable'));
  for (const { src, sizes, type } of [...icons, ...screenshots]) {
    const file = readFileSync(new URL(`../public${src}`, import.meta.url));
    assert.equal(type, file[0] === 0xff ? 'image/jpeg' : 'image/png', src);
    // PNG writes its size at byte 16, JPEG in its first "start of frame" segment.
    let size = [file.readUInt32BE(16), file.readUInt32BE(20)];
    if (type === 'image/jpeg') {
      let at = 2;
      while (![0xc0, 0xc2].includes(file[at + 1])) at += 2 + file.readUInt16BE(at + 2);
      size = [file.readUInt16BE(at + 7), file.readUInt16BE(at + 5)];
    }
    assert.equal(size.join('x'), sizes, src);
  }
});
