// 課程時間相關的純函式：節次／時段定義、時間篩選、衝堂判斷、課表格子座標。
// 這裡不碰任何 Vue 狀態，方便單獨測試。

import type { Course, CourseDetail, Period, ValidCourseDetail } from '@/types'

export const timeDays = ['週一', '週二', '週三', '週四', '週五', '週六', '週日']

// 北大節次：1~4 為上午、5~9 為下午、10~14 為晚上（進修部／碩專班多為晚上）
export const timePeriods = [
  { key: 'morning', label: '上午', sessions: [1, 2, 3, 4] },
  { key: 'afternoon', label: '下午', sessions: [5, 6, 7, 8, 9] },
  { key: 'evening', label: '晚上', sessions: [10, 11, 12, 13, 14] },
]

// 產生時間篩選字串，例如 getTimeSlot(3, 'afternoon') => '週三下午'
export const getTimeSlot = (day: number, periodKey: string): string => {
  const period = timePeriods.find((p) => p.key === periodKey)
  return `${timeDays[day - 1]}${period ? period.label : ''}`
}

export const timeSlotOptions = timeDays.flatMap((day) => timePeriods.map((p) => `${day}${p.label}`))

const timeSlotMapping: Record<string, { day: number; sessions: number[] }> = Object.fromEntries(
  timeDays.flatMap((day, idx) =>
    timePeriods.map((p) => [`${day}${p.label}`, { day: idx + 1, sessions: p.sessions }]),
  ),
)

// 篩選標籤的縮寫：「週三下午」→「三下」
export const shortTimeSlotLabel = (slot: string): string =>
  slot.replace('週', '').replace('上午', '上').replace('下午', '下').replace('晚上', '晚')

// 部分課程時間尚未確定（courseTime / sessions 為 "N/A"），無法排入課表也無法比對時間
export const isValidCourseDetail = (detail: CourseDetail): detail is ValidCourseDetail =>
  typeof detail.courseTime === 'number' && Array.isArray(detail.sessions)

// 整理一門課的上課時段：同一天、同教室、同單雙週的節次合併後，再切成連續的區段。
// 例如資料裡分開列的「週一 10~12」與「週一 13」會合併成一段「週一 10~13」。
// 回傳的每一段 sessions 為連續節次；時間未定的資料會被略過
export const getTimeSegments = (course: Course): ValidCourseDetail[] => {
  const groups = new Map<string, { detail: ValidCourseDetail; sessions: Set<number> }>()
  for (const detail of course.course_detail || []) {
    if (!isValidCourseDetail(detail)) continue
    const key = `${detail.courseTime}|${detail.time_category}|${detail.place}|${detail.place2 ?? ''}`
    const group = groups.get(key) ?? { detail, sessions: new Set<number>() }
    groups.set(key, group)
    for (const session of detail.sessions) group.sessions.add(session)
  }

  const segments: ValidCourseDetail[] = []
  for (const group of groups.values()) {
    const sorted = [...group.sessions].sort((a, b) => a - b)
    let run: number[] = []
    const flush = () => {
      if (run.length > 0) segments.push({ ...group.detail, sessions: run })
      run = []
    }
    for (const session of sorted) {
      if (run.length > 0 && session !== run[run.length - 1] + 1) flush()
      run.push(session)
    }
    flush()
  }
  return segments.sort((a, b) => a.courseTime - b.courseTime || a.sessions[0] - b.sessions[0])
}

export const hasAnyValidTime = (course: Course): boolean =>
  (course.course_detail || []).some(isValidCourseDetail)

// 課程是否有任何一段時間落在指定時段（例如「週三下午」）
export const matchesTimeSlot = (course: Course, slot: string): boolean => {
  const target = timeSlotMapping[slot]
  if (!target) return false
  return (course.course_detail || []).some(
    (detail) =>
      isValidCourseDetail(detail) &&
      detail.courseTime === target.day &&
      detail.sessions.some((session) => target.sessions.includes(session)),
  )
}

// 單週(O)與雙週(E)的課在同一時段不會真的撞到；每週(A)則與兩者都衝突
export const isAlternatingWeeks = (a: string, b: string): boolean =>
  (a === 'O' && b === 'E') || (a === 'E' && b === 'O')

export const hasTimeConflict = (courseA: Course, courseB: Course): boolean => {
  for (const detailA of courseA.course_detail || []) {
    if (!isValidCourseDetail(detailA)) continue
    for (const detailB of courseB.course_detail || []) {
      if (!isValidCourseDetail(detailB)) continue
      if (detailA.courseTime !== detailB.courseTime) continue
      if (isAlternatingWeeks(detailA.time_category, detailB.time_category)) continue
      if (detailA.sessions.some((session) => detailB.sessions.includes(session))) return true
    }
  }
  return false
}

// 課表的列：第 1~4 節、中午、第 5~9 節、晚上第 10~13 節。
// 晚上各節的鐘點是由進修部 18:30~22:10 的上課區間推算的，學校沒有公告逐節時間表。
export const periods: Period[] = [
  { label: '1', start: '08:10', end: '09:00' },
  { label: '2', start: '09:10', end: '10:00' },
  { label: '3', start: '10:10', end: '11:00' },
  { label: '4', start: '11:10', end: '12:00' },
  { label: '午', start: '12:10', end: '13:00', noon: true },
  { label: '5', start: '13:10', end: '14:00' },
  { label: '6', start: '14:10', end: '15:00' },
  { label: '7', start: '15:10', end: '16:00' },
  { label: '8', start: '16:10', end: '17:00' },
  { label: '9', start: '17:10', end: '18:00' },
  { label: '10', start: '18:30', end: '19:20', evening: true },
  { label: '11', start: '19:25', end: '20:15', evening: true },
  { label: '12', start: '20:25', end: '21:15', evening: true },
  { label: '13', start: '21:20', end: '22:10', evening: true },
]
export const FIRST_EVENING_SESSION = 10

// 節次 -> 課表列（0 起算）。第 1~4 節在中午列之前，第 5 節以後剛好等於節次；超過 13 節的併入最後一列
export const sessionToRow = (session: number): number =>
  session <= 4 ? session - 1 : Math.min(session, periods.length - 1)
