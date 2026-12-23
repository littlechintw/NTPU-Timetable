import { describe, expect, it } from 'vitest'
import {
  buildShareUrl,
  decideImport,
  hasSameCourses,
  parseShareQuery,
} from '@/composables/shareLink'
import type { Timetable } from '@/types'
import { course } from './helpers'

const timetable = (id: string, courseIDs: string[]): Timetable => ({
  id,
  name: id,
  courses: courseIDs.map((courseID) => course(courseID)),
})

describe('分享連結的網址', () => {
  it('產生的網址可以原樣解析回來（名稱含中文與空白）', () => {
    const url = buildShareUrl('https://example.com/?old=1#hash', ['U1', 'U2'], '小明的 A 方案')
    expect(url.startsWith('https://example.com/?courses=U1,U2&name=')).toBe(true)
    expect(parseShareQuery(new URL(url).search)).toEqual({
      courseIDs: ['U1', 'U2'],
      name: '小明的 A 方案',
      term: null,
      restQuery: '',
    })
  })

  it('連結帶著學期，打開時才知道是不是這學期的課表', () => {
    const url = buildShareUrl('https://example.com/', ['U1'], 'A', { year: '115', semester: '2' })
    expect(url.endsWith('&term=115-2')).toBe(true)
    expect(parseShareQuery(new URL(url).search)?.term).toEqual({ year: '115', semester: '2' })
  })

  it('舊版連結沒有學期、或學期格式不對時視為未知', () => {
    expect(parseShareQuery('?courses=U1')?.term).toBeNull()
    expect(parseShareQuery('?courses=U1&term=abc')?.term).toBeNull()
  })

  it('去掉重複與空白的課號，保留其他無關的參數', () => {
    expect(parseShareQuery('?courses=U1,%20U2,,U1&utm=x')).toEqual({
      courseIDs: ['U1', 'U2'],
      name: '',
      term: null,
      restQuery: 'utm=x',
    })
  })

  it('沒有分享參數時回傳 null', () => {
    expect(parseShareQuery('')).toBeNull()
    expect(parseShareQuery('?name=abc')).toBeNull()
  })

  it('太長的課表名稱會被截短', () => {
    expect(parseShareQuery(`?courses=U1&name=${'長'.repeat(50)}`)?.name).toHaveLength(20)
  })
})

describe('decideImport（打開分享連結時要怎麼處理）', () => {
  const mine = timetable('mine', ['U1', 'U2'])

  it('連結裡的課都找不到', () => {
    expect(decideImport([], [mine], mine.courses).type).toBe('not-found')
  })

  it('已經存過一模一樣的課表（順序不同也算）就不再詢問', () => {
    const decision = decideImport(
      [course('U2'), course('U1')],
      [timetable('other', ['U9']), mine],
      [],
    )
    expect(decision).toMatchObject({ type: 'already-saved', timetable: { id: 'mine' } })
  })

  it('目前的課表是空的：直接載入，不會蓋掉任何東西', () => {
    const empty = timetable('empty', [])
    expect(decideImport([course('U5')], [empty, mine], empty.courses).type).toBe('load-into-empty')
  })

  it('目前已經有課：要詢問存成新的還是取代', () => {
    expect(decideImport([course('U5')], [mine], mine.courses).type).toBe('ask')
  })

  it('hasSameCourses 要數量和內容都相同', () => {
    expect(hasSameCourses(mine.courses, ['U2', 'U1'])).toBe(true)
    expect(hasSameCourses(mine.courses, ['U1'])).toBe(false)
    expect(hasSameCourses(mine.courses, ['U1', 'U3'])).toBe(false)
  })
})
