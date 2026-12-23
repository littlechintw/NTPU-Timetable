// 搜尋與篩選狀態；結果的衝堂標記由已選課程推導，已選課程改變時自動更新

import { defineStore } from 'pinia'
import { bucket, track } from '@/utils/analytics'
import { computed, ref, shallowRef, watch } from 'vue'
import {
  compareCourses,
  createEmptyFilters,
  matchesFilters,
  matchesKeywords,
  parseKeywords,
  programOptions,
} from '@/utils/courseFilter'
import type { Course, CourseListEntry, FilterKey, Filters } from '@/types'
import { hasTimeConflict } from '@/utils/courseTime'
import { courseName, toListItem } from '@/utils/courseFormat'
import { useCourseDataStore } from './courseData'
import { useSelectionStore } from './selection'
import { STORAGE_KEYS, storageGetJSON, storageSet } from '@/utils/storage'

const PAGE_SIZE = 50

// 學制（大學部／進修／碩博…）通常每次都一樣，記在瀏覽器裡，下次不用重選
const readSavedPrograms = (): string[] => {
  const saved = storageGetJSON<unknown>(STORAGE_KEYS.programFilter, [])
  return Array.isArray(saved) ? saved.filter((program) => programOptions.includes(program)) : []
}

export const useSearchStore = defineStore('search', () => {
  const courseData = useCourseDataStore()
  const selection = useSelectionStore()

  const keyword = ref('')
  const filters = ref<Filters>({ ...createEmptyFilters(), programs: readSavedPrograms() })
  const hideConflicts = ref(false) // 只列出不會和已選課程衝堂的課
  const results = shallowRef<Course[]>([]) // 符合條件的原始課程資料，已依符合程度排序
  const hasSearched = ref(false)
  const undeterminedCount = ref(0) // 通過其他條件、但因上課時間未定而被時間篩選排除的課程數
  const visibleCount = ref(PAGE_SIZE)

  const hasActiveFilters = computed(
    () => hideConflicts.value || Object.values(filters.value).some((list) => list.length > 0),
  )
  const activeFilterCount = computed(
    () =>
      Object.values(filters.value).reduce((n, list) => n + list.length, 0) +
      (hideConflicts.value ? 1 : 0),
  )
  const notFound = computed(() => hasSearched.value && results.value.length === 0)
  const hiddenCount = computed(() => Math.max(0, results.value.length - visibleCount.value))

  // 一次只渲染 PAGE_SIZE 筆；conflictWith 列出與它衝堂的已選課程名稱（不與自己比對）
  const visibleResults = computed<CourseListEntry[]>(() =>
    results.value.slice(0, visibleCount.value).map((course) => {
      const conflictWith = selection.courses
        .filter(
          (selected) => selected.courseID !== course.courseID && hasTimeConflict(course, selected),
        )
        .map(courseName)
      return { ...toListItem(course), conflictWith }
    }),
  )

  const message = computed(() => {
    if (!hasSearched.value) return ''
    if (results.value.length === 0) {
      let text = '沒有找到符合條件的課程'
      if (undeterminedCount.value > 0) {
        text += `（另有 ${undeterminedCount.value} 門符合其他條件但上課時間未定的課程，取消時間篩選即可顯示）`
      }
      return text
    }
    const filterText =
      activeFilterCount.value > 0 ? ` (已套用 ${activeFilterCount.value} 個篩選條件)` : ''
    let text = `找到 ${results.value.length} 門課程${filterText}`
    if (undeterminedCount.value > 0)
      text += `，另有 ${undeterminedCount.value} 門上課時間未定的課程未列出`
    return text
  })

  function reset() {
    results.value = []
    hasSearched.value = false
    undeterminedCount.value = 0
  }

  let trackTimer: ReturnType<typeof setTimeout> | undefined
  function run() {
    visibleCount.value = PAGE_SIZE
    const keywords = parseKeywords(keyword.value)
    if ((keywords.length === 0 && !hasActiveFilters.value) || !courseData.isLoaded) {
      reset()
      return
    }

    const matched: Course[] = []
    let undetermined = 0
    for (const course of courseData.courses) {
      if (!matchesKeywords(course, keywords)) continue
      const verdict = matchesFilters(course, filters.value)
      if (!verdict.ok) {
        if (verdict.reason === 'time-undetermined') undetermined += 1
        continue
      }
      if (hideConflicts.value && !selection.isSelected(course.courseID)) {
        if (selection.courses.some((selected) => hasTimeConflict(course, selected))) continue
      }
      matched.push(course)
    }
    matched.sort(compareCourses(keywords))

    results.value = matched
    undeterminedCount.value = undetermined
    hasSearched.value = true

    // 使用統計：停止操作一下子之後記一次這次搜尋的結果數（不記關鍵字）
    clearTimeout(trackTimer)
    trackTimer = setTimeout(() => {
      track('course_search', {
        result_count: bucket(matched.length),
        has_keyword: keywords.length > 0,
        has_filter: hasActiveFilters.value,
        hide_conflicts: hideConflicts.value,
      })
    }, 2000)
  }

  watch(
    () => filters.value.programs,
    (programs) => storageSet(STORAGE_KEYS.programFilter, JSON.stringify(programs)),
    { deep: true },
  )

  // 邊打字邊搜尋：停止輸入一小段時間後自動執行；課程資料載入完成時也補跑一次
  let debounceTimer: ReturnType<typeof setTimeout> | undefined
  watch(keyword, () => {
    clearTimeout(debounceTimer)
    debounceTimer = setTimeout(run, 180)
  })
  watch(
    () => courseData.isLoaded,
    (loaded) => {
      if (loaded) run()
    },
  )

  // 「只看不衝堂」開著時，已選課程一變動，符合的課也會跟著變
  watch(
    () => selection.courses.length,
    () => {
      if (hideConflicts.value) run()
    },
  )

  function toggleHideConflicts() {
    hideConflicts.value = !hideConflicts.value
    run()
  }

  function showMore() {
    visibleCount.value += PAGE_SIZE
  }

  function toggleFilter(category: FilterKey, value: string) {
    const list = filters.value[category]
    const index = list.indexOf(value)
    if (index > -1) list.splice(index, 1)
    else list.push(value)
    run()
  }

  function removeFilter(category: FilterKey, value: string) {
    const list = filters.value[category]
    const index = list.indexOf(value)
    if (index === -1) return
    list.splice(index, 1)
    run()
  }

  function clearFilters() {
    filters.value = createEmptyFilters()
    hideConflicts.value = false
    if (keyword.value.trim()) run()
    else reset()
  }

  // 只接受完全符合系所清單的名稱，避免打錯字或打到一半就套用篩選；回傳是否成功
  function addDepartment(name: string): boolean {
    const value = name.trim()
    if (!value || !courseData.departments.includes(value)) return false
    if (!filters.value.departments.includes(value)) {
      filters.value.departments.push(value)
      run()
    }
    return true
  }

  return {
    keyword,
    filters,
    hideConflicts,
    results,
    hasSearched,
    notFound,
    hiddenCount,
    visibleResults,
    message,
    hasActiveFilters,
    activeFilterCount,
    run,
    showMore,
    toggleHideConflicts,
    toggleFilter,
    removeFilter,
    clearFilters,
    addDepartment,
  }
})
