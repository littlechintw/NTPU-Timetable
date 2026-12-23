// 課表與已選課程：可以存多份課表（各自命名），一次只編輯其中一份（目前的課表）。
// 全部存在 localStorage；課程內容是完整的課程資料加上 index（加入順序的編號）。

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { courseSignature, summarizeCourseForNotice, toListItem } from '@/utils/courseFormat'
import { storageGet, storageSet } from '@/utils/storage'

const STORAGE_KEY = 'Timetables'
const LEGACY_KEY = 'SelectCourse' // 舊版只有一份課表時用的儲存位置，第一次載入時轉成新格式
export const DEFAULT_TIMETABLE_NAME = '我的課表'
export const MAX_NAME_LENGTH = 20

const newID = () => `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

const parseJSON = (text, fallback) => {
  try {
    return JSON.parse(text) ?? fallback
  } catch {
    return fallback
  }
}

const readStorage = () => {
  const saved = parseJSON(storageGet(STORAGE_KEY), null)
  const list = Array.isArray(saved?.timetables)
    ? saved.timetables
        .filter((item) => item && Array.isArray(item.courses))
        .map((item) => ({
          id: String(item.id || newID()),
          name: String(item.name || DEFAULT_TIMETABLE_NAME),
          courses: item.courses,
        }))
    : []

  if (list.length === 0) {
    const legacy = parseJSON(storageGet(LEGACY_KEY), [])
    list.push({
      id: newID(),
      name: DEFAULT_TIMETABLE_NAME,
      courses: Array.isArray(legacy) ? legacy : [],
    })
  }
  const activeID = list.some((item) => item.id === saved?.activeID) ? saved.activeID : list[0].id
  return { list, activeID }
}

export const useSelectionStore = defineStore('selection', () => {
  const initial = readStorage()
  const timetables = ref(initial.list) // [{ id, name, courses }]
  const activeID = ref(initial.activeID)

  const active = computed(
    () => timetables.value.find((item) => item.id === activeID.value) || timetables.value[0],
  )

  // 目前這份課表的課程；其他元件只需要讀寫這個，不用知道有多份課表
  const courses = computed({
    get: () => active.value.courses,
    set: (list) => {
      active.value.courses = list
    },
  })

  const selectedIDs = computed(() => new Set(courses.value.map((course) => course.courseID)))
  const listItems = computed(() => courses.value.map(toListItem))
  const totalCredits = computed(() =>
    courses.value.reduce((sum, c) => sum + (parseInt(c.credit) || 0), 0),
  )
  const totalHours = computed(() =>
    courses.value.reduce((sum, c) => sum + (parseInt(c.hours) || 0), 0),
  )

  const isSelected = (courseID) => selectedIDs.value.has(courseID)

  const persist = () => {
    storageSet(
      STORAGE_KEY,
      JSON.stringify({ activeID: activeID.value, timetables: timetables.value }),
    )
  }

  // index 是每門課的編號：取目前沒被用到的最小值（舊版用它決定顏色，資料格式維持相容）
  const nextIndex = () => {
    const used = new Set(courses.value.map((course) => course.index))
    let index = 0
    while (used.has(index)) index += 1
    return index
  }

  const withIndex = (list) =>
    list.map((course, position) => ({
      ...course,
      index: typeof course.index === 'number' ? course.index : position,
    }))

  function add(course) {
    if (!course || isSelected(course.courseID)) return
    courses.value.push({ ...course, index: nextIndex() })
    persist()
  }

  function remove(courseID) {
    courses.value = courses.value.filter((course) => course.courseID !== courseID)
    persist()
  }

  function toggle(course) {
    if (!course) return
    if (isSelected(course.courseID)) remove(course.courseID)
    else add(course)
  }

  function clear() {
    courses.value = []
    persist()
  }

  // 把目前這份課表的內容整份換掉（復原、用分享連結取代時使用）
  function replaceAll(list) {
    courses.value = withIndex(list)
    persist()
  }

  // ---------- 多份課表 ----------

  const cleanName = (name) =>
    String(name || '')
      .trim()
      .slice(0, MAX_NAME_LENGTH)

  // 名稱重複時自動加上編號，例如「分享的課表 2」
  const uniqueName = (name) => {
    const base = cleanName(name) || DEFAULT_TIMETABLE_NAME
    const taken = new Set(timetables.value.map((item) => item.name))
    if (!taken.has(base)) return base
    let number = 2
    while (taken.has(`${base} ${number}`)) number += 1
    return `${base} ${number}`
  }

  // 新增一份課表並切換過去；回傳新課表
  function createTimetable(name, list = []) {
    const timetable = { id: newID(), name: uniqueName(name), courses: withIndex(list) }
    timetables.value.push(timetable)
    activeID.value = timetable.id
    persist()
    return timetable
  }

  function switchTimetable(id) {
    if (!timetables.value.some((item) => item.id === id)) return
    activeID.value = id
    persist()
  }

  function renameTimetable(id, name) {
    const timetable = timetables.value.find((item) => item.id === id)
    const value = cleanName(name)
    if (!timetable || !value) return false
    timetable.name = value
    persist()
    return true
  }

  // 至少要留一份課表；刪掉目前這份時改顯示第一份。回傳被刪掉的課表與原本的位置（復原用）
  function deleteTimetable(id) {
    const position = timetables.value.findIndex((item) => item.id === id)
    if (position === -1 || timetables.value.length <= 1) return null
    const [removed] = timetables.value.splice(position, 1)
    if (activeID.value === id) activeID.value = timetables.value[0].id
    persist()
    return { timetable: removed, position }
  }

  function restoreTimetable({ timetable, position }) {
    timetables.value.splice(position, 0, timetable)
    activeID.value = timetable.id
    persist()
  }

  // 每次開啟時，比對每一份課表與最新抓取的課程資料，回傳異動清單給使用者看：
  // - 同一學期、內容有變（改時間、教室、老師、學分…）：直接更新成最新資料，留在課表裡（updated）
  // - 找不到了（停開、課號變動）：從課表移除（removed）
  // - 換了新學期：同一個課號可能已經是不同的課，從課表移除（changed）
  function reconcile(getFreshCourse) {
    const notices = []
    const multiple = timetables.value.length > 1
    const sameTerm = (a, b) => a.year === b.year && a.semester === b.semester

    for (const timetable of timetables.value) {
      const kept = []
      for (const oldCourse of timetable.courses) {
        const fresh = getFreshCourse(oldCourse.courseID)
        if (fresh && courseSignature(oldCourse) === courseSignature(fresh)) {
          kept.push(oldCourse)
          continue
        }
        const updated = Boolean(fresh) && sameTerm(oldCourse, fresh)
        if (updated) kept.push({ ...fresh, index: oldCourse.index })
        notices.push({
          key: `${timetable.id}-${oldCourse.courseID}`,
          courseID: oldCourse.courseID,
          title: fresh?.title?.ch || oldCourse.title?.ch || oldCourse.courseID,
          timetableName: multiple ? timetable.name : '',
          type: updated ? 'updated' : fresh ? 'changed' : 'removed',
          before: summarizeCourseForNotice(oldCourse),
          after: fresh ? summarizeCourseForNotice(fresh) : null,
        })
      }
      timetable.courses = kept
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
    toggle,
    clear,
    replaceAll,
    createTimetable,
    switchTimetable,
    renameTimetable,
    deleteTimetable,
    restoreTimetable,
    reconcile,
  }
})
