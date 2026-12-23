// 匿名使用統計（Google Analytics 4）。用來了解哪些功能有人用、哪裡卡住，作為改善介面的依據。
//
// - 沒有設定 GA_MEASUREMENT_ID、開發模式、或瀏覽器開了「不要追蹤」時，完全不載入、不送任何資料。
// - 只記錄「做了什麼操作」和少量分類（例如匯出選了哪個比例），不記錄搜尋的關鍵字、課號或課表內容。

import { GA_MEASUREMENT_ID } from '@/config/links'

type EventParams = Record<string, string | number | boolean>

const doNotTrack = (): boolean =>
  navigator.doNotTrack === '1' || (window as { doNotTrack?: string }).doNotTrack === '1'

export const analyticsEnabled: boolean =
  Boolean(GA_MEASUREMENT_ID) && import.meta.env.PROD && !doNotTrack()

let sendEvent: ((name: string, params: EventParams) => void) | null = null
const queue: [string, EventParams][] = [] // 載入完成前先排隊

export async function initAnalytics(): Promise<void> {
  if (!analyticsEnabled) return
  try {
    const { configure, event, pageview } = await import('vue-gtag')
    // 不讓 GA 自動送瀏覽紀錄：分享連結的網址參數裡有課號，這裡只送不含參數的網址
    configure({ tagId: GA_MEASUREMENT_ID, config: { send_page_view: false } })
    pageview({
      page_path: window.location.pathname,
      page_location: window.location.origin + window.location.pathname,
    })
    sendEvent = (name, params) => event(name, params)
    queue.splice(0).forEach(([name, params]) => event(name, params))
  } catch (error) {
    console.warn('使用統計載入失敗（不影響使用）:', error)
  }
}

// 記錄一個操作。name 用 snake_case；params 只放分類或數字
export function track(name: string, params: EventParams = {}): void {
  if (!analyticsEnabled) return
  try {
    if (sendEvent) sendEvent(name, params)
    else if (queue.length < 50) queue.push([name, params])
  } catch {
    // 統計失敗不能影響使用者操作
  }
}

// 把數量分成幾級，避免送出太細的數字
export const bucket = (count: number): string =>
  count === 0 ? '0' : count <= 5 ? '1-5' : count <= 20 ? '6-20' : count <= 100 ? '21-100' : '100+'
