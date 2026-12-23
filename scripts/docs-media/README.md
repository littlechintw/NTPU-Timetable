# 說明文件素材產生器

這個資料夾的腳本會用無頭 Chrome 實際操作網站，自動產生說明文件要用的素材。介面有改動時重跑一次，截圖、影片、說明書就會跟著更新，不用手動重拍。

和網站本身的相依套件分開（有自己的 `package.json`），不會影響網站的建置。

## 需求

- Node.js 20 以上、已在專案根目錄執行過 `npm install`
- Google Chrome（找不到時用環境變數 `CHROME_PATH` 指定）
- 錄影需要 [ffmpeg](https://ffmpeg.org/)；旁白使用 macOS 內建的 `say`（台灣中文語音「美佳」）。其他作業系統會自動產生沒有旁白的版本

## 使用

```sh
cd scripts/docs-media
npm install

npm run screenshots   # docs/assets/*.png
npm run manual        # public/manual.pdf（由 docs/USAGE.md 轉出）
npm run video         # docs/assets/tutorial.mp4、tutorial-preview.gif
npm run all           # 以上全部
```

腳本會自己建置正式版網站並啟動暫時的預覽伺服器（`localhost:4179`），不需要先開 `npm run dev`。想對著別的網址執行，用 `SITE_URL=https://… npm run screenshots`。

| 腳本 | 產出 | 說明 |
| --- | --- | --- |
| `capture-screenshots.mjs` | `docs/assets/*.png` | 使用說明裡的所有截圖（電腦版、手機版、深色模式） |
| `build-manual.mjs` | `public/manual.pdf` | 把 `docs/USAGE.md` 加上封面轉成 A4 的 PDF；`<!-- pdf:skip -->` 包住的段落不會放進 PDF |
| `record-tutorial.mjs` | `docs/assets/tutorial.mp4`、`tutorial-preview.gif` | 1920×1080 教學影片（字幕＋旁白），以及放在 README 的精華 GIF |

## 修改影片內容

`record-tutorial.mjs` 裡每一個 `scene(page, '字幕文字', async () => { …操作… })` 就是影片的一段：字幕文字同時也是旁白，段落會至少停留到旁白講完。要增減內容就增減 `scene`。

- 影片裡示範用的課號（例如 `U1066`）每學期可能不同，換學期後若腳本找不到課程，請換成當學期存在的課號。
- 不想要旁白：`NO_VOICE=1 npm run video`。換語音：`TTS_VOICE=Meijia`（`say -v '?'` 可列出可用語音）。
- 腳本結束時會印出每一段的開始時間，可以拿來寫 YouTube 的章節。

## 上傳 YouTube 之後

把影片網址填進 `src/config/links.ts` 的 `TUTORIAL_VIDEO_URL`，網站「使用說明」視窗就會出現「教學影片」按鈕；`README.md` 和 `docs/USAGE.md` 裡連到 `docs/assets/tutorial.mp4` 的連結也可以一併換成 YouTube 網址。
