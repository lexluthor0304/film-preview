import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getLightContent } from '../lib/light-content.js';
import { getDictionary, supportedLocales, translatedLocales } from '../lib/i18n.js';
import { keepScreenAwake } from '../lib/wake-lock.js';

const shape = (value) => {
  if (Array.isArray(value)) return value.map(shape);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)]));
  return typeof value === 'string' && value.trim() ? 'text' : `missing: ${value}`;
};

test('全言語のライトページが英語版と同じ構成で、空の文言がない', () => {
  const english = shape(getLightContent('en'));
  assert.ok(!JSON.stringify(english).includes('missing'));
  for (const locale of translatedLocales) assert.deepEqual(shape(getLightContent(locale)), english, locale);
});

test('ライトページの文言が英語のまま残っていない', () => {
  const english = getLightContent('en');
  for (const locale of translatedLocales) {
    const content = getLightContent(locale);
    for (const key of ['title', 'lede', 'start', 'stop', 'hint', 'viewerText', 'otherScreen']) {
      assert.notEqual(content[key], english[key], `${locale} ${key}`);
    }
  }
});

test('手順で案内するボタン名が、ビューアーの実際のボタン名と一致する', () => {
  const plain = (text) => text.replace(/[▶«»「」“”"„]/g, '').trim().toLowerCase();
  for (const locale of supportedLocales) {
    const button = plain(getDictionary(locale).viewer.startCamera);
    assert.ok(plain(getLightContent(locale).viewerText).includes(button), `${locale}: ${button}`);
  }
});

// 画面を点けたままにする機能の代わり。
function fakeBrowser(request) {
  const listeners = new Set();
  const page = { hidden: false, addEventListener: (_, fn) => listeners.add(fn), removeEventListener: (_, fn) => listeners.delete(fn) };
  const before = { document: globalThis.document, navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator') };
  globalThis.document = page;
  Object.defineProperty(globalThis, 'navigator', { value: { wakeLock: { request } }, configurable: true });
  return {
    show: () => listeners.forEach((fn) => fn()),
    listeners,
    restore: () => {
      globalThis.document = before.document;
      if (before.navigator) Object.defineProperty(globalThis, 'navigator', before.navigator);
      else delete globalThis.navigator;
    },
  };
}
const settle = () => new Promise((resolve) => setImmediate(resolve));

test('画面に戻るたびに点灯を保持し直し、終了時に解除する', async () => {
  const log = [];
  const browser = fakeBrowser(async () => {
    log.push('request');
    return { release: async () => { log.push('release'); } };
  });
  try {
    const stop = keepScreenAwake((on) => log.push(on));
    await settle();
    browser.show();
    await settle();
    stop();
    assert.deepEqual(log, ['request', true, 'request', true, 'release']);
    assert.equal(browser.listeners.size, 0);
  } finally {
    browser.restore();
  }
});

test('点灯を保持できない場合は知らせ、要求中に終了した場合はすぐ解除する', async () => {
  const log = [];
  const refused = fakeBrowser(async () => { throw new DOMException('battery saver', 'NotAllowedError'); });
  try {
    keepScreenAwake((on) => log.push(on));
    await settle();
    assert.deepEqual(log, [false]);
  } finally {
    refused.restore();
  }
  let released = 0;
  const slow = fakeBrowser(() => new Promise((resolve) => setImmediate(() => resolve({ release: async () => { released++; } }))));
  try {
    keepScreenAwake(() => log.push('late'))();
    await settle();
    await settle();
    assert.equal(released, 1);
    assert.deepEqual(log, [false]);
  } finally {
    slow.restore();
  }
});
