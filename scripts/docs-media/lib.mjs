// 截圖、錄影、產生 PDF 共用的工具

import { execFileSync, spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import puppeteer from 'puppeteer-core'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const ASSETS_DIR = path.join(ROOT, 'docs/assets')

// 網站的網址。沒有用環境變數 SITE_URL 指定時，ensureSite() 會自己建置正式版並在這個位址啟動預覽伺服器
const PREVIEW_PORT = 4179
export const SITE_URL = (process.env.SITE_URL || `http://localhost:${PREVIEW_PORT}`).replace(
  /\/$/,
  '',
)

// 建置正式版（和 CI 一樣把課程資料放進去）並啟動預覽伺服器；回傳關閉伺服器用的函式。
// 用正式版而不是開發伺服器，畫面才不會出現開發工具的浮動按鈕。
export const ensureSite = async () => {
  if (process.env.SITE_URL) return () => {}
  const alreadyRunning = await fetch(SITE_URL).then(
    () => true,
    () => false,
  )
  if (alreadyRunning)
    throw new Error(`${SITE_URL} 已經有伺服器在執行，請先關掉它（否則會截到舊版畫面）`)
  const dist = mkdtempSync(path.join(os.tmpdir(), 'ntpu-site-'))
  execFileSync('npx', ['vite', 'build', '--outDir', dist, '--emptyOutDir'], {
    cwd: ROOT,
    stdio: 'ignore',
  })
  cpSync(path.join(ROOT, 'config.json'), path.join(dist, 'config.json'))
  mkdirSync(path.join(dist, 'clawer'), { recursive: true })
  cpSync(
    path.join(ROOT, 'clawer/all_course_list.json'),
    path.join(dist, 'clawer/all_course_list.json'),
  )
  const server = spawn(
    'npx',
    ['vite', 'preview', '--outDir', dist, '--port', String(PREVIEW_PORT), '--strictPort'],
    {
      cwd: ROOT,
      stdio: 'ignore',
    },
  )
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      if ((await fetch(SITE_URL)).ok) break
    } catch {
      await sleep(200)
    }
  }
  const stop = () => {
    server.kill()
    rmSync(dist, { recursive: true, force: true })
  }
  process.on('exit', stop) // 腳本中途出錯也要把預覽伺服器關掉
  return stop
}

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean)

export const launchBrowser = async (extraArgs = []) => {
  const executablePath = CHROME_CANDIDATES.find((candidate) => existsSync(candidate))
  if (!executablePath) throw new Error('找不到 Chrome，請用環境變數 CHROME_PATH 指定執行檔位置')
  return puppeteer.launch({
    executablePath,
    headless: 'new',
    args: [
      '--hide-scrollbars',
      // 錄影時會把本機網站放進手機外框的 iframe，需要關掉「公開頁面不可連到本機」的限制
      '--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessSendPreflights',
      ...extraArgs,
    ],
  })
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// 開發伺服器會插入 Vue DevTools 的浮動按鈕，截圖／錄影時藏起來
export const HIDE_DEVTOOLS_CSS =
  '#__vue-devtools-container__, vite-error-overlay { display: none !important; }'

// 開一個乾淨的分頁（獨立的瀏覽器情境，localStorage 互不影響）
export const newPage = async (
  browser,
  { width, height, scale = 2, mobile = false, dark = false },
) => {
  const context = await browser.createBrowserContext()
  await context.overridePermissions(SITE_URL, [
    'clipboard-read',
    'clipboard-write',
    'clipboard-sanitized-write',
  ])
  const page = await context.newPage()
  await page.emulateMediaFeatures([
    { name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' },
  ])
  await page.setViewport({
    width,
    height,
    deviceScaleFactor: scale,
    isMobile: mobile,
    hasTouch: mobile,
  })
  await page.evaluateOnNewDocument((css) => {
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style')
      style.textContent = css
      document.head.appendChild(style)
    })
  }, HIDE_DEVTOOLS_CSS)
  return page
}

// 找到某個課號在清單裡的那一列
export const courseItem = (frame, courseID) =>
  frame.evaluateHandle(
    (id) =>
      [...document.querySelectorAll('.course-item')].find(
        (element) => element.querySelector('.course-id')?.textContent.trim() === id,
      ),
    courseID,
  )

// 找到課表上某門課的色塊（以課名開頭比對）
export const timetableBlock = (frame, name) =>
  frame.evaluateHandle(
    (text) =>
      [...document.querySelectorAll('.tt-block:not(.preview)')].find((element) =>
        element.querySelector('.tt-block-name')?.textContent.trim().startsWith(text),
      ),
    name,
  )

// 直接把課表寫進 localStorage（截圖時用來快速準備畫面）
export const seedSelection = async (page, courseIDs, { helpSeen = true } = {}) => {
  await page.goto(SITE_URL, { waitUntil: 'networkidle0' })
  await page.evaluate(
    async (ids, seen) => {
      const data = await (await fetch('/clawer/all_course_list.json')).json()
      const courses = ids
        .map((id) => data.data.find((course) => course.courseID === id))
        .filter(Boolean)
      localStorage.setItem(
        'Timetables',
        JSON.stringify({
          activeID: 'demo',
          timetables: [{ id: 'demo', name: '我的課表', courses }],
        }),
      )
      if (seen) localStorage.setItem('helpSeen', '1')
    },
    courseIDs,
    helpSeen,
  )
  await page.reload({ waitUntil: 'networkidle0' })
}
