import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useSelectionStore } from '@/stores/selection'
import type { Course } from '@/types'
import { course, detail } from './helpers'

// 用記憶體模擬瀏覽器的 localStorage
const memory = new Map<string, string>()
const storageListeners: ((event: { key: string | null }) => void)[] = []
vi.stubGlobal('window', {
  addEventListener: (type: string, listener: (event: { key: string | null }) => void) => {
    if (type === 'storage') storageListeners.push(listener)
  },
  localStorage: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => void memory.set(key, value),
    removeItem: (key: string) => void memory.delete(key),
  },
})

const freshLookup = (courses: Course[]) => (courseID: string) =>
  courses.find((item) => item.courseID === courseID) ?? null

beforeEach(() => {
  memory.clear()
  storageListeners.length = 0
  setActivePinia(createPinia())
})

describe('已選課程', () => {
  it('加入、不重複加入、移除，學分與時數會加總', () => {
    const store = useSelectionStore()
    store.add(course('U1', { credit: '3', hours: '4' }))
    store.add(course('U1'))
    store.add(course('U2', { credit: '2', hours: '2' }))
    expect(store.courses.map((item) => item.courseID)).toEqual(['U1', 'U2'])
    expect([store.totalCredits, store.totalHours]).toEqual([5, 6])
    store.remove('U1')
    expect(store.isSelected('U1')).toBe(false)
    expect(store.isSelected('U2')).toBe(true)
  })

  it('重新開啟後資料還在', () => {
    useSelectionStore().add(course('U1'))
    setActivePinia(createPinia())
    expect(useSelectionStore().courses.map((item) => item.courseID)).toEqual(['U1'])
  })

  it('舊版（只有一份課表）的資料會轉成「我的課表」，轉完刪掉舊資料', () => {
    memory.set('SelectCourse', JSON.stringify([course('U7')]))
    const store = useSelectionStore()
    expect(store.active.name).toBe('我的課表')
    expect(store.courses.map((item) => item.courseID)).toEqual(['U7'])
    store.add(course('U8'))
    expect(memory.has('SelectCourse')).toBe(false)
    expect(memory.has('Timetables')).toBe(true)
  })

  it('儲存的資料壞掉時回到一份空課表，不會整個掛掉', () => {
    memory.set('Timetables', '{壞掉的 JSON')
    const store = useSelectionStore()
    expect(store.timetables).toHaveLength(1)
    expect(store.courses).toEqual([])
  })
})

describe('多份課表', () => {
  it('新增後切換過去，各自的課程互不影響', () => {
    const store = useSelectionStore()
    store.add(course('U1'))
    const second = store.createTimetable('B 方案')
    expect(store.activeID).toBe(second.id)
    expect(store.courses).toEqual([])
    store.add(course('U2'))
    store.switchTimetable(store.timetables[0].id)
    expect(store.courses.map((item) => item.courseID)).toEqual(['U1'])
  })

  it('名稱重複時自動加上編號', () => {
    const store = useSelectionStore()
    expect(store.createTimetable('我的課表').name).toBe('我的課表 2')
    expect(store.createTimetable('我的課表').name).toBe('我的課表 3')
  })

  it('改名：空白名稱不接受，太長會截短', () => {
    const store = useSelectionStore()
    const id = store.activeID
    expect(store.renameTimetable(id, '   ')).toBe(false)
    expect(store.renameTimetable(id, '長'.repeat(40))).toBe(true)
    expect(store.active.name).toHaveLength(20)
  })

  it('至少保留一份；刪除後可以原位復原', () => {
    const store = useSelectionStore()
    const firstID = store.activeID
    expect(store.deleteTimetable(firstID)).toBeNull()
    store.createTimetable('B')
    const removed = store.deleteTimetable(firstID)
    expect(store.timetables.map((item) => item.name)).toEqual(['B'])
    store.restoreTimetable(removed!)
    expect(store.timetables.map((item) => item.name)).toEqual(['我的課表', 'B'])
    expect(store.activeID).toBe(firstID)
  })
})

const TERM = { year: '115', semester: '2' } // 測試課程預設的學期

describe('同時開兩個分頁', () => {
  // 模擬另一個分頁存檔：改掉 localStorage 的內容後通知這個分頁
  const saveFromOtherTab = (change: (state: { timetables: { courses: Course[] }[] }) => void) => {
    const state = JSON.parse(memory.get('Timetables')!)
    change(state)
    memory.set('Timetables', JSON.stringify(state))
    storageListeners.forEach((listener) => listener({ key: 'Timetables' }))
  }

  it('另一個分頁加的課會同步過來，之後在這邊加課不會把它蓋掉', () => {
    const store = useSelectionStore()
    store.add(course('U1'))
    saveFromOtherTab((state) => state.timetables[0].courses.push(course('U2')))
    expect(store.courses.map((item) => item.courseID)).toEqual(['U1', 'U2'])

    store.add(course('U3'))
    const saved = JSON.parse(memory.get('Timetables')!)
    expect(saved.timetables[0].courses.map((item: Course) => item.courseID)).toEqual([
      'U1',
      'U2',
      'U3',
    ])
  })

  it('別的設定改變時不受影響', () => {
    const store = useSelectionStore()
    store.add(course('U1'))
    memory.set('Timetables', '壞掉的資料')
    storageListeners.forEach((listener) => listener({ key: 'darkMode' }))
    expect(store.courses).toHaveLength(1)
  })
})

describe('reconcile（開啟時比對最新課程資料）', () => {
  it('內容沒變就什麼都不做', () => {
    const store = useSelectionStore()
    store.add(course('U1'))
    expect(store.reconcile(freshLookup([course('U1')]), TERM)).toEqual([])
  })

  it('同學期改了時間：更新成最新資料並留在課表裡', () => {
    const store = useSelectionStore()
    store.add(course('U1'))
    const moved = course('U1', { course_detail: [detail(5, [1, 2])] })
    const notices = store.reconcile(freshLookup([moved]), TERM)
    expect(notices).toHaveLength(1)
    expect(notices[0]).toMatchObject({ courseID: 'U1', type: 'updated' })
    expect(store.courses[0].course_detail).toEqual(moved.course_detail)
  })

  it('同學期停開的課會移除', () => {
    const store = useSelectionStore()
    store.add(course('U1'))
    store.add(course('U2'))
    const notices = store.reconcile(freshLookup([course('U2')]), TERM)
    expect(notices.map((notice) => [notice.courseID, notice.type])).toEqual([['U1', 'removed']])
    expect(store.courses.map((item) => item.courseID)).toEqual(['U2'])
    expect(store.archives).toEqual([])
  })

  it('每一份課表都會檢查，通知裡標明是哪一份', () => {
    const store = useSelectionStore()
    store.add(course('U1'))
    store.createTimetable('B 方案', [course('U1')])
    const notices = store.reconcile(freshLookup([]), TERM)
    expect(notices.map((notice) => notice.timetableName)).toEqual(['我的課表', 'B 方案'])
  })
})

describe('換學期', () => {
  const NEXT = { year: '116', semester: '1' }

  it('上學期的課移到「過去學期」保留，課表清空；課表名稱與份數不變', () => {
    const store = useSelectionStore()
    store.add(course('U1'))
    store.add(course('U2'))
    store.createTimetable('B 方案', [course('U3')])

    const notices = store.reconcile(freshLookup([]), NEXT)
    expect(notices.every((notice) => notice.type === 'archived')).toBe(true)
    expect(notices).toHaveLength(3)
    expect(store.timetables.map((item) => [item.name, item.courses.length])).toEqual([
      ['我的課表', 0],
      ['B 方案', 0],
    ])
    expect(
      store.archives.map((item) => [item.name, item.year, item.semester, item.courses.length]),
    ).toEqual([
      ['我的課表', '115', '2', 2],
      ['B 方案', '115', '2', 1],
    ])
  })

  it('新學期剛好有同課號的課也不會沿用：那可能已經是不同的課', () => {
    const store = useSelectionStore()
    store.add(course('U1'))
    store.reconcile(freshLookup([course('U1', { year: '116', semester: '1' })]), NEXT)
    expect(store.courses).toEqual([])
    expect(store.archives[0].courses[0]).toMatchObject({ courseID: 'U1', year: '115' })
  })

  it('封存的課表重新開啟後還在，可以刪除與復原', () => {
    const first = useSelectionStore()
    first.add(course('U1'))
    first.reconcile(freshLookup([]), NEXT)

    setActivePinia(createPinia())
    const store = useSelectionStore()
    expect(store.archives).toHaveLength(1)
    const removed = store.deleteArchive(store.archives[0].id)
    expect(store.archives).toEqual([])
    store.restoreArchive(removed!)
    expect(store.archives[0].name).toBe('我的課表')
  })

  it('已經是本學期的課表再檢查一次，不會重複封存', () => {
    const store = useSelectionStore()
    store.add(course('U1'))
    store.reconcile(freshLookup([]), NEXT)
    expect(store.reconcile(freshLookup([]), NEXT)).toEqual([])
    expect(store.archives).toHaveLength(1)
  })
})
