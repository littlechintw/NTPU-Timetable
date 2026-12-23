// 課程資料的顯示格式與比對用的純函式

import { getTimeSegments, isValidCourseDetail } from './courseTime.js'

export const semesterLabel = (semester) => {
  const value = String(semester)
  if (value === '1') return '上學期'
  if (value === '2') return '下學期'
  return `第${semester}學期`
}

const DAY_NAMES = ['', '週一', '週二', '週三', '週四', '週五', '週六', '週日']

export const hasPlace = (detail) => Boolean(detail?.place) && detail.place !== 'N/A'
export const formatTeachers = (course) =>
  Array.isArray(course.teacher) ? course.teacher.join('、') : course.teacher || ''

// 一門課的上課時間顯示文字，例如 [{ text: '週一 5–7 節', place: '公1F16' }]；
// 單雙週的課會加註（單週）／（雙週），完全沒有可用時間時回傳一筆「時間未定」
export const formatCourseTimes = (course) => {
  const segments = getTimeSegments(course)
  if (segments.length === 0) return [{ text: '時間未定', place: '' }]
  return segments.map((segment) => {
    const first = segment.sessions[0]
    const last = segment.sessions[segment.sessions.length - 1]
    const range = first === last ? `${first}` : `${first}–${last}`
    const week =
      segment.time_category === 'O' ? '（單週）' : segment.time_category === 'E' ? '（雙週）' : ''
    return {
      text: `${DAY_NAMES[segment.courseTime] || ''} ${range} 節${week}`,
      place: hasPlace(segment) ? segment.place : '',
    }
  })
}

// 課程類別（決定課表色塊的顏色）：通識、必修、選修；同一門課對不同系所有必有選時歸為 mixed
const REQUIRED_CODES = ['必', '教必', '基']
const ELECTIVE_CODES = ['選', '教選', '輔']
export const courseKinds = [
  { key: 'required', label: '必修' },
  { key: 'elective', label: '選修' },
  { key: 'general', label: '通識' },
  { key: 'mixed', label: '必／選依系所而定' },
]
export const courseKind = (course) => {
  const codes = [...new Set((course.compulsory || []).filter(Boolean))]
  if (codes.includes('通')) return 'general'
  if (codes.length > 0 && codes.every((code) => REQUIRED_CODES.includes(code))) return 'required'
  if (codes.length > 0 && codes.every((code) => ELECTIVE_CODES.includes(code))) return 'elective'
  return 'mixed'
}

// 列表上的小標籤：必選修別、限修人數、可加簽、英語授課、全學年
const courseTags = (course) => {
  const tags = []
  const codes = [...new Set((course.compulsory || []).filter(Boolean))].slice(0, 3)
  if (codes.length > 0) tags.push({ text: codes.join(' / '), kind: 'type' })
  if (course.max_people && course.max_people !== '0')
    tags.push({ text: `限 ${course.max_people} 人`, kind: 'plain' })
  if (course.sign === '是') tags.push({ text: '可加簽', kind: 'plain' })
  if ((course.language || '').startsWith('英語')) tags.push({ text: '英語授課', kind: 'plain' })
  if (course.category === '全') tags.push({ text: '全學年', kind: 'plain' })
  return tags
}

// 搜尋結果／已選課程列表共用的一列資料
export const toListItem = (course) => ({
  courseID: course.courseID,
  name: course.title?.ch ?? '',
  teacher: formatTeachers(course),
  credit: course.credit,
  hours: course.hours,
  department: course.department,
  times: formatCourseTimes(course),
  tags: courseTags(course),
})

// 某個開放修課系所（department_level.original）對應的必選修代碼
export const getCompulsoryForLevel = (course, original) => {
  const index = (course.department_level || []).findIndex((level) => level.original === original)
  if (index === -1) return 'Error!'
  const compulsory = course.compulsory || []
  if (compulsory.length === 0) return ''
  return compulsory[Math.min(index, compulsory.length - 1)]
}

// 課程內容的簽章：用來判斷課程從上次選課到現在，學年期／時間／學分／時數／教師／名稱是否有變動。
// 一定要比對學年期：課號在不同學期可能被重新編給完全不同的課程，光比對其他欄位可能剛好都相同而漏判。
export const courseSignature = (course) =>
  JSON.stringify({
    year: course.year,
    semester: course.semester,
    title: course.title?.ch,
    teacher: course.teacher,
    credit: course.credit,
    hours: course.hours,
    detail: (course.course_detail || []).map((d) => d.original),
  })

// 把課程摘要成一行文字，用於異動通知的「異動前 / 異動後」對照
export const summarizeCourseForNotice = (course) => {
  if (!course) return '（查無資料）'
  const teacher = Array.isArray(course.teacher) ? course.teacher.join('、') : course.teacher
  const times = (course.course_detail || [])
    .filter(isValidCourseDetail)
    .map((d) => d.original?.replace(/\t/g, ' '))
    .join('；')
  const term = course.year ? `${course.year} 學年 ${semesterLabel(course.semester)} | ` : ''
  return `${term}${teacher || '教師未定'} | ${course.credit ?? '?'} 學分 / ${course.hours ?? '?'} 時數 | ${times || '時間未定'}`
}
