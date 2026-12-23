// 匿名使用統計（Google 代碼／Google Analytics）。用來了解哪些功能有人用、哪裡卡住，作為改善介面的依據。
//
// - 沒有設定 GOOGLE_TAG_ID、開發模式、或瀏覽器開了「不要追蹤」時，完全不載入、不送任何資料。
// - 只記錄「做了什麼操作」和少量分類（例如匯出選了哪個比例），不記錄搜尋的關鍵字、課號或課表內容。
// - 分享連結的網址參數裡有課號，所以會等網址上的課號被拿掉之後才載入代碼。

import { GOOGLE_TAG_ID } from '@/config/links'

type EventParams = Record<string, string | number | boolean>

declare global {
  interface Window {
    dataLayer?: unknown[]
  }
}

const doNotTrack = (): boolean =>
  navigator.doNotTrack === '1' || (window as { doNotTrack?: string }).doNotTrack === '1'

export const analyticsEnabled: boolean =
  Boolean(GOOGLE_TAG_ID) && import.meta.env.PROD && !doNotTrack()

// Google 代碼的標準寫法：把指令放進 dataLayer，代碼載入後會依序處理（所以載入前呼叫也不會漏）
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function gtag(..._args: unknown[]): void {
  // 必須放 arguments 物件本身，Google 代碼不接受一般陣列
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer!.push(arguments)
}

const hasCourseIDsInUrl = (): boolean => new URLSearchParams(window.location.search).has('courses')

function loadTag(): void {
  const script = document.createElement('script')
  script.async = true
  script.src = GOOGLE_TAG_ID.startsWith('GTM-')
    ? `https://www.googletagmanager.com/gtm.js?id=${GOOGLE_TAG_ID}`
    : `https://www.googletagmanager.com/gtag/js?id=${GOOGLE_TAG_ID}`
  script.onerror = () => console.warn('使用統計載入失敗（不影響使用）')
  document.head.appendChild(script)
}

export function initAnalytics(): void {
  if (!analyticsEnabled) return
  window.dataLayer = window.dataLayer || []
  gtag('js', new Date())
  // 瀏覽紀錄只送不含參數的網址
  gtag('set', {
    page_location: window.location.origin + window.location.pathname,
    page_path: window.location.pathname,
  })
  // G- 開頭是 GA4 的評估 ID，需要 config；GTM- 開頭的代碼由後台的設定決定要送到哪裡
  if (GOOGLE_TAG_ID.startsWith('G-')) gtag('config', GOOGLE_TAG_ID)

  // 開啟分享連結時，等課號從網址拿掉再載入（最多等 30 秒，還在就不載入）
  let waited = 0
  const start = () => {
    if (!hasCourseIDsInUrl()) loadTag()
    else if ((waited += 500) <= 30000) window.setTimeout(start, 500)
  }
  start()
}

// 記錄一個操作。name 用 snake_case；params 只放分類或數字
export function track(name: string, params: EventParams = {}): void {
  if (!analyticsEnabled) return
  try {
    window.dataLayer = window.dataLayer || []
    if (window.dataLayer.length < 500) gtag('event', name, params)
  } catch {
    // 統計失敗不能影響使用者操作
  }
}

// 把數量分成幾級，避免送出太細的數字
export const bucket = (count: number): string =>
  count === 0 ? '0' : count <= 5 ? '1-5' : count <= 20 ? '6-20' : count <= 100 ? '21-100' : '100+'
