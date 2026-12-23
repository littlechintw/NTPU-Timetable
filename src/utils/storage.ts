// localStorage 的安全包裝：瀏覽器封鎖儲存空間（無痕模式的部分情況、被嵌入其他網頁時）會直接丟出例外，
// 這時網站仍要能正常使用，只是不會記住資料

// 所有用到的 key 集中在這裡，避免打錯或撞名。名稱沿用舊版，改名會讓使用者的資料讀不到
export const STORAGE_KEYS = {
  timetables: 'Timetables', // 所有課表與目前顯示的是哪一份
  legacyCourses: 'SelectCourse', // 舊版（只有一份課表）的已選課程，轉成新格式後就刪除
  darkMode: 'darkMode',
  helpSeen: 'helpSeen',
  programFilter: 'programFilter', // 記住的學制篩選
  exportPreset: 'exportPreset',
  exportTheme: 'exportTheme',
  exportAlign: 'exportAlign',
} as const

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS]

export const storageGet = (key: StorageKey): string | null => {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export const storageSet = (key: StorageKey, value: string): boolean => {
  try {
    window.localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

export const storageRemove = (key: StorageKey): void => {
  try {
    window.localStorage.removeItem(key)
  } catch {
    // 儲存空間被封鎖時沒有東西可刪
  }
}

// 讀取 JSON；沒有資料或格式壞掉時回傳 fallback
export const storageGetJSON = <T>(key: StorageKey, fallback: T): T => {
  try {
    const raw = storageGet(key)
    return raw ? ((JSON.parse(raw) as T) ?? fallback) : fallback
  } catch {
    return fallback
  }
}
