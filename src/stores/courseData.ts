// 課程資料（由爬蟲產生的 all_course_list.json）

import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type { Course, Term } from '@/types'
import { listDepartments, listDimensions } from '@/utils/courseFilter'

export const useCourseDataStore = defineStore('courseData', () => {
  // 課程資料不會被修改，用 shallowRef 避免對兩千多筆資料做深層響應式追蹤
  const courses = shallowRef<Course[]>([])
  const updatedAt = ref('')
  const status = ref<'loading' | 'ready' | 'error'>('loading')

  const isLoaded = computed(() => courses.value.length > 0)
  const indexByID = computed(
    () => new Map(courses.value.map((course) => [course.courseID, course])),
  )
  const departments = computed(() => listDepartments(courses.value))
  const dimensions = computed(() => listDimensions(courses.value))

  // 目前課程資料是哪個學期（資料還沒載入時為 null）
  const term = computed<Term | null>(() => {
    const first = courses.value[0]
    return first ? { year: String(first.year), semester: String(first.semester) } : null
  })

  const getCourse = (courseID: string): Course | null => indexByID.value.get(courseID) || null

  async function load() {
    status.value = 'loading'
    try {
      const response = await fetch('/clawer/all_course_list.json')
      if (!response.ok) {
        console.error('無法載入課程資料:', response.status)
        status.value = 'error'
        return
      }
      const data = (await response.json()) as { data?: Course[]; start_time?: string }
      // 爬蟲偶爾會抓到完全相同的課兩次，依課號去重
      const seen = new Set<string>()
      courses.value = (data.data || []).filter((course) => {
        if (seen.has(course.courseID)) return false
        seen.add(course.courseID)
        return true
      })
      updatedAt.value = data.start_time || ''
      status.value = 'ready'
    } catch (error) {
      console.error('載入課程資料時發生錯誤:', error)
      status.value = 'error'
    }
  }

  return { courses, updatedAt, status, isLoaded, term, departments, dimensions, getCourse, load }
})
