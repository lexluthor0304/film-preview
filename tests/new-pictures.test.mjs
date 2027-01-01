import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { watchPictures } from "../lib/new-pictures.js";

let now = 0;
mock.method(performance, "now", () => now);
beforeEach(() => {
  now = 0;
});

function fakeVideo({ announces = true } = {}) {
  const video = { paused: false, deliver: () => {} };
  if (announces) {
    video.requestVideoFrameCallback = (callback) => {
      video.deliver = callback;
    };
  }
  return video;
}

test("60Hzの画面でも30fpsの映像は届いた分だけ描画する", () => {
  const video = fakeVideo();
  const hasNewPicture = watchPictures(video);
  video.deliver();
  let drawn = 0;
  for (let refresh = 0; refresh < 60; refresh++) {
    now += 1000 / 60;
    if (refresh % 2 === 0) video.deliver();
    if (hasNewPicture()) drawn += 1;
  }
  assert.equal(drawn, 30);
});

test("一時停止した映像は最後のフレームを一度だけ描画する", () => {
  const video = fakeVideo();
  const hasNewPicture = watchPictures(video);
  video.deliver();
  video.paused = true;
  assert.equal(hasNewPicture(), true);
  now += 5000;
  assert.equal(hasNewPicture(), false);
});

test("フレームの通知が途切れたら毎回描画して画面を止めない", () => {
  const video = fakeVideo();
  const hasNewPicture = watchPictures(video);
  video.deliver();
  hasNewPicture();
  now += 100;
  assert.equal(hasNewPicture(), false);
  now += 200;
  assert.equal(hasNewPicture(), true);
  assert.equal(hasNewPicture(), true);
  video.deliver();
  hasNewPicture();
  assert.equal(hasNewPicture(), false);
});

test("通知に対応しないブラウザでは再生中だけ毎回描画する", () => {
  const video = fakeVideo({ announces: false });
  const hasNewPicture = watchPictures(video);
  assert.equal(hasNewPicture(), true);
  assert.equal(hasNewPicture(), true);
  video.paused = true;
  assert.equal(hasNewPicture(), false);
});
