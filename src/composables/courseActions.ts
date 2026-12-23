// 加入／移除課程時的共同流程：更新已選課程，並用提示訊息告知結果（可復原）

import { useCourseDataStore } from '@/stores/courseData'
import { useSelectionStore } from '@/stores/selection'
import { useUiStore } from '@/stores/ui'
import type { Course, ToastOptions } from '@/types'
import { courseName as nameOf } from '@/utils/courseFormat'
import { hasAnyValidTime, hasTimeConflict } from '@/utils/courseTime'
import { track } from '@/utils/analytics'

export function useCourseActions() {
  const courseData = useCourseDataStore()
  const selection = useSelectionStore()
  const ui = useUiStore()

  // 手機版找課時看不到課表，加入後提示並提供「看課表」；桌面版課表就在旁邊，只在需要留意時才提示
  const isCompact = () => window.matchMedia('(max-width: 1024px)').matches
  const viewTimetable = (): ToastOptions =>
    isCompact() ? { actionLabel: '看課表', action: () => (ui.mobileTab = 'timetable') } : {}

  function add(course: Course | null) {
    if (!course || selection.isSelected(course.courseID)) return
    const conflicts = selection.courses
      .filter((selected) => hasTimeConflict(course, selected))
      .map(nameOf)
    selection.add(course)
    track('course_add', {
      conflict: conflicts.length > 0,
      untimed: !hasAnyValidTime(course),
      course_count: selection.courses.length,
    })
    ui.previewCourse = null

    if (!hasAnyValidTime(course)) {
      ui.showToast(`已加入「${nameOf(course)}」，但上課時間未定，不會顯示在課表上`)
    } else if (conflicts.length > 0) {
      ui.showToast(
        `已加入「${nameOf(course)}」，與「${conflicts.join('、')}」衝堂`,
        viewTimetable(),
      )
    } else if (isCompact()) {
      ui.showToast(`已加入「${nameOf(course)}」`, viewTimetable())
    }
  }

  function remove(courseID: string) {
    const snapshot = [...selection.courses]
    const course = snapshot.find((item) => item.courseID === courseID)
    if (!course) return
    selection.remove(courseID)
    track('course_remove', { course_count: selection.courses.length })
    ui.showToast(`已移除「${nameOf(course)}」`, {
      actionLabel: '復原',
      action: () => {
        selection.replaceAll(snapshot)
        track('undo')
      },
    })
  }

  function toggle(courseID: string) {
    if (selection.isSelected(courseID)) remove(courseID)
    else add(courseData.getCourse(courseID))
  }

  function clearAll() {
    const snapshot = [...selection.courses]
    if (snapshot.length === 0) return
    selection.clear()
    track('course_clear_all', { course_count: snapshot.length })
    ui.showToast(`已清除 ${snapshot.length} 門課程`, {
      actionLabel: '復原',
      action: () => {
        selection.replaceAll(snapshot)
        track('undo')
      },
      duration: 8000,
    })
  }

  return { add, remove, toggle, clearAll }
}
