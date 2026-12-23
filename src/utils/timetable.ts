// 由已選課程建立課表上的色塊資料（純函式）

import type { Course, DayColumn, TimetableBlock, TimetableLayout } from '@/types'
import {
  FIRST_EVENING_SESSION,
  getTimeSegments,
  isAlternatingWeeks,
  sessionToRow,
} from './courseTime'
import { courseKind, hasPlace } from './courseFormat'

// 星期的顯示順序：週一～週五，週末（六、日）只在需要時顯示
export const weekdayColumns: DayColumn[] = [
  { day: 1, label: '一' },
  { day: 2, label: '二' },
  { day: 3, label: '三' },
  { day: 4, label: '四' },
  { day: 5, label: '五' },
]
export const weekendColumns: DayColumn[] = [
  { day: 6, label: '六' },
  { day: 7, label: '日' },
]

const overlaps = (a: TimetableBlock, b: TimetableBlock): boolean =>
  a.day === b.day && a.rowStart <= b.rowEnd && b.rowStart <= a.rowEnd

// 一門課 -> 多個色塊（每段連續上課時間一塊）
const courseToBlocks = (course: Course, preview: boolean): TimetableBlock[] => {
  const kind = courseKind(course)
  return getTimeSegments(course).map((segment) => {
    const first = segment.sessions[0]
    const last = segment.sessions[segment.sessions.length - 1]
    return {
      key: `${preview ? 'p' : 's'}-${course.courseID}-${segment.courseTime}-${first}-${segment.place}`,
      courseID: course.courseID,
      name: course.title?.ch ?? '',
      place: hasPlace(segment) ? segment.place : '',
      place2: segment.place2 || '',
      week: segment.time_category === 'O' ? '單週' : segment.time_category === 'E' ? '雙週' : '',
      weekCode: segment.time_category,
      day: segment.courseTime,
      rowStart: sessionToRow(first),
      rowEnd: sessionToRow(last),
      evening: last >= FIRST_EVENING_SESSION,
      kind,
      preview,
      conflict: false,
      lane: 0,
      lanes: 1,
    }
  })
}

// 同一天時間重疊的色塊並排顯示：把互相重疊的色塊分成一群，群內依序排進不重疊的欄
const assignLanes = (dayBlocks: TimetableBlock[]): void => {
  const sorted = [...dayBlocks].sort((a, b) => a.rowStart - b.rowStart || b.rowEnd - a.rowEnd)
  let cluster: TimetableBlock[] = []
  let clusterEnd = -1
  const flush = () => {
    const laneEnds: number[] = []
    for (const block of cluster) {
      let lane = laneEnds.findIndex((end) => end < block.rowStart)
      if (lane === -1) lane = laneEnds.length
      laneEnds[lane] = block.rowEnd
      block.lane = lane
    }
    for (const block of cluster) block.lanes = laneEnds.length
    cluster = []
  }
  for (const block of sorted) {
    if (cluster.length > 0 && block.rowStart > clusterEnd) flush()
    cluster.push(block)
    clusterEnd = Math.max(clusterEnd, block.rowEnd)
  }
  if (cluster.length > 0) flush()
}

// courses：已選課程；previewCourse：滑鼠停在搜尋結果上時預覽的課程（可為 null）
// 色塊顏色由課程類別（block.kind）決定，樣式在 TimetableGrid
export const buildTimetableBlocks = (
  courses: Course[],
  previewCourse: Course | null = null,
): TimetableLayout => {
  const blocks = courses.flatMap((course) => courseToBlocks(course, false))
  if (previewCourse && !courses.some((course) => course.courseID === previewCourse.courseID)) {
    blocks.push(...courseToBlocks(previewCourse, true))
  }

  for (let i = 0; i < blocks.length; i++) {
    for (let j = i + 1; j < blocks.length; j++) {
      const a = blocks[i]
      const b = blocks[j]
      if (a.courseID === b.courseID || !overlaps(a, b)) continue
      if (isAlternatingWeeks(a.weekCode, b.weekCode)) continue // 單週與雙週的課不會真的撞到
      a.conflict = true
      b.conflict = true
    }
  }

  for (let day = 1; day <= 7; day++) {
    assignLanes(blocks.filter((block) => block.day === day))
  }

  return {
    blocks,
    hasWeekend: blocks.some((block) => block.day >= 6),
    hasEvening: blocks.some((block) => block.evening),
  }
}
