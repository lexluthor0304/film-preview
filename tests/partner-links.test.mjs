import { test } from 'node:test';
import assert from 'node:assert/strict';
import { supportedLocales } from '../lib/i18n.js';
import { getPartnerContent } from '../lib/partner-content.js';
import { converterUrl, localizedPartnerUrl, partnerOf, shopUrl } from '../lib/partner-links.js';

test('ショップへのリンクは、ショップにある言語で開き、どこから来たかが分かる', () => {
  const url = new URL(shopUrl('ja', '/processing/scan-only', 'home'));
  assert.equal(url.origin + url.pathname, 'https://shop.neoanaloglab.com/ja/processing/scan-only');
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    utm_source: 'negativeviewer',
    utm_medium: 'referral',
    utm_campaign: 'home',
  });
  assert.equal(new URL(shopUrl('zh')).pathname, '/zh');
  for (const locale of ['en', 'ru', 'ko', 'ar']) assert.equal(new URL(shopUrl(locale)).pathname, '/en');
});

test('Negative Converter も、訳のある言語で開く', () => {
  assert.equal(converterUrl('fr'), 'https://negative-converter.tokugai.com/fr/');
  for (const locale of ['en', 'ru', 'uk']) {
    assert.equal(converterUrl(locale), 'https://negative-converter.tokugai.com/');
  }
});

test('本文中のリンクは、自分たちのサイトだけを書き換える', () => {
  assert.equal(localizedPartnerUrl('https://negative-converter.tokugai.com/', 'zh', 'about'), converterUrl('zh'));
  assert.equal(localizedPartnerUrl('https://shop.neoanaloglab.com/', 'zh', 'about'), shopUrl('zh', '', 'about'));
  assert.equal(localizedPartnerUrl('https://neobox.neoanaloglab.com/', 'zh', 'about'), 'https://neobox.neoanaloglab.com/');
});

test('クリックの行き先を見分ける', () => {
  assert.equal(partnerOf(shopUrl('ja', '/processing', 'footer')), 'shop');
  assert.equal(partnerOf(converterUrl('ja')), 'converter');
  assert.equal(partnerOf('https://negativeviewer.tokugai.com/ja'), null);
  assert.equal(partnerOf('https://shop.neoanaloglab.com.example.com/'), null);
});

test('案内文は 15 言語すべてにある', () => {
  for (const locale of supportedLocales) {
    const { title, ...steps } = getPartnerContent(locale);
    assert.ok(title, locale);
    for (const key of ['converter', 'scan', 'shop']) {
      assert.equal(steps[key].length, 2, `${locale} ${key}`);
      assert.ok(steps[key].every(Boolean), `${locale} ${key}`);
    }
    if (locale !== 'en') assert.notEqual(title, getPartnerContent('en').title, locale);
  }
});
