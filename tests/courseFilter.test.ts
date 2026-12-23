import { describe, expect, it } from 'vitest'
import {
  compareCourses,
  createEmptyFilters,
  filterValueLabel,
  listDimensions,
  matchesFilters,
  matchesKeywords,
  parseKeywords,
} from '@/utils/courseFilter'
import { course, detail, untimed } from './helpers'

const filters = (overrides = {}) => ({ ...createEmptyFilters(), ...overrides })

describe('關鍵字', () => {
  it('以空白切開、轉小寫、去掉多餘空白', () => {
    expect(parseKeywords('  資工  Python ')).toEqual(['資工', 'python'])
  })

  it('每個詞都要出現，可以比對課名、老師、課號、系所', () => {
    const c = course('U1234', { title: { ch: '演算法', en: 'Algorithms' }, teacher: ['陳小明'] })
    expect(matchesKeywords(c, parseKeywords('演算法 陳小明'))).toBe(true)
    expect(matchesKeywords(c, parseKeywords('u1234'))).toBe(true)
    expect(matchesKeywords(c, parseKeywords('algorithms 資工'))).toBe(true)
    expect(matchesKeywords(c, parseKeywords('演算法 李大華'))).toBe(false)
    expect(matchesKeywords(c, [])).toBe(true)
  })

  it('課名越符合的排越前面，其次大學部優先', () => {
    const exact = course('M0001', { title: { ch: '統計' } })
    const prefix = course('U0003', { title: { ch: '統計學' } })
    const contains = course('U0002', { title: { ch: '商用統計' } })
    const elsewhere = course('U0001', { title: { ch: '微積分' }, department: '統計系' })
    const sorted = [elsewhere, contains, prefix, exact].sort(compareCourses(['統計']))
    expect(sorted.map((c) => c.courseID)).toEqual(['M0001', 'U0003', 'U0002', 'U0001'])
  })
})

describe('matchesFilters', () => {
  it('沒有任何條件時全部通過', () => {
    expect(matchesFilters(course('U1'), filters())).toEqual({ ok: true })
  })

  it('學制看課號第一個字母', () => {
    expect(matchesFilters(course('U1'), filters({ programs: ['大學部'] })).ok).toBe(true)
    expect(matchesFilters(course('M1'), filters({ programs: ['大學部'] })).ok).toBe(false)
    expect(matchesFilters(course('M1'), filters({ programs: ['大學部', '碩博士班'] })).ok).toBe(
      true,
    )
  })

  it('系所與必選修要針對同一筆開放修課資訊一起判斷', () => {
    // 對資工系是必修、對電機系是選修
    const c = course('U1', {
      department_level: [
        { grade: '1', class: '', category: '資工系', original: '資工系1' },
        { grade: '2', class: '', category: '電機系', original: '電機系2' },
      ],
      compulsory: ['必', '選'],
    })
    expect(matchesFilters(c, filters({ departments: ['資工系'], courseTypes: ['必修'] })).ok).toBe(
      true,
    )
    expect(matchesFilters(c, filters({ departments: ['電機系'], courseTypes: ['必修'] })).ok).toBe(
      false,
    )
    expect(matchesFilters(c, filters({ departments: ['電機系'], grades: ['2'] })).ok).toBe(true)
    expect(matchesFilters(c, filters({ departments: ['資工系'], grades: ['2'] })).ok).toBe(false)
  })

  it('學分數：一般是剛好等於，4+ 是大於等於', () => {
    expect(matchesFilters(course('U1', { credit: '3' }), filters({ credits: ['3'] })).ok).toBe(true)
    expect(matchesFilters(course('U1', { credit: '3' }), filters({ credits: ['2'] })).ok).toBe(
      false,
    )
    expect(matchesFilters(course('U1', { credit: '6' }), filters({ credits: ['4+'] })).ok).toBe(
      true,
    )
  })

  it('時間篩選：時間未定的課另外回報原因，讓畫面可以提示', () => {
    const afternoon = filters({ timeSlots: ['週三下午'] })
    expect(matchesFilters(course('U1', { course_detail: [detail(3, [6])] }), afternoon).ok).toBe(
      true,
    )
    expect(matchesFilters(course('U2', { course_detail: [detail(3, [2])] }), afternoon)).toEqual({
      ok: false,
      reason: 'time',
    })
    expect(matchesFilters(course('U3', { course_detail: [untimed()] }), afternoon)).toEqual({
      ok: false,
      reason: 'time-undetermined',
    })
  })

  it('通識向度比對 department_level.original', () => {
    const general = course('U1', {
      department_level: [{ grade: 'N/A', class: 'N/A', category: 'N/A', original: '105-向度二' }],
      compulsory: ['通'],
    })
    expect(matchesFilters(general, filters({ dimensions: ['105-向度二'] })).ok).toBe(true)
    expect(matchesFilters(general, filters({ dimensions: ['105-向度三'] })).ok).toBe(false)
  })
})

describe('選項與顯示文字', () => {
  it('向度依國字數字排序，不是字串排序', () => {
    const make = (original: string) =>
      course(original, {
        department_level: [{ grade: 'N/A', class: 'N/A', category: 'N/A', original }],
      })
    const list = listDimensions(['105-向度三', '105-向度一', '105-向度二'].map(make))
    expect(list).toEqual(['105-向度一', '105-向度二', '105-向度三'])
  })

  it('篩選值的顯示文字', () => {
    expect(filterValueLabel('grades', '2')).toBe('2 年級')
    expect(filterValueLabel('credits', '4+')).toBe('4 學分以上')
    expect(filterValueLabel('credits', '2')).toBe('2 學分')
    expect(filterValueLabel('dimensions', '105-向度二')).toBe('向度二')
    expect(filterValueLabel('departments', '資工系')).toBe('資工系')
  })
})
