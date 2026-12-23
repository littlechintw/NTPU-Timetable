// 產生說明文件用的截圖（docs/assets/*.png）。
//
//   node capture-screenshots.mjs

import { mkdirSync } from 'node:fs'
import path from 'node:path'
import {
  ASSETS_DIR,
  SITE_URL,
  courseItem,
  ensureSite,
  launchBrowser,
  newPage,
  seedSelection,
  sleep,
  timetableBlock,
} from './lib.mjs'

mkdirSync(ASSETS_DIR, { recursive: true })
const out = (name) => path.join(ASSETS_DIR, `${name}.png`)

const DESKTOP = { width: 1280, height: 800 }
const MOBILE = { width: 390, height: 780, mobile: true }
// 互不衝堂、涵蓋必修／選修／通識的一組示範課程
const DEMO_COURSES = ['U1066', 'U4154', 'U1183', 'U1043', 'U1117', 'U4194']

const search = async (page, keyword) => {
  const clear = await page.$('.clear-input')
  if (clear) await clear.click()
  await page.type('[data-tour=search-input]', keyword)
  await sleep(500)
}

const clickByText = (page, selector, text) =>
  page.evaluate(
    (sel, label) =>
      [...document.querySelectorAll(sel)]
        .find((element) => element.textContent.trim() === label)
        ?.click(),
    selector,
    text,
  )

const stopSite = await ensureSite()
const browser = await launchBrowser()

// --- 桌面版 ---
{
  // 第一次開啟：使用說明視窗
  const page = await newPage(browser, DESKTOP)
  await page.goto(SITE_URL, { waitUntil: 'networkidle0' })
  await page.waitForSelector('[data-tour=help-close]')
  await page.screenshot({ path: out('help') })
  await page.browserContext().close()
}

for (const dark of [false, true]) {
  const page = await newPage(browser, { ...DESKTOP, dark })
  await seedSelection(page, DEMO_COURSES)
  await search(page, '會計學')
  await page.screenshot({ path: out(dark ? 'screenshot-dark' : 'screenshot-light') })
  if (dark) {
    await page.browserContext().close()
    continue
  }

  // 滑鼠停在搜尋結果上：課表出現虛線預覽
  await (await courseItem(page, 'U1206')).hover()
  await sleep(300)
  await page.screenshot({ path: out('preview') })

  // 衝堂：清單標示與紅色預覽
  await (await courseItem(page, 'U1047')).hover()
  await sleep(300)
  await page.screenshot({ path: out('conflict-preview') })

  // 篩選面板
  await page.mouse.move(900, 700)
  await page.click('.clear-input')
  await page.click('[data-tour=filter-toggle]')
  await clickByText(page, '.filter-btn', '大學部')
  await clickByText(page, '.filter-btn', '通識')
  await page.click('[data-slot=週三下午]')
  await sleep(400)
  await page.screenshot({ path: out('filter') })
  await page.click('.filter-done')

  // 加入衝堂的課：課表並排顯示紅框
  await (await (await courseItem(page, 'U4372')).$('.toggle-btn')).click()
  await page.mouse.move(900, 700)
  await sleep(400)
  await page.screenshot({ path: out('conflict') })

  // 移除後的復原提示
  await (await timetableBlock(page, '兩岸關係')).hover()
  await sleep(200)
  await page.click('.tt-block:hover .tt-block-remove')
  await sleep(400)
  await page.screenshot({ path: out('undo') })

  // 課程資訊
  await (await timetableBlock(page, '會計學')).click()
  await sleep(400)
  await page.screenshot({ path: out('detail') })
  await page.click('.modal-close')

  // 已選課程
  await page.click('.toast-close').catch(() => {})
  await page.click('[data-tour=selected-tab]')
  await sleep(300)
  await page.screenshot({ path: out('selected') })

  // 分享連結
  await page.click('[data-tour=share]')
  await page.waitForSelector('[data-tour=share-qr] svg')
  await sleep(300)
  await page.screenshot({ path: out('share') })
  await page.click('.modal-close')

  // 存成圖片：選比例、預覽
  await page.click('[data-tour=export]')
  await page.click('[data-preset=phone]')
  await page.waitForFunction(
    () =>
      document.querySelector('[data-tour=export-preview] img') &&
      !document.querySelector('.preview.loading'),
  )
  await sleep(300)
  await page.screenshot({ path: out('export') })
  await page.click('.modal-close')

  // 打開別人分享的連結：存成新課表或取代
  await page.goto(
    `${SITE_URL}/?courses=U4038,U4249,U4163&name=${encodeURIComponent('小明的課表')}`,
    {
      waitUntil: 'networkidle0',
    },
  )
  await page.waitForSelector('[data-tour=import-new]')
  await sleep(300)
  await page.screenshot({ path: out('import') })
  await page.click('[data-tour=import-new]')
  await sleep(300)

  // 已儲存的課表
  await page.click('.toast-close').catch(() => {})
  await page.click('[data-tour=timetables]')
  await sleep(400)
  await page.screenshot({ path: out('timetables') })
  await page.browserContext().close()
}

// --- 手機版 ---
{
  const page = await newPage(browser, MOBILE)
  await seedSelection(page, DEMO_COURSES)
  await page.screenshot({ path: out('mobile-timetable') })

  // 課程資訊（從這裡移除課程）
  await (await timetableBlock(page, '會計學')).click()
  await sleep(400)
  await page.screenshot({ path: out('mobile-detail') })
  await page.click('.modal-close')

  // 分享連結
  await page.click('[data-tour=share]')
  await page.waitForSelector('[data-tour=share-qr] svg')
  await sleep(300)
  await page.screenshot({ path: out('mobile-share') })
  await page.click('.modal-close')

  // 找課
  await page.click('[data-tour=tab-search]')
  await search(page, '會計學')
  await page.screenshot({ path: out('mobile-search') })

  // 加入後的提示（含「看課表」）
  await search(page, '羽球')
  await (await (await courseItem(page, 'U4155')).$('.toggle-btn')).click()
  await sleep(400)
  await page.screenshot({ path: out('mobile-added') })
  await page.click('.toast-close')

  // 篩選
  await page.click('.clear-input')
  await page.click('[data-tour=filter-toggle]')
  await clickByText(page, '.filter-btn', '通識')
  await page.click('[data-slot=週三下午]')
  await sleep(400)
  await page.screenshot({ path: out('mobile-filter') })
  await page.browserContext().close()
}

await browser.close()
stopSite()
console.log(`截圖已輸出到 ${ASSETS_DIR}`)
