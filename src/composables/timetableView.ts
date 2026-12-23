// 課表目前要顯示什麼：由已選課程（加上滑鼠預覽中的課）算出色塊，並決定顯示哪些星期與節次

import { computed, ref } from 'vue'
import { useSelectionStore } from '@/stores/selection'
import { useUiStore } from '@/stores/ui'
import type { DayColumn, Period } from '@/types'
import { periods } from '@/utils/courseTime'
import { buildTimetableBlocks, weekdayColumns, weekendColumns } from '@/utils/timetable'

export function useTimetableView() {
  const selection = useSelectionStore()
  const ui = useUiStore()

  // 週末與晚上節次預設收起來讓課表更寬鬆；課表（或預覽）用到時自動顯示，也可以手動固定顯示
  const weekendPinned = ref(false)
  const eveningPinned = ref(false)

  const layout = computed(() => buildTimetableBlocks(selection.courses, ui.previewCourse))

  const columns = computed<DayColumn[]>(() =>
    weekendPinned.value || layout.value.hasWeekend
      ? [...weekdayColumns, ...weekendColumns]
      : weekdayColumns,
  )
  const rows = computed<Period[]>(() =>
    eveningPinned.value || layout.value.hasEvening
      ? periods
      : periods.filter((period) => !period.evening),
  )

  // 只留下落在目前有顯示的星期裡的色塊
  const blocks = computed(() => {
    const days = new Set(columns.value.map((column) => column.day))
    return layout.value.blocks.filter((block) => days.has(block.day))
  })

  const hasConflict = computed(() =>
    layout.value.blocks.some((block) => block.conflict && !block.preview),
  )

  return { weekendPinned, eveningPinned, layout, columns, rows, blocks, hasConflict }
}
