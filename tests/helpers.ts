// 測試用的假課程。只填測試會用到的欄位，其餘用預設值。

import type { Course, CourseDetail } from '@/types'

export const detail = (
  day: number,
  sessions: number[],
  place = 'A101',
  week = 'A',
): CourseDetail => ({
  courseTime: day,
  time_category: week,
  sessions,
  place,
  original: `週${day} ${sessions.join(',')} ${place}`,
})

export const untimed = (): CourseDetail => ({
  courseTime: 'N/A',
  time_category: 'N/A',
  sessions: 'N/A',
  place: 'N/A',
  original: '時間未定',
})

export const course = (courseID: string, overrides: Partial<Course> = {}): Course => ({
  year: '115',
  semester: '2',
  courseID,
  department: '資工系',
  department_level: [{ grade: '1', class: '', category: '資工系', original: '資工系1' }],
  compulsory: ['必'],
  title: { ch: `課程${courseID}` },
  teacher: ['王老師'],
  credit: '3',
  hours: '3',
  course_detail: [detail(1, [3, 4])],
  ...overrides,
})
