import { describe, expect, it } from 'vitest'
import {
  getTimeSegments,
  hasAnyValidTime,
  hasTimeConflict,
  matchesTimeSlot,
  sessionToRow,
} from '@/utils/courseTime'
import { course, detail, untimed } from './helpers'

describe('hasTimeConflict', () => {
  it('同一天、節次有重疊就算衝堂', () => {
    const a = course('A', { course_detail: [detail(1, [3, 4])] })
    const b = course('B', { course_detail: [detail(1, [4, 5])] })
    expect(hasTimeConflict(a, b)).toBe(true)
  })

  it('不同天、或同一天但節次不重疊不算衝堂', () => {
    const a = course('A', { course_detail: [detail(1, [3, 4])] })
    expect(hasTimeConflict(a, course('B', { course_detail: [detail(2, [3, 4])] }))).toBe(false)
    expect(hasTimeConflict(a, course('C', { course_detail: [detail(1, [5, 6])] }))).toBe(false)
  })

  it('單週和雙週的課排在同一時段不算衝堂，但每週的課和兩者都衝堂', () => {
    const odd = course('O', { course_detail: [detail(1, [3], 'A101', 'O')] })
    const even = course('E', { course_detail: [detail(1, [3], 'A101', 'E')] })
    const weekly = course('W', { course_detail: [detail(1, [3])] })
    expect(hasTimeConflict(odd, even)).toBe(false)
    expect(hasTimeConflict(odd, weekly)).toBe(true)
    expect(hasTimeConflict(even, weekly)).toBe(true)
  })

  it('時間未定的課不會和任何課衝堂', () => {
    const tbd = course('T', { course_detail: [untimed()] })
    expect(hasTimeConflict(tbd, course('A'))).toBe(false)
    expect(hasAnyValidTime(tbd)).toBe(false)
  })
})

describe('getTimeSegments', () => {
  it('同一天同教室分開列的節次會合併成連續的一段', () => {
    const merged = getTimeSegments(
      course('A', { course_detail: [detail(1, [10, 11, 12]), detail(1, [13])] }),
    )
    expect(merged).toHaveLength(1)
    expect(merged[0].sessions).toEqual([10, 11, 12, 13])
  })

  it('不連續的節次切成兩段，並依星期、節次排序', () => {
    const segments = getTimeSegments(
      course('A', { course_detail: [detail(3, [7, 8]), detail(1, [1, 2, 5])] }),
    )
    expect(segments.map((s) => [s.courseTime, s.sessions])).toEqual([
      [1, [1, 2]],
      [1, [5]],
      [3, [7, 8]],
    ])
  })

  it('不同教室不合併；時間未定的資料略過', () => {
    const segments = getTimeSegments(
      course('A', { course_detail: [detail(1, [3], 'A101'), detail(1, [4], 'B202'), untimed()] }),
    )
    expect(segments.map((s) => s.place)).toEqual(['A101', 'B202'])
  })
})

describe('matchesTimeSlot', () => {
  it('依星期與上午／下午／晚上判斷', () => {
    const a = course('A', { course_detail: [detail(3, [5, 6])] })
    expect(matchesTimeSlot(a, '週三下午')).toBe(true)
    expect(matchesTimeSlot(a, '週三上午')).toBe(false)
    expect(matchesTimeSlot(a, '週四下午')).toBe(false)
    expect(matchesTimeSlot(a, '亂打的')).toBe(false)
  })
})

describe('sessionToRow', () => {
  it('第 1～4 節在中午列之前，第 5 節以後要多跳過中午那一列', () => {
    expect([1, 4, 5, 9, 10, 13].map(sessionToRow)).toEqual([0, 3, 5, 9, 10, 13])
  })

  it('超過課表最後一節的併入最後一列', () => {
    expect(sessionToRow(14)).toBe(13)
  })
})
