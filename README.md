# Negative Viewer

Negative Viewer is a free browser-based tool for previewing film negatives as positive images in real time. It uses the device camera, inverts the video frame locally in the browser, and never uploads the camera feed.

Live site: https://negativeviewer.tokugai.com

## What It Does

- Converts 35mm, 120, 4x5, APS, 110, and other backlit negatives into a live positive preview.
- Runs in modern mobile and desktop browsers with camera access.
- Captures frames into a gallery that survives a reload, shows them at full size to check sharpness, and saves them as JPEG or lossless PNG.
- Captures a whole roll by itself: each frame is taken once it has been held still, numbered, and put on a contact sheet.
- Provides multilingual guide pages for viewing, digitizing, and comparing film workflows.
- Publishes SEO and AI-readable surfaces including `robots.txt`, `sitemap.xml`, JSON-LD, and `llms.txt`.

## Privacy

The camera stream stays on the user's device. Processing is done with Web APIs in the browser, and the app does not expose an upload endpoint for video or photo data. Captured frames are kept in the browser's own storage (IndexedDB) for up to 7 days, or until the user deletes them.

## Content

- `/` - live negative viewer and summary FAQ
- `/light` - turns a spare screen into a backlight: full-screen white that stays on
- `/how-to-use` - setup, lighting, focus, browser compatibility, and saving
- `/faq` - privacy, supported formats, color cast, browser, and workflow answers
- `/guides/film-negatives` - film negative basics, formats, storage, and viewing
- `/guides/digitize-35mm` - browser, phone, camera scanning, and flatbed workflows
- `/guides/film-vs-digital` - practical comparison of film and digital photography
- `/llms.txt` - compact context file for AI assistants and answer engines

Localized versions are available under each locale prefix in `lib/i18n.js`, such as `/zh` or `/ja`.

## Development

```sh
npm install
npm run dev
```

Camera access requires HTTPS or `localhost`. For local HTTPS testing:

```sh
npm run dev:https
```

## Validation

```sh
npm run lint
npm run build
```

## Tech Stack

- Next.js 15 App Router
- React 19
- `getUserMedia`
- Canvas 2D and WebGL image processing

## Design

The interface follows Apple's Human Interface Guidelines and takes its tones from a silver print: paper, black and greys, in the light or dark appearance of the system. The viewer and the large photos are always dark. Two colors have a meaning of their own: amber numbers the frames, like the edge print on film, and red marks what is switched on, like a grease pencil on a contact sheet. Colors, text sizes and spacing are variables at the top of `app/globals.css`.

Links to the Neo Analog Lab shop and to Negative Converter come from `lib/partner-links.js`. It picks the visitor's language and adds UTM parameters to shop links. Clicks are counted as `partner_click`, with the destination and the place of the link.

## License

MIT

## 片基の自動校正

カメラが動いている間、裏側で片基を探し続けます。探している間も撮影・静止・調整は使えます。
均一で未飽和の候補のうち、裸の光源に接しているものを片基とみなし、3フレームの色の一致を確認して採用します。
光源が見えない場合は、2秒ほど変わらないことを確かめてから採用します。露出とホワイトバランスは、片基が見つかってから固定します。
採用後も確認を続けます。机や壁の色を誤って採用していた場合や、固定した露出が画面に合わなくなった場合は、固定を解除して探し直します。
片縁を少し入れて撮影してください。白黒フィルムらしい画面では、白黒モードへの切り替えを案内します。
判定は `lib/base-tracker.js`、カメラの操作は `lib/camera-calibration.js` にあります。

均一な橙色の被写体と片基を完全に識別できるわけではありません。
白黒フィルムでは、光源が飽和していないと光源そのものを片基とみなし、暗部がやや明るく出ることがあります。

手動校正では元の負片を静止表示し、片縁をタップまたはドラッグして拡大確認できます。
過曝・ほぼ全黒の領域は確認できません。粒子や模様は警告を表示し、手動で片基と確認できる場合は適用できます。
キャンセルすると以前の補正を保持します。
カメラの露出とホワイトバランスを固定できないブラウザでは、その状態を明示します。

```sh
npm run test
```

回帰テストは光源混入、過曝、片縁、模様、複数フレームの一致、カメラ制約の無視、キャンセルに加え、誤採用からの復帰と露出の固定・解除を検証します。
実際の色再現・長時間の安定性は、実機と実フィルムを同じ光源で比較して確認してください。
