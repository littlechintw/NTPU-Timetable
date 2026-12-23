// 搜尋與篩選的純函式：關鍵字比對、篩選條件比對、篩選選項的抽取

import type { Course, DepartmentLevel, FilterVerdict, Filters } from '@/types'
import { hasAnyValidTime, matchesTimeSlot } from './courseTime'

// 課程性質對應到資料中 compulsory 欄位的實際值（教育學程的 教必/教選 併入 必修/選修）
export const courseTypeMapping: Record<string, string[]> = {
  必修: ['必', '教必'],
  選修: ['選', '教選'],
  通識: ['通'],
}
export const courseTypeOptions = Object.keys(courseTypeMapping)
export const gradeOptions = ['1', '2', '3', '4', '5']
export const creditOptions = ['0', '1', '2', '3', '4+']

// 學制由課號的第一個字母決定：U 大學部（日間）、N 進修學士班、M 碩博士班、P 碩士在職專班
export const programMapping: Record<string, string> = {
  大學部: 'U',
  進修學士班: 'N',
  碩博士班: 'M',
  碩士在職專班: 'P',
}
export const programOptions = Object.keys(programMapping)

// 各類篩選：同類別內是 OR，不同類別之間是 AND
export const createEmptyFilters = (): Filters => ({
  programs: [], // 學制，值為 programOptions 之一
  departments: [], // 系所，值為 department_level.category
  grades: [], // 年級，值為 department_level.grade
  dimensions: [], // 通識向度，值為 department_level.original（例如「105-向度二」）
  courseTypes: [], // 必修 / 選修 / 通識
  credits: [], // '0' ~ '3' 或 '4+'
  timeSlots: [], // 例如「週三下午」
})

// 通識向度在資料裡是 department_level 的一筆，original 形如「105-向度二」
export const isDimensionLevel = (level: DepartmentLevel | undefined): boolean =>
  /向度/.test(level?.original || '')
export const dimensionLabel = (original: string): string => original.replace(/^\d+-/, '')

// 篩選值顯示在畫面上的文字（年級加「年級」、學分加「學分」、向度拿掉前面的學年）
export const filterValueLabel = (key: keyof Filters, value: string): string => {
  if (key === 'grades') return `${value} 年級`
  if (key === 'credits') return value === '4+' ? '4 學分以上' : `${value} 學分`
  if (key === 'dimensions') return dimensionLabel(value)
  return value
}

// 系所篩選用的名稱：以 category（不含年級班別，如「資工系」）為主；
// 少數資料 category 為 N/A（多為學程），退回使用 original 全名
export const getLevelDepartment = (level: DepartmentLevel): string => {
  if (level.category && level.category !== 'N/A') return level.category
  return level.original || ''
}

export const listDepartments = (courses: Course[]): string[] => {
  const names = new Set<string>()
  for (const course of courses) {
    for (const level of course.department_level || []) {
      const name = getLevelDepartment(level)
      if (name) names.add(name)
    }
  }
  return Array.from(names).sort()
}

// 向度以國字數字排序（一、二、三…），單純字串排序會變成「一三二五六四」
const CHINESE_NUMERALS = '一二三四五六七八九十'
const dimensionOrder = (original: string): number => {
  const match = original.match(/向度(.)/)
  const index = match ? CHINESE_NUMERALS.indexOf(match[1]) : -1
  return index === -1 ? 99 : index
}

export const listDimensions = (courses: Course[]): string[] => {
  const names = new Set<string>()
  for (const course of courses) {
    for (const level of course.department_level || []) {
      if (isDimensionLevel(level)) names.add(level.original)
    }
  }
  return Array.from(names).sort(
    (a, b) => dimensionOrder(a) - dimensionOrder(b) || a.localeCompare(b),
  )
}

// 關鍵字以空白切成多個詞，全部都要出現（AND），例如「資工 演算法」
export const parseKeywords = (input: string): string[] =>
  input.trim().toLowerCase().split(/\s+/).filter(Boolean)

const teacherList = (course: Course): string[] =>
  Array.isArray(course.teacher) ? course.teacher : course.teacher ? [course.teacher] : []

const keywordHaystack = (course: Course): string =>
  [
    course.courseID,
    course.title?.ch,
    course.title?.en,
    teacherList(course).join(' '),
    course.department,
    ...(course.department_level || []).map(
      (level) => `${level.category || ''} ${level.original || ''}`,
    ),
  ]
    .join(' ')
    .toLowerCase()

export const matchesKeywords = (course: Course, keywords: string[]): boolean => {
  if (keywords.length === 0) return true
  const haystack = keywordHaystack(course)
  return keywords.every((word) => haystack.includes(word))
}

// 搜尋結果的排序：課名越符合關鍵字的排越前面，其次大學部優先，最後依課號
const PROGRAM_ORDER = 'UNMP'
export const relevanceRank = (course: Course, keywords: string[]): number => {
  if (keywords.length === 0) return 0
  const title = (course.title?.ch || '').toLowerCase()
  const phrase = keywords.join(' ')
  if (title === phrase) return 0
  if (title.startsWith(keywords[0])) return 1
  if (keywords.some((word) => title.includes(word))) return 2
  return 3
}
export const compareCourses =
  (keywords: string[]) =>
  (a: Course, b: Course): number => {
    const order = (course: Course) => {
      const index = PROGRAM_ORDER.indexOf((course.courseID || '')[0])
      return index === -1 ? PROGRAM_ORDER.length : index
    }
    return (
      relevanceRank(a, keywords) - relevanceRank(b, keywords) ||
      order(a) - order(b) ||
      a.courseID.localeCompare(b.courseID)
    )
  }

const matchesCredit = (course: Course, ranges: string[]): boolean => {
  const credits = course.credit ? parseInt(course.credit) : 0
  return ranges.some((range) =>
    range.endsWith('+') ? credits >= parseInt(range) : credits === parseInt(range),
  )
}

// 系所、年級、課程性質要針對「同一筆開放修課資訊」一起判斷：
// department_level[i] 與 compulsory[i] 一一對應，同一門課對甲系可能是必修、對乙系是選修。
// （通識向度會多出 department_level 但沒有對應的 compulsory，配對時略過即可）
const matchesDepartmentPair = (course: Course, filters: Filters): boolean => {
  const { departments, grades, courseTypes } = filters
  if (departments.length === 0 && grades.length === 0 && courseTypes.length === 0) return true

  const levels = course.department_level || []
  const compulsory = course.compulsory || []
  const acceptedCodes = courseTypes.flatMap((type) => courseTypeMapping[type] || [])
  const pairCount = Math.max(levels.length, compulsory.length)

  for (let i = 0; i < pairCount; i++) {
    const level = levels[i]
    const code = compulsory[i]
    const deptOk =
      departments.length === 0 ||
      (level !== undefined && departments.includes(getLevelDepartment(level)))
    const gradeOk =
      grades.length === 0 || (level !== undefined && grades.includes(String(level.grade)))
    const typeOk = courseTypes.length === 0 || (code !== undefined && acceptedCodes.includes(code))
    if (deptOk && gradeOk && typeOk) return true
  }
  return false
}

// 回傳 { ok: true } 或 { ok: false, reason }
// reason 為 'time-undetermined' 時，代表課程通過其他條件、只因上課時間未定而被時間篩選排除
export const matchesFilters = (course: Course, filters: Filters): FilterVerdict => {
  if (filters.programs.length > 0) {
    const prefix = (course.courseID || '')[0]
    if (!filters.programs.some((program) => programMapping[program] === prefix)) {
      return { ok: false, reason: 'program' }
    }
  }

  if (!matchesDepartmentPair(course, filters)) return { ok: false, reason: 'department' }

  if (filters.dimensions.length > 0) {
    const levels = course.department_level || []
    if (!levels.some((level) => filters.dimensions.includes(level.original))) {
      return { ok: false, reason: 'dimension' }
    }
  }

  if (filters.credits.length > 0 && !matchesCredit(course, filters.credits)) {
    return { ok: false, reason: 'credit' }
  }

  if (filters.timeSlots.length > 0) {
    const timeOk = filters.timeSlots.some((slot) => matchesTimeSlot(course, slot))
    if (!timeOk)
      return { ok: false, reason: hasAnyValidTime(course) ? 'time' : 'time-undetermined' }
  }

  return { ok: true }
}
