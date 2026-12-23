// 把 docs/USAGE.md 轉成 PDF 說明書（public/manual.pdf，網站上的「說明書 PDF」連到這個檔案）。
// 使用說明只需要維護 USAGE.md 一份；被 <!-- pdf:skip --> … <!-- /pdf:skip --> 包住的段落不會放進 PDF。
//
//   node build-manual.mjs

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { marked } from 'marked'
import { ROOT, launchBrowser } from './lib.mjs'

const DOCS_DIR = path.join(ROOT, 'docs')
const config = JSON.parse(readFileSync(path.join(ROOT, 'config.json'), 'utf8'))
const today = new Date().toISOString().slice(0, 10)

const markdown = readFileSync(path.join(DOCS_DIR, 'USAGE.md'), 'utf8')
  .replace(/<!-- pdf:skip -->[\s\S]*?<!-- \/pdf:skip -->/g, '')
  .replace(/^# .+\n/, '') // 標題改放在封面

const html = `<!doctype html>
<html lang="zh-TW">
<head>
<meta charset="utf-8">
<base href="${pathToFileURL(DOCS_DIR)}/">
<title>北大課程試排 使用說明書</title>
<style>
  @page { size: A4; margin: 18mm 16mm 20mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, 'PingFang TC', 'Noto Sans TC', 'Microsoft JhengHei', sans-serif;
    color: #1f2333; font-size: 10.5pt; line-height: 1.75; margin: 0; }
  .cover { height: 250mm; display: flex; flex-direction: column; justify-content: center; align-items: center;
    text-align: center; page-break-after: always; }
  .cover .badge { padding: 4px 16px; border-radius: 999px; background: #ecebfb; color: #4a3b8c;
    font-size: 11pt; font-weight: 600; }
  .cover h1 { font-size: 34pt; margin: 18px 0 6px; color: #4a3b8c; letter-spacing: .04em; border: 0; }
  .cover .sub { font-size: 15pt; color: #5b6275; }
  .cover img { width: 150mm; margin-top: 16mm; border-radius: 8px; border: 1px solid #e3e6ee;
    box-shadow: 0 8px 24px rgba(15,23,42,.12); }
  .cover .meta { margin-top: 14mm; font-size: 9.5pt; color: #8b92a5; line-height: 1.8; }
  h2 { font-size: 15pt; color: #4a3b8c; margin: 26px 0 8px; padding-bottom: 4px;
    border-bottom: 2px solid #ecebfb; page-break-after: avoid; }
  /* 電腦版、手機版、常見問題各從新的一頁開始 */
  h2:nth-of-type(2), h2:nth-of-type(3), h2:nth-of-type(4) { page-break-before: always; margin-top: 0; }
  h3 { font-size: 11.5pt; margin: 18px 0 4px; page-break-after: avoid; }
  p { margin: 6px 0; }
  ul, ol { margin: 6px 0; padding-left: 1.4em; }
  li { margin: 2px 0; }
  img { display: block; max-width: 100%; max-height: 105mm; margin: 10px auto; border-radius: 6px;
    border: 1px solid #e3e6ee; page-break-inside: avoid; }
  table { border-collapse: collapse; width: 100%; margin: 10px 0; font-size: 9.5pt; page-break-inside: avoid; }
  th, td { border: 1px solid #e3e6ee; padding: 5px 9px; text-align: left; vertical-align: top; }
  th { background: #f6f7fb; white-space: nowrap; }
  td:first-child { white-space: nowrap; font-weight: 600; }
  blockquote { margin: 10px 0; padding: 8px 14px; background: #fff8e6; border-left: 4px solid #f0c96b;
    border-radius: 4px; color: #8a6109; }
  blockquote p { margin: 0; }
  code { font-family: ui-monospace, Menlo, monospace; font-size: 9.5pt; background: #f1f2f7;
    padding: 1px 5px; border-radius: 4px; }
  a { color: #4a3b8c; }
  p[align=center] { page-break-inside: avoid; }
  p[align=center] img { display: inline-block; width: 62mm; max-height: none; margin: 8px 3mm; }
</style>
</head>
<body>
  <section class="cover">
    <span class="badge">NTPU ・ 非官方課程試排工具</span>
    <h1>北大課程試排</h1>
    <div class="sub">使用說明書</div>
    <img src="assets/screenshot-light.png" alt="">
    <div class="meta">
      https://ntpu-timetable.littlechin.tw<br>
      畫面以 ${config.year} 學年第 ${config.semester} 學期為例 ・ ${today} 版
    </div>
  </section>
  ${marked.parse(markdown)}
</body>
</html>`

const browser = await launchBrowser(['--allow-file-access-from-files'])
const page = await browser.newPage()
await page.goto(pathToFileURL(path.join(DOCS_DIR, 'USAGE.md')).href) // 先進到 file:// 來源，才能載入本機圖片
await page.setContent(html, { waitUntil: 'networkidle0' })
const output = path.join(ROOT, 'public/manual.pdf')
await page.pdf({
  path: output,
  format: 'A4',
  printBackground: true,
  displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate:
    '<div style="width:100%;font-size:8px;color:#8b92a5;text-align:center;font-family:sans-serif;">北大課程試排 使用說明書　<span class="pageNumber"></span> / <span class="totalPages"></span></div>',
})
await browser.close()
console.log(`完成：${output}`)
