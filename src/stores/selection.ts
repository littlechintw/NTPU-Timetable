// 課表與已選課程：可以存多份課表（各自命名），一次只編輯其中一份（目前的課表）。
// 全部存在 localStorage，課程內容是完整的課程資料。

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { ArchivedTimetable, ChangeNotice, Course, Term, Timetable } from '@/types'
import {
  courseName,
  courseSignature,
  isSameTerm,
  summarizeCourseForNotice,
  toListItem,
} from '@/utils/courseFormat'
import { STORAGE_KEYS, storageGetJSON, storageRemove, storageSet } from '@/utils/storage'

export const DEFAULT_TIMETABLE_NAME = '我的課表'
export const MAX_NAME_LENGTH = 20
const MAX_ARCHIVES = 12 // 過去學期的課表最多留幾份，超過時丟掉最舊的

const newID = (): string => `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

interface SavedState {
  activeID?: string
  timetables?: Partial<Timetable>[]
  archives?: Partial<ArchivedTimetable>[]
}

// 讀出儲存的課表；資料不存在或格式不對時一律回到「一份空的課表」
export const loadTimetables = (): {
  list: Timetable[]
  activeID: string
  archives: ArchivedTimetable[]
} => {
  const saved = storageGetJSON<SavedState | null>(STORAGE_KEYS.timetables, null)
  const list: Timetable[] = Array.isArray(saved?.timetables)
    ? saved.timetables
        .filter((item) => item && Array.isArray(item.courses))
        .map((item) => ({
          id: String(item.id || newID()),
          name: String(item.name || DEFAULT_TIMETABLE_NAME),
          courses: item.courses as Course[],
        }))
    : []

  if (list.length === 0) {
    // 舊版只有一份課表、存在另一個位置：帶過來當第一份
    const legacy = storageGetJSON<Course[]>(STORAGE_KEYS.legacyCourses, [])
    list.push({
      id: newID(),
      name: DEFAULT_TIMETABLE_NAME,
      courses: Array.isArray(legacy) ? legacy : [],
    })
  }
  const activeID = list.some((item) => item.id === saved?.activeID)
    ? (saved?.activeID as string)
    : list[0].id
  const archives: ArchivedTimetable[] = Array.isArray(saved?.archives)
    ? saved.archives
        .filter((item) => item && Array.isArray(item.courses) && item.courses.length > 0)
        .map((item) => ({
          id: String(item.id || newID()),
          name: String(item.name || DEFAULT_TIMETABLE_NAME),
          year: String(item.year ?? ''),
          semester: String(item.semester ?? ''),
          courses: item.courses as Course[],
        }))
    : []
  return { list, activeID, archives }
}

const sumOf = (courses: Course[], field: 'credit' | 'hours'): number =>
  courses.reduce((sum, course) => sum + (parseInt(course[field] ?? '') || 0), 0)

export const useSelectionStore = defineStore('selection', () => {
  const initial = loadTimetables()
  const timetables = ref<Timetable[]>(initial.list)
  const activeID = ref(initial.activeID)
  const archives = ref<ArchivedTimetable[]>(initial.archives) // 過去學期的課表，新的在前

  const active = computed<Timetable>(
    () => timetables.value.find((item) => item.id === activeID.value) ?? timetables.value[0],
  )

  // 目前這份課表的課程；其他元件只需要讀寫這個，不用知道有多份課表
  const courses = computed<Course[]>({
    get: () => active.value.courses,
    set: (list) => {
      active.value.courses = list
    },
  })

  const selectedIDs = computed(() => new Set(courses.value.map((course) => course.courseID)))
  const listItems = computed(() => courses.value.map(toListItem))
  const totalCredits = computed(() => sumOf(courses.value, 'credit'))
  const totalHours = computed(() => sumOf(courses.value, 'hours'))

  const isSelected = (courseID: string): boolean => selectedIDs.value.has(courseID)

  // 同一個瀏覽器開了兩個分頁時，另一個分頁存檔後這裡跟著更新，
  // 不然兩邊各改各的，後存的會把先存的蓋掉
  function syncFromStorage(event: StorageEvent) {
    if (event.key !== null && event.key !== STORAGE_KEYS.timetables) return
    const latest = loadTimetables()
    const keepActive = latest.list.some((item) => item.id === activeID.value)
    timetables.value = latest.list
    archives.value = latest.archives
    if (!keepActive) activeID.value = latest.activeID
  }
  if (typeof window !== 'undefined') window.addEventListener('storage', syncFromStorage)

  const persist = () => {
    const saved = storageSet(
      STORAGE_KEYS.timetables,
      JSON.stringify({
        activeID: activeID.value,
        timetables: timetables.value,
        archives: archives.value,
      }),
    )
    // 新格式存成功之後，舊版留下的資料就不需要了
    if (saved) storageRemove(STORAGE_KEYS.legacyCourses)
  }

  function add(course: Course | null) {
    if (!course || isSelected(course.courseID)) return
    courses.value.push({ ...course })
    persist()
  }

  function remove(courseID: string) {
    courses.value = courses.value.filter((course) => course.courseID !== courseID)
    persist()
  }

  function clear() {
    courses.value = []
    persist()
  }

  // 把目前這份課表的內容整份換掉（復原、用分享連結取代時使用）
  function replaceAll(list: Course[]) {
    courses.value = list.map((course) => ({ ...course }))
    persist()
  }

  // ---------- 多份課表 ----------

  const cleanName = (name: string): string =>
    String(name || '')
      .trim()
      .slice(0, MAX_NAME_LENGTH)

  // 名稱重複時自動加上編號，例如「分享的課表 2」
  const uniqueName = (name: string): string => {
    const base = cleanName(name) || DEFAULT_TIMETABLE_NAME
    const taken = new Set(timetables.value.map((item) => item.name))
    if (!taken.has(base)) return base
    let number = 2
    while (taken.has(`${base} ${number}`)) number += 1
    return `${base} ${number}`
  }

  // 新增一份課表並切換過去；回傳新課表
  function createTimetable(name: string, list: Course[] = []): Timetable {
    const timetable: Timetable = {
      id: newID(),
      name: uniqueName(name),
      courses: list.map((course) => ({ ...course })),
    }
    timetables.value.push(timetable)
    activeID.value = timetable.id
    persist()
    return timetable
  }

  function switchTimetable(id: string) {
    if (!timetables.value.some((item) => item.id === id)) return
    activeID.value = id
    persist()
  }

  function renameTimetable(id: string, name: string): boolean {
    const timetable = timetables.value.find((item) => item.id === id)
    const value = cleanName(name)
    if (!timetable || !value) return false
    timetable.name = value
    persist()
    return true
  }

  // 至少要留一份課表；刪掉目前這份時改顯示第一份。回傳被刪掉的課表與原本的位置（復原用）
  function deleteTimetable(id: string): { timetable: Timetable; position: number } | null {
    const position = timetables.value.findIndex((item) => item.id === id)
    if (position === -1 || timetables.value.length <= 1) return null
    const [removed] = timetables.value.splice(position, 1)
    if (activeID.value === id) activeID.value = timetables.value[0].id
    persist()
    return { timetable: removed, position }
  }

  function restoreTimetable({ timetable, position }: { timetable: Timetable; position: number }) {
    timetables.value.splice(position, 0, timetable)
    activeID.value = timetable.id
    persist()
  }

  // 刪除一份過去學期的課表；回傳被刪掉的那份與原本的位置（復原用）
  function deleteArchive(id: string): { archive: ArchivedTimetable; position: number } | null {
    const position = archives.value.findIndex((item) => item.id === id)
    if (position === -1) return null
    const [removed] = archives.value.splice(position, 1)
    persist()
    return { archive: removed, position }
  }

  function restoreArchive({ archive, position }: { archive: ArchivedTimetable; position: number }) {
    archives.value.splice(position, 0, archive)
    persist()
  }

  // 每次開啟時，比對每一份課表與最新抓取的課程資料，回傳異動清單給使用者看：
  // - 過去學期的課（網站換成新學期了）：整批移到「過去學期」保留下來，課表清空重新排（archived）。
  //   不沿用課號去找新學期的課，因為同一個課號在新學期可能已經是不同的課
  // - 同一學期、內容有變（改時間、教室、老師、學分…）：直接更新成最新資料，留在課表裡（updated）
  // - 同一學期但找不到了（停開、課號變動）：從課表移除（removed）
  function reconcile(
    getFreshCourse: (courseID: string) => Course | null,
    currentTerm: Term,
  ): ChangeNotice[] {
    const notices: ChangeNotice[] = []
    const multiple = timetables.value.length > 1
    const newArchives: ArchivedTimetable[] = []

    for (const timetable of timetables.value) {
      const kept: Course[] = []
      const notice = (course: Course, type: ChangeNotice['type'], fresh: Course | null) =>
        notices.push({
          key: `${timetable.id}-${course.courseID}`,
          courseID: course.courseID,
          title: courseName(fresh ?? course),
          timetableName: multiple ? timetable.name : '',
          type,
          before: summarizeCourseForNotice(course),
          after: fresh ? summarizeCourseForNotice(fresh) : null,
        })

      for (const oldCourse of timetable.courses) {
        if (!isSameTerm(oldCourse, currentTerm)) {
          // 同一份課表裡同一個學期的課收在同一份封存裡
          let archive = newArchives.find(
            (item) => item.name === timetable.name && isSameTerm(item, oldCourse),
          )
          if (!archive) {
            archive = {
              id: newID(),
              name: timetable.name,
              year: String(oldCourse.year),
              semester: String(oldCourse.semester),
              courses: [],
            }
            newArchives.push(archive)
          }
          archive.courses.push(oldCourse)
          notice(oldCourse, 'archived', null)
          continue
        }

        const fresh = getFreshCourse(oldCourse.courseID)
        if (fresh && courseSignature(oldCourse) === courseSignature(fresh)) {
          kept.push(oldCourse)
        } else if (fresh) {
          kept.push({ ...fresh })
          notice(oldCourse, 'updated', fresh)
        } else {
          notice(oldCourse, 'removed', null)
        }
      }
      timetable.courses = kept
    }

    if (newArchives.length > 0) {
      archives.value = [...newArchives, ...archives.value].slice(0, MAX_ARCHIVES)
    }
    if (notices.length > 0) persist()
    return notices
  }

  return {
    timetables,
    activeID,
    active,
    courses,
    listItems,
    totalCredits,
    totalHours,
    isSelected,
    add,
    remove,
    clear,
    replaceAll,
    createTimetable,
    switchTimetable,
    renameTimetable,
    deleteTimetable,
    restoreTimetable,
    archives,
    deleteArchive,
    restoreArchive,
    reconcile,
  }
})
