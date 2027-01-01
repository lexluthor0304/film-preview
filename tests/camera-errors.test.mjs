import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cameraErrorKind, isInAppBrowser } from '../lib/camera-errors.js';

test('getUserMedia の例外を案内できる種類にまとめる', () => {
  const kinds = {
    NotAllowedError: 'permission',
    SecurityError: 'permission',
    NotFoundError: 'no_camera',
    OverconstrainedError: 'no_camera',
    NotReadableError: 'busy',
    AbortError: 'busy',
    TypeError: 'other',
  };
  for (const [name, kind] of Object.entries(kinds)) assert.equal(cameraErrorKind({ name }), kind);
  assert.equal(cameraErrorKind(undefined), 'other');
});

test('アプリ内ブラウザを見分ける', () => {
  for (const ua of [
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.53(0x18003531) NetType/WIFI Language/zh_CN',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.17.0',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22A3354 Instagram 355.0.0.24.108 (iPhone15,2; iOS 18_0)',
    'Mozilla/5.0 (Linux; Android 14; SM-S918B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/129.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/485.0.0.70.77;]',
  ]) assert.ok(isInAppBrowser(ua), ua);
});

test('通常のブラウザをアプリ内ブラウザと誤認しない', () => {
  for (const ua of [
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    'Mozilla/5.0 (Linux; U; Android 13; zh-cn) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/109.0.5414.86 MQQBrowser/14.9 Mobile Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0',
    '',
  ]) assert.equal(isInAppBrowser(ua), false, ua);
});
