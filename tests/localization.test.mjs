import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getLocalizedGuideFaqs, localizedSourceTitles } from '../lib/guide-seo.js';
import { getLocalizedPage } from '../lib/localized-content.js';
import { defaultLocale, getDictionary, translatedLocales } from '../lib/i18n.js';

const coreGuides = ['/guides/film-negatives', '/guides/digitize-35mm', '/guides/film-vs-digital'];

test('全翻訳言語にガイド出典の見出しがあり、英語のままではない', () => {
  for (const locale of translatedLocales) {
    const title = localizedSourceTitles[locale];
    assert.ok(title, `${locale} に見出しがない`);
    assert.notEqual(title, localizedSourceTitles.en, `${locale} の見出しが英語のまま`);
  }
});

test('全翻訳言語で中核ガイド3本それぞれにFAQが3問以上ある', () => {
  for (const locale of translatedLocales) {
    for (const path of coreGuides) {
      const faqs = getLocalizedGuideFaqs(path, locale);
      assert.ok(faqs.length >= 3, `${locale} ${path} のFAQが ${faqs.length} 問`);
      for (const { q, a } of faqs) assert.ok(q && a, `${locale} ${path} に空のFAQ`);
    }
  }
});

test('全翻訳言語のビューアー文言が英語版と同じキーで揃っている', () => {
  const english = getDictionary(defaultLocale).viewer;
  for (const locale of translatedLocales) {
    const viewer = getDictionary(locale).viewer;
    assert.deepEqual(Object.keys(viewer).sort(), Object.keys(english).sort(), locale);
    for (const [key, text] of Object.entries(viewer)) assert.ok(typeof text === 'string' && text, `${locale} ${key}`);
  }
});

test('ぼやけたときの説明が全翻訳言語にあり、画面のボタン名と一致する', () => {
  for (const locale of translatedLocales) {
    const { zoom, adjust: label } = getDictionary(locale).viewer;
    const adjust = label.replaceAll('\u00AD', ''); // ボタンの幅が足りないときだけ見える改行位置
    const { problems } = getLocalizedPage(locale, 'howTo');
    assert.equal(problems.length, 4, locale);
    assert.ok(problems.some(({ text }) => text.includes(zoom) && text.includes(adjust)), `${locale}: ${zoom} / ${adjust}`);
  }
});
