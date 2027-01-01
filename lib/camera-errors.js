// Sorts getUserMedia failures into the few cases the viewer can give advice on.
export function cameraErrorKind(err) {
  switch (err?.name) {
    case "NotAllowedError":
    case "SecurityError":
      return "permission";
    case "NotFoundError":
    case "OverconstrainedError":
      return "no_camera";
    case "NotReadableError":
    case "AbortError":
      return "busy";
    default:
      return "other";
  }
}

// Browsers built into chat and social apps, plus Android WebViews ("; wv)").
// Most of them block the camera whatever the visitor allows on the page.
const IN_APP_BROWSER =
  /MicroMessenger|\bQQ\/|Weibo|DingTalk|AlipayClient|FBAN|FBAV|FB_IAB|Instagram|Barcelona|\bLine\/|KAKAOTALK|NAVER\(inapp|musical_ly|BytedanceWebview|TikTok|Twitter|Snapchat|Pinterest|LinkedInApp|; wv\)/i;

export function isInAppBrowser(userAgent = "") {
  return IN_APP_BROWSER.test(userAgent);
}
