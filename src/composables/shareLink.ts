// 分享連結：把課號、課表名稱和學期放在網址參數裡（?courses=U1066,U1206&name=…&term=115-2）。
// 連結本身就是分享當下的內容，對方開啟後由最新課程資料還原；之後再修改課表，舊連結不會跟著變。

import { computed, ref } from 'vue'
import type { Course, Term, Timetable } from '@/types'
import { termCode, termLabel } from '@/utils/courseFormat'
import { useCourseDataStore } from '@/stores/courseData'
import { MAX_NAME_LENGTH, useSelectionStore } from '@/stores/selection'
import { useUiStore } from '@/stores/ui'
import { track } from '@/utils/analytics'

const COURSES_PARAM = 'courses'
const NAME_PARAM = 'name'
const TERM_PARAM = 'term'
const SHARED_DEFAULT_NAME = '分享的課表'

// ---------- 純函式（不碰狀態，方便測試） ----------

export const buildShareUrl = (
  baseUrl: string,
  courseIDs: string[],
  name: string,
  term: Term | null = null,
): string => {
  const url = new URL(baseUrl)
  url.search = ''
  url.hash = ''
  const termPart = term ? `&${TERM_PARAM}=${termCode(term)}` : ''
  return `${url.toString()}?${COURSES_PARAM}=${courseIDs.join(',')}&${NAME_PARAM}=${encodeURIComponent(name)}${termPart}`
}

export interface SharedLink {
  courseIDs: string[] // 去除重複與空白後的課號
  name: string // 對方的課表名稱，沒有時為空字串
  term: Term | null // 連結是哪個學期的課表；舊版連結沒有這項資訊
  restQuery: string // 拿掉分享參數後剩下的查詢字串（不含 ?）
}

// 網址裡沒有分享的課表時回傳 null
export const parseShareQuery = (query: string): SharedLink | null => {
  const params = new URLSearchParams(query)
  const raw = params.get(COURSES_PARAM)
  if (!raw) return null
  const name = (params.get(NAME_PARAM) || '').trim().slice(0, MAX_NAME_LENGTH)
  const termMatch = (params.get(TERM_PARAM) || '').match(/^(\d+)-(\d+)$/)
  const term = termMatch ? { year: termMatch[1], semester: termMatch[2] } : null
  params.delete(TERM_PARAM)
  params.delete(COURSES_PARAM)
  params.delete(NAME_PARAM)
  const courseIDs = [
    ...new Set(
      raw
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  ]
  return { courseIDs, name, term, restQuery: params.toString() }
}

export const hasSameCourses = (courses: Course[], courseIDs: string[]): boolean =>
  courses.length === courseIDs.length &&
  courses.every((course) => courseIDs.includes(course.courseID))

export type ImportDecision =
  | { type: 'not-found' } // 連結裡的課在目前學期都找不到
  | { type: 'already-saved'; timetable: Timetable } // 已經存過一模一樣的課表
  | { type: 'load-into-empty' } // 目前的課表是空的，不會蓋掉任何東西
  | { type: 'ask' } // 已經有課了，要問使用者存成新的還是取代

export const decideImport = (
  sharedCourses: Course[],
  timetables: Timetable[],
  activeCourses: Course[],
): ImportDecision => {
  if (sharedCourses.length === 0) return { type: 'not-found' }
  const ids = sharedCourses.map((course) => course.courseID)
  const existing = timetables.find((timetable) => hasSameCourses(timetable.courses, ids))
  if (existing) return { type: 'already-saved', timetable: existing }
  if (activeCourses.length === 0) return { type: 'load-into-empty' }
  return { type: 'ask' }
}

// ---------- 接上狀態 ----------

export function useShareLink() {
  const courseData = useCourseDataStore()
  const selection = useSelectionStore()
  const ui = useUiStore()

  // 等待使用者決定怎麼處理的分享課表
  const pendingShare = ref<{ name: string; courses: Course[] } | null>(null)

  const shareUrl = computed(() =>
    buildShareUrl(
      window.location.href,
      selection.courses.map((course) => course.courseID),
      selection.active.name,
      courseData.term,
    ),
  )

  const finish = (message: string, duration?: number) => {
    pendingShare.value = null
    ui.mobileTab = 'timetable'
    ui.showToast(message, duration ? { duration } : {})
  }

  function importAsNew(name: string) {
    if (!pendingShare.value) return
    track('share_import', { choice: 'new' })
    const timetable = selection.createTimetable(
      name || pendingShare.value.name,
      pendingShare.value.courses,
    )
    finish(`已存成新課表「${timetable.name}」，原本的課表還在，可以從上方切換`)
  }

  function importReplace() {
    if (!pendingShare.value) return
    track('share_import', { choice: 'replace' })
    const count = pendingShare.value.courses.length
    selection.replaceAll(pendingShare.value.courses)
    finish(`已用分享的課表取代（${count} 門課）`)
  }

  function cancelImport() {
    track('share_import', { choice: 'cancel' })
    pendingShare.value = null
  }

  // 處理網址裡的分享課表（課程資料載入後呼叫）；回傳網址裡是否有分享的課表
  function handleShareLink(): boolean {
    const shared = parseShareQuery(window.location.search)
    if (!shared) return false

    // 處理完就把參數拿掉，之後重新整理才不會又跳出來
    window.history.replaceState(
      null,
      '',
      window.location.pathname + (shared.restQuery ? `?${shared.restQuery}` : ''),
    )

    // 別的學期的連結：課號在這學期可能是完全不同的課，不能照課號載入
    const current = courseData.term
    if (shared.term && current && termCode(shared.term) !== termCode(current)) {
      track('share_import', { choice: 'other_term' })
      ui.showToast(
        `這個連結是 ${termLabel(shared.term)} 的課表，現在是 ${termLabel(current)}，沒辦法開啟`,
        { duration: 9000 },
      )
      return true
    }

    const courses = shared.courseIDs
      .map((id) => courseData.getCourse(id))
      .filter((course): course is Course => course !== null)
    const decision = decideImport(courses, selection.timetables, selection.courses)

    switch (decision.type) {
      case 'not-found':
        ui.showToast('分享連結裡的課程在目前學期找不到')
        break
      case 'already-saved': {
        const isCurrent = decision.timetable.id === selection.activeID
        track('share_import', { choice: 'already_saved' })
        selection.switchTimetable(decision.timetable.id)
        finish(
          isCurrent
            ? `連結裡的課表和你目前的「${decision.timetable.name}」一模一樣，不需要另外儲存`
            : `這份課表你已經存過了，已切換到「${decision.timetable.name}」`,
          7000,
        )
        break
      }
      case 'load-into-empty':
        track('share_import', { choice: 'auto_empty' })
        selection.replaceAll(courses)
        // 只有一份、還叫預設名稱的空課表就不改名，避免把使用者的「我的課表」變成別人的名字
        if (shared.name && selection.timetables.length > 1) {
          selection.renameTimetable(selection.activeID, shared.name)
        }
        finish(`已載入分享的課表（${courses.length} 門課）`)
        break
      case 'ask':
        pendingShare.value = { name: shared.name || SHARED_DEFAULT_NAME, courses }
        break
    }
    return true
  }

  return { shareUrl, pendingShare, handleShareLink, importAsNew, importReplace, cancelImport }
}
