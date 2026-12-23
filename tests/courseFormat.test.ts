import { describe, expect, it } from 'vitest'
import {
  courseKind,
  courseSignature,
  formatCourseTimes,
  getCompulsoryForLevel,
  semesterLabel,
} from '@/utils/courseFormat'
import { course, detail, untimed } from './helpers'

describe('courseKind（決定課表色塊的顏色）', () => {
  it('依必選修代碼分類', () => {
    expect(courseKind(course('A', { compulsory: ['必', '教必'] }))).toBe('required')
    expect(courseKind(course('B', { compulsory: ['選'] }))).toBe('elective')
    expect(courseKind(course('C', { compulsory: ['通'] }))).toBe('general')
  })

  it('同一門課對不同系所有必有選時歸為 mixed；沒有資料也是 mixed', () => {
    expect(courseKind(course('D', { compulsory: ['必', '選'] }))).toBe('mixed')
    expect(courseKind(course('E', { compulsory: [] }))).toBe('mixed')
  })
})

describe('formatCourseTimes', () => {
  it('顯示星期與節次範圍，單雙週加註', () => {
    const times = formatCourseTimes(
      course('A', { course_detail: [detail(1, [5, 6, 7], '公1F16'), detail(3, [2], 'N/A', 'O')] }),
    )
    expect(times).toEqual([
      { text: '週一 5–7 節', place: '公1F16', place2: '' },
      { text: '週三 2 節（單週）', place: '', place2: '' },
    ])
  })

  it('完全沒有可用時間時顯示「時間未定」', () => {
    expect(formatCourseTimes(course('T', { course_detail: [untimed()] }))).toEqual([
      { text: '時間未定', place: '', place2: '' },
    ])
  })

  it('有第二教室時一起帶出來', () => {
    const slot = { ...detail(1, [10, 11], '戶外籃排球場'), place2: '313' }
    expect(formatCourseTimes(course('A', { course_detail: [slot] }))).toEqual([
      { text: '週一 10–11 節', place: '戶外籃排球場', place2: '313' },
    ])
  })
})

describe('courseSignature（判斷課程內容有沒有變）', () => {
  it('時間、老師、學分任何一項變了，簽章就不同', () => {
    const base = course('A')
    expect(courseSignature(base)).toBe(courseSignature(course('A')))
    expect(courseSignature(base)).not.toBe(
      courseSignature(course('A', { course_detail: [detail(2, [3, 4])] })),
    )
    expect(courseSignature(base)).not.toBe(courseSignature(course('A', { teacher: ['李老師'] })))
    expect(courseSignature(base)).not.toBe(courseSignature(course('A', { credit: '2' })))
  })

  it('第二教室變了也算有變；原本沒有第二教室的課簽章不受影響', () => {
    const slot = detail(1, [5, 6])
    const plain = course('A', { course_detail: [slot] })
    const withSecond = course('A', { course_detail: [{ ...slot, place2: '313' }] })
    expect(courseSignature(plain)).not.toBe(courseSignature(withSecond))
    expect(courseSignature(plain)).toContain(JSON.stringify(slot.original))
  })

  it('學期不同也視為不同：課號可能被重新編給另一門課', () => {
    expect(courseSignature(course('A'))).not.toBe(courseSignature(course('A', { semester: '1' })))
  })
})

describe('其他', () => {
  it('學期名稱', () => {
    expect(semesterLabel('1')).toBe('上學期')
    expect(semesterLabel(2)).toBe('下學期')
    expect(semesterLabel('3')).toBe('第3學期')
  })

  it('取得某個開放修課系所對應的必選修代碼', () => {
    const c = course('A', {
      department_level: [
        { grade: '1', class: '', category: '資工系', original: '資工系1' },
        { grade: '2', class: '', category: '電機系', original: '電機系2' },
      ],
      compulsory: ['必', '選'],
    })
    expect(getCompulsoryForLevel(c, '電機系2')).toBe('選')
    expect(getCompulsoryForLevel(c, '不存在')).toBe('Error!')
  })
})
