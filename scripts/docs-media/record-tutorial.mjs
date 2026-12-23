// 錄製教學影片：用無頭 Chrome 實際操作網站，畫面上加字幕與游標，並用 macOS 內建語音合成旁白。
//
//   node record-tutorial.mjs
//
// 產出（docs/assets/）：
//   tutorial.mp4          1920x1080，有字幕與旁白，可直接上傳 YouTube
//   tutorial-preview.gif  精華片段，放在 README／使用說明裡
// 需要 ffmpeg；沒有 macOS 的 say 指令時會產生無旁白的版本。

import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  ASSETS_DIR,
  SITE_URL,
  courseItem,
  ensureSite,
  launchBrowser,
  newPage,
  sleep,
  timetableBlock,
} from './lib.mjs'

const VIEW = { width: 1280, height: 720 }
const VOICE = process.env.TTS_VOICE || 'Meijia'
const WORK = mkdtempSync(path.join(os.tmpdir(), 'ntpu-tutorial-'))
mkdirSync(ASSETS_DIR, { recursive: true })

const FAST = process.env.FAST === '1' // 除錯用：不等旁白、快速跑完流程
const hasSay = !FAST && spawnSync('which', ['say']).status === 0 && process.env.NO_VOICE !== '1'

// ---------- 旁白 ----------

const narrationClips = []
const captions = [] // 每一段字幕的文字與開始時間，用來輸出 .srt
let recordingStart = 0

const synthesize = (text, index) => {
  if (FAST) return { file: null, duration: 0 }
  if (!hasSay) return { file: null, duration: Math.max(2.5, text.length * 0.22) }
  const file = path.join(WORK, `voice-${String(index).padStart(2, '0')}.aiff`)
  execFileSync('say', ['-v', VOICE, '-r', '185', '-o', file, text])
  const duration = parseFloat(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'csv=p=0',
      file,
    ]).toString(),
  )
  return { file, duration }
}

// ---------- 畫面上的字幕、游標、標題卡 ----------

const installOverlay = (page) =>
  page.evaluate(() => {
    if (document.getElementById('rec-layer')) return
    const layer = document.createElement('div')
    layer.id = 'rec-layer'
    layer.innerHTML = `
      <style>
        #rec-layer { position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;
          font-family: -apple-system, 'PingFang TC', 'Noto Sans TC', sans-serif; }
        #rec-caption { position: absolute; left: 50%; bottom: 26px; transform: translateX(-50%);
          max-width: 980px; width: max-content; padding: 10px 22px; border-radius: 12px;
          background: rgba(18, 20, 30, 0.88); color: #fff; font-size: 24px; font-weight: 600;
          line-height: 1.45; text-align: center; opacity: 0; transition: opacity .25s ease;
          box-shadow: 0 6px 24px rgba(0,0,0,.35); }
        #rec-caption.show { opacity: 1; }
        #rec-cursor { position: absolute; left: 0; top: 0; width: 26px; height: 26px; margin: -2px 0 0 -4px;
          transform: translate(640px, 360px); filter: drop-shadow(0 2px 3px rgba(0,0,0,.45)); }
        #rec-cursor.touch svg { display: none; }
        #rec-cursor.touch { width: 30px; height: 30px; margin: -15px 0 0 -15px; border-radius: 50%;
          background: rgba(108,99,214,.45); border: 2px solid #fff; }
        .rec-ripple { position: absolute; width: 16px; height: 16px; margin: -8px 0 0 -8px; border-radius: 50%;
          border: 3px solid #6c63d6; animation: rec-ripple .5s ease-out forwards; }
        @keyframes rec-ripple { to { transform: scale(4.5); opacity: 0; } }
        #rec-card { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center;
          justify-content: center; gap: 18px; background: linear-gradient(135deg, #4a3b8c, #6c63d6);
          color: #fff; text-align: center; opacity: 0; transition: opacity .4s ease; }
        #rec-card.show { opacity: 1; }
        #rec-card h1 { font-size: 68px; letter-spacing: .04em; }
        #rec-card p { font-size: 28px; opacity: .9; line-height: 1.6; }
        #rec-card .url { margin-top: 10px; padding: 8px 24px; border-radius: 999px; font-size: 26px;
          background: rgba(255,255,255,.16); }
      </style>
      <div id="rec-card"></div>
      <div id="rec-caption"></div>
      <div id="rec-cursor"><svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l15 11-6.5 1.2 4 7.3-2.7 1.4-4-7.4L5 20z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg></div>`
    document.documentElement.appendChild(layer)
  })

const pointer = { x: VIEW.width / 2, y: VIEW.height / 2 }

const setCursor = (page) =>
  page.evaluate(
    (x, y) => {
      const cursor = document.getElementById('rec-cursor')
      if (cursor) cursor.style.transform = `translate(${x}px, ${y}px)`
    },
    pointer.x,
    pointer.y,
  )

const moveTo = async (page, x, y, duration = 650) => {
  const from = { ...pointer }
  const steps = Math.max(8, Math.round(duration / 20))
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
    pointer.x = from.x + (x - from.x) * eased
    pointer.y = from.y + (y - from.y) * eased
    const began = Date.now()
    await page.mouse.move(pointer.x, pointer.y)
    await setCursor(page)
    await sleep(Math.max(0, 20 - (Date.now() - began)))
  }
}

// target：選擇器字串或 ElementHandle；frame：元素所在的 frame（手機畫面在 iframe 裡）
const resolve = async (frame, target) => {
  const handle =
    typeof target === 'string' ? await frame.waitForSelector(target, { visible: true }) : target
  if (!handle || !handle.asElement()) throw new Error(`找不到元素：${target}`)
  await handle.evaluate((element) => {
    const rect = element.getBoundingClientRect()
    let scroller = element.parentElement
    while (scroller && getComputedStyle(scroller).overflowY !== 'auto')
      scroller = scroller.parentElement
    // 沒有內部捲動區時以視窗為準；上方 60px 是固定的導覽列，被它蓋住也算看不到
    const bounds = scroller
      ? scroller.getBoundingClientRect()
      : { top: 60, bottom: window.innerHeight }
    if (rect.top < bounds.top || rect.bottom > bounds.bottom) {
      element.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
  })
  await sleep(450)
  return handle
}

const hover = async (page, frame, target, { dx = 0.5, dy = 0.5 } = {}) => {
  const handle = await resolve(frame, target)
  const box = await handle.boundingBox()
  await moveTo(page, box.x + box.width * dx, box.y + box.height * dy)
  return handle
}

const click = async (page, frame, target, options) => {
  const handle = await hover(page, frame, target, options)
  await sleep(180)
  await page.evaluate(
    (x, y) => {
      const ripple = document.createElement('div')
      ripple.className = 'rec-ripple'
      ripple.style.left = `${x}px`
      ripple.style.top = `${y}px`
      document.getElementById('rec-layer')?.appendChild(ripple)
      setTimeout(() => ripple.remove(), 600)
    },
    pointer.x,
    pointer.y,
  )
  await page.mouse.down()
  await sleep(60)
  await page.mouse.up()
  await sleep(350)
  return handle
}

const type = async (page, text) => {
  for (const char of text) {
    await page.keyboard.type(char)
    await sleep(170)
  }
  await sleep(500)
}

const byText = (frame, selector, text) =>
  frame.evaluateHandle(
    (sel, label) =>
      [...document.querySelectorAll(sel)].find((element) => element.textContent.trim() === label),
    selector,
    text,
  )

const showCard = (page, html) =>
  page.evaluate((content) => {
    const card = document.getElementById('rec-card')
    card.innerHTML = content
    card.classList.add('show')
  }, html)

const hideCard = (page) =>
  page.evaluate(() => document.getElementById('rec-card').classList.remove('show'))

// 一個段落：顯示字幕、播旁白、執行操作；至少停留到旁白講完
let sceneIndex = 0
const scene = async (page, text, run = async () => {}) => {
  const { file, duration } = synthesize(text, sceneIndex++)
  const start = Date.now()
  captions.push({ text, start: (start - recordingStart) / 1000, duration })
  if (file) narrationClips.push({ file, start: (start - recordingStart) / 1000 })
  await page.evaluate((caption) => {
    const element = document.getElementById('rec-caption')
    element.textContent = caption
    element.classList.add('show')
  }, text)
  await sleep(500)
  await run()
  const remaining = duration * 1000 + 450 - (Date.now() - start)
  if (remaining > 0) await sleep(remaining)
}

// ---------- 開始錄影 ----------

const stopSite = await ensureSite()
const browser = await launchBrowser()
const page = await newPage(browser, { ...VIEW, scale: 1.5 })
const client = await page.createCDPSession()
await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: WORK })

// 操作失敗時留下當下的畫面，方便除錯
let rawVideo, recorder, shareUrl, phone
const failWithScreenshot = async (error) => {
  const shot = path.join(os.tmpdir(), 'ntpu-tutorial-error.png')
  await page.screenshot({ path: shot }).catch(() => {})
  console.error(`錄影中斷，當下畫面：${shot}`)
  await browser.close()
  throw error
}

try {
  await page.goto(SITE_URL, { waitUntil: 'networkidle0' })
  await installOverlay(page)
  await showCard(page, '<h1>北大課程試排</h1><p>NTPU 非官方課程試排工具｜操作教學</p>')
  await sleep(600)

  rawVideo = path.join(WORK, 'raw.mp4')
  recorder = await page.screencast({ path: rawVideo, format: 'mp4', fps: 30, quality: 18 })
  recordingStart = Date.now()
  await sleep(800)

  await scene(page, '歡迎使用北大課程試排。這是學生自製的非官方工具，讓你在選課前先把課表排排看。')
  await hideCard(page)
  await sleep(500)

  await scene(page, '第一次進來會看到使用說明，按「開始排課」就可以開始。', async () => {
    await sleep(1800)
    await click(page, page, '[data-tour=help-close]')
  })

  await scene(page, '在左上角輸入課名、老師、課號或系所，結果會邊打邊出現。', async () => {
    await click(page, page, '[data-tour=search-input]')
    await type(page, '會計學')
  })

  await scene(page, '把滑鼠停在課程上，右邊的課表會用虛線預覽這門課的時段。', async () => {
    await hover(page, page, await courseItem(page, 'U1206'), { dx: 0.4 })
    await sleep(1300)
    await hover(page, page, await courseItem(page, 'U1066'), { dx: 0.4 })
    await sleep(900)
  })

  await scene(page, '按「加入」，課程就排進課表了。', async () => {
    const item = await courseItem(page, 'U1066')
    await click(page, page, await item.$('.toggle-btn'))
  })

  await scene(
    page,
    '按「篩選」，可以用學制、課程性質、通識向度、年級和上課時間找課。',
    async () => {
      await click(page, page, '.clear-input')
      await click(page, page, '[data-tour=filter-toggle]')
      await sleep(600)
    },
  )

  await scene(page, '例如，找星期三下午的通識課。', async () => {
    await click(page, page, await byText(page, '.filter-btn', '通識'))
    await click(page, page, '[data-slot=週三下午]')
    await sleep(400)
    await click(page, page, '.filter-done')
  })

  await scene(
    page,
    '和已選課程時間重疊的課，會標示和哪一門課衝堂，預覽也會變成紅色。',
    async () => {
      await hover(page, page, await courseItem(page, 'U4372'), { dx: 0.4 })
      await sleep(1500)
    },
  )

  await scene(page, '選一門不衝堂的課加入。', async () => {
    const item = await courseItem(page, 'U4154')
    await click(page, page, await item.$('.toggle-btn'))
  })

  await scene(
    page,
    '衝堂的課還是可以加入，課表會用紅框並排顯示。色塊的顏色代表必修、選修或通識。',
    async () => {
      const item = await courseItem(page, 'U4372')
      await click(page, page, await item.$('.toggle-btn'))
      await moveTo(page, 900, 600, 500)
    },
  )

  await scene(
    page,
    '滑鼠移到課表的色塊上，按右上角的叉叉就能移除；按錯了可以馬上復原。',
    async () => {
      const block = await timetableBlock(page, '兩岸關係')
      await hover(page, page, block)
      await sleep(500)
      await click(page, page, await block.$('.tt-block-remove'))
      await sleep(900)
    },
  )

  await scene(page, '打開「只看不衝堂的課」，清單就只留下排得進去的課。', async () => {
    await click(page, page, '[data-tour=filter-toggle]')
    await click(page, page, '[data-tour=hide-conflicts]')
    await sleep(500)
    await click(page, page, '.filter-done')
    await sleep(600)
  })

  await scene(
    page,
    '點色塊或課程，可以看教師、教室、人數限制，還能連到官方課程大綱。',
    async () => {
      await click(page, page, await timetableBlock(page, 'AI'))
      await sleep(2600)
      await click(page, page, '.modal-close')
    },
  )

  await scene(page, '再多加幾門課，上方會即時統計總學分和每週上課時數。', async () => {
    await click(page, page, '.clear-all')
    await click(page, page, '[data-tour=search-input]')
    await type(page, '經濟學')
    await click(page, page, await (await courseItem(page, 'U1043')).$('.toggle-btn'))
    await click(page, page, '.clear-input')
    await type(page, '電腦概論')
    await click(page, page, await (await courseItem(page, 'U1183')).$('.toggle-btn'))
    await hover(page, page, '[data-tour=summary]')
    await sleep(600)
  })

  await scene(
    page,
    '「已選課程」列出目前選的課，還可以一次複製課號，方便到選課系統輸入。',
    async () => {
      await click(page, page, '[data-tour=selected-tab]')
      await hover(page, page, await byText(page, '.summary-actions .btn', '複製課號'))
      await sleep(800)
    },
  )

  await scene(page, '晚上和週末的時段平常會收起來，需要時再打開。', async () => {
    await click(page, page, await byText(page, '.toggle-chip', '晚上'))
    await sleep(1000)
    await click(page, page, await byText(page, '.toggle-chip', '週末'))
    await sleep(1200)
    await click(page, page, await byText(page, '.toggle-chip', '晚上'))
    await click(page, page, await byText(page, '.toggle-chip', '週末'))
  })

  await scene(
    page,
    '排好之後，可以把課表存成圖片。先選比例，像是手機桌布或摺疊機，也能換成深色，看過預覽再下載。',
    async () => {
      await click(page, page, '[data-tour=export]')
      await page.waitForSelector('[data-tour=export-preview] img')
      await sleep(1200)
      await click(page, page, '[data-preset=phone]')
      await sleep(1800)
      await click(page, page, '[data-theme=dark]')
      await sleep(1800)
      await click(page, page, '[data-preset=fold]')
      await sleep(1500)
      await click(page, page, '[data-tour=export-download]')
      await sleep(900)
      await click(page, page, '.modal-close')
    },
  )

  await scene(
    page,
    '想分享給別人，就按「分享連結」。按「複製連結」把網址貼給對方，或讓對方直接掃 QR Code。',
    async () => {
      await click(page, page, '[data-tour=share]')
      await hover(page, page, '[data-tour=share-qr]')
      await sleep(1500)
      await click(page, page, '[data-tour=share-copy]')
      await sleep(1200)
      await click(page, page, '.modal-close')
    },
  )

  await scene(
    page,
    '課表上方的按鈕可以存好幾份課表，各自取名字。打開別人分享的連結時，可以存成新的課表，不會蓋掉你自己的。',
    async () => {
      await click(page, page, '[data-tour=timetables]')
      await sleep(1600)
      await click(page, page, '[data-tour=timetable-new]')
      await sleep(500)
      await type(page, 'B 方案')
      await page.keyboard.press('Enter')
      await sleep(1500)
      // 切回原本的課表，後面的手機示範才會接著用它
      await click(page, page, '.pick-btn')
      await sleep(600)
    },
  )
  shareUrl = `${SITE_URL}/?courses=U1066,U4154,U1043,U1183`

  await scene(page, '右上角可以切換深色模式。', async () => {
    await click(page, page, '[data-tour=theme]')
    await sleep(2200)
    await click(page, page, '[data-tour=theme]')
  })

  // 手機畫面：把網站放進手機大小的 iframe 裡。外層換成空白頁，iframe 的儲存空間與桌面那段互相獨立，
  // 就像真的在另一台裝置上開啟分享連結
  await page.goto('about:blank')
  await page.setContent(`<!doctype html><html><head><style>
  html, body { margin: 0; height: 100%; }
  body { display: flex; align-items: center; justify-content: center; gap: 70px;
    background: linear-gradient(135deg, #4a3b8c, #6c63d6); font-family: -apple-system, 'PingFang TC', sans-serif; }
  .side { color: #fff; max-width: 420px; }
  .side h2 { font-size: 46px; margin: 0 0 14px; }
  .side p { font-size: 22px; line-height: 1.7; opacity: .9; margin: 0; }
  .phone { width: 360px; height: 640px; border: 10px solid #15161c; border-radius: 38px; overflow: hidden;
    background: #fff; box-shadow: 0 24px 60px rgba(0,0,0,.45); margin-bottom: 40px; }
  iframe { width: 100%; height: 100%; border: 0; }
</style></head><body>
  <div class="side"><h2>手機也能用</h2><p>不用安裝、不用登入，<br>打開網址就能排課。</p></div>
  <div class="phone"><iframe id="phone" src="${shareUrl}"></iframe></div>
</body></html>`)
  await installOverlay(page)
  await page.evaluate(() => document.getElementById('rec-cursor').classList.add('touch'))
  pointer.x = 900
  pointer.y = 600
  await setCursor(page)
  phone = await (await page.$('#phone')).contentFrame()
  await phone.waitForSelector('.tt-block')

  await scene(page, '手機也可以用。掃 QR Code 或打開分享連結，課表就直接帶過來了。', async () => {
    await sleep(1500)
  })

  await scene(page, '點下方的「找課」，一樣輸入關鍵字搜尋，再按「加入」。', async () => {
    await click(page, phone, '[data-tour=tab-search]')
    await click(page, phone, '[data-tour=search-input]')
    await type(page, '音樂')
    await click(page, phone, await (await courseItem(phone, 'U4249')).$('.toggle-btn'))
    await sleep(400)
  })

  await scene(page, '加入後按「看課表」，或用下方的分頁切回「我的課表」。', async () => {
    // 提示訊息幾秒後會自動消失，來不及按「看課表」時改按下方的分頁
    const viaToast = await phone.$('.toast-action')
    await click(page, phone, viaToast ? '.toast-action' : '[data-tour=tab-timetable]')
    await sleep(1200)
  })

  await scene(page, '點課表上的色塊可以看課程資訊，也可以從這裡移除。', async () => {
    await click(page, phone, await timetableBlock(phone, '音樂'))
    await sleep(1800)
    await click(page, phone, '[data-tour=detail-toggle]')
    await sleep(1000)
  })

  await scene(page, '篩選、存成圖片和分享連結，手機上也都能用。', async () => {
    await click(page, phone, '[data-tour=tab-search]')
    await click(page, phone, '.clear-input')
    await click(page, phone, '[data-tour=filter-toggle]')
    await sleep(1800)
    await click(page, phone, '[data-tour=filter-toggle]')
    await click(page, phone, '[data-tour=tab-timetable]')
    await sleep(800)
  })

  await showCard(
    page,
    '<h1>開始排課吧！</h1><p>本工具為非官方試排工具，不會真的幫你選課<br>排好後記得到學校選課系統正式選課</p><div class="url">ntpu-timetable.littlechin.tw</div>',
  )
  await page.evaluate(() => (document.getElementById('rec-cursor').style.display = 'none'))
  await scene(
    page,
    '提醒你，這不是官方選課系統。排好之後，記得到學校的選課系統正式選課。祝你選課順利！',
  )
  await page.evaluate(() => document.getElementById('rec-caption').classList.remove('show'))
  await sleep(1500)

  await recorder.stop()
} catch (error) {
  await failWithScreenshot(error)
}
await browser.close()
stopSite()

// ---------- 後製：合成旁白、輸出 mp4 與 gif ----------

const ffmpeg = (args) =>
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' })
const output = path.join(ASSETS_DIR, 'tutorial.mp4')
const video = [
  '-c:v',
  'libx264',
  '-preset',
  'slow',
  '-crf',
  '21',
  '-pix_fmt',
  'yuv420p',
  '-r',
  '30',
]
const scaleTo1080 = 'scale=1920:1080:flags=lanczos'

if (narrationClips.length > 0) {
  const inputs = narrationClips.flatMap((clip) => ['-i', clip.file])
  const delays = narrationClips
    .map(
      (clip, index) => `[${index + 1}:a]adelay=${Math.round(clip.start * 1000)}:all=1[a${index}]`,
    )
    .join(';')
  const mix = `${narrationClips.map((_, index) => `[a${index}]`).join('')}amix=inputs=${narrationClips.length}:normalize=0[voice]`
  ffmpeg([
    '-i',
    rawVideo,
    ...inputs,
    '-filter_complex',
    `[0:v]${scaleTo1080}[v];${delays};${mix}`,
    '-map',
    '[v]',
    '-map',
    '[voice]',
    ...video,
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-movflags',
    '+faststart',
    output,
  ])
} else {
  ffmpeg(['-i', rawVideo, '-vf', scaleTo1080, ...video, '-movflags', '+faststart', output])
}

// 精華 GIF：搜尋 → 預覽 → 加入 → 篩選 → 衝堂 這一段
const gifStart = narrationClips[2]?.start ?? 12
const gifEnd = narrationClips[10]?.start ?? gifStart + 40
const palette = path.join(WORK, 'palette.png')
const gifFilter = `fps=8,scale=800:-1:flags=lanczos,setpts=PTS/1.6`
const gifRange = ['-ss', String(gifStart), '-t', String(gifEnd - gifStart), '-i', output]
ffmpeg([...gifRange, '-vf', `${gifFilter},palettegen=max_colors=96:stats_mode=diff`, palette])
ffmpeg([
  ...gifRange,
  '-i',
  palette,
  '-lavfi',
  `${gifFilter}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`,
  path.join(ASSETS_DIR, 'tutorial-preview.gif'),
])

rmSync(WORK, { recursive: true, force: true })
// 字幕檔（上傳 YouTube 用）：每一段字幕從它開始的時間顯示到下一段開始
const srtTime = (seconds) =>
  new Date(Math.round(seconds * 1000)).toISOString().slice(11, 23).replace('.', ',')
const srt = captions
  .map((caption, index) => {
    const end = captions[index + 1]?.start ?? caption.start + caption.duration + 0.5
    return `${index + 1}\n${srtTime(caption.start)} --> ${srtTime(end)}\n${caption.text}\n`
  })
  .join('\n')
writeFileSync(path.join(ASSETS_DIR, 'tutorial.zh-TW.srt'), srt)

console.log(`完成：${output}`)
console.log(
  '章節時間（可貼到 YouTube 說明欄）：\n' +
    narrationClips
      .map((clip) => `${new Date(clip.start * 1000).toISOString().slice(14, 19)}`)
      .join(' '),
)
