<template>
  <div class="card timetable-card">
    <ExportModal
      v-if="exportOpen"
      :blocks="view.blocks.value"
      :columns="view.columns.value"
      :rows="view.rows.value"
      :title="selection.active.name"
      :subtitle="summary"
      @close="exportOpen = false"
    />

    <TimetableToolbar
      v-model:weekend-pinned="view.weekendPinned.value"
      v-model:evening-pinned="view.eveningPinned.value"
      :has-weekend="view.layout.value.hasWeekend"
      :has-evening="view.layout.value.hasEvening"
      :has-conflict="view.hasConflict.value"
      @timetables="$emit('timetables')"
      @share="$emit('share')"
      @export="exportOpen = true"
    />

    <TimetableGrid
      :blocks="view.blocks.value"
      :columns="view.columns.value"
      :rows="view.rows.value"
      :empty="selection.courses.length === 0 && !ui.previewCourse"
      @open="(courseID) => $emit('open', courseID)"
      @remove="actions.remove"
    />

    <div class="tt-note tt-legend">
      <span v-for="kind in courseKinds" :key="kind.key" class="legend-item">
        <span class="legend-swatch" :class="`kind-${kind.key}`"></span>{{ kind.label }}
      </span>
      <span class="legend-item"><span class="legend-swatch legend-conflict"></span>衝堂</span>
    </div>
    <p v-if="untimedCourses.length > 0" class="tt-note">
      <AppIcon name="clock" :size="13" /> 時間未定、未顯示在課表上：{{ untimedCourses.join('、') }}
    </p>
    <p class="tt-note tt-reminder">
      <AppIcon name="alert" :size="13" />
      非官方工具，這裡只是試排，排好後請記得到學校選課系統正式選課。
    </p>
  </div>
</template>

<script setup lang="ts">
// 課表區塊：工具列、課表格子、圖例與提醒，以及「存成圖片」視窗
import { computed, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import ExportModal from './ExportModal.vue'
import TimetableGrid from './TimetableGrid.vue'
import TimetableToolbar from './TimetableToolbar.vue'
import { useCourseActions } from '@/composables/courseActions'
import { useTimetableView } from '@/composables/timetableView'
import { useSelectionStore } from '@/stores/selection'
import { useUiStore } from '@/stores/ui'
import { courseKinds, courseName } from '@/utils/courseFormat'
import { hasAnyValidTime } from '@/utils/courseTime'

defineEmits<{ open: [courseID: string]; share: []; timetables: [] }>()

const selection = useSelectionStore()
const ui = useUiStore()
const actions = useCourseActions()
const view = useTimetableView()

const exportOpen = ref(false) // 「存成圖片」視窗

const summary = computed(
  () =>
    `${selection.totalCredits} 學分 · ${selection.totalHours} 小時 · ${selection.courses.length} 門課`,
)

const untimedCourses = computed(() =>
  selection.courses.filter((course) => !hasAnyValidTime(course)).map(courseName),
)
</script>

<style scoped>
.timetable-card {
  --tt-time-w: 68px;
  --tt-row-h: 46px;
  --tt-line: var(--border);
}

.tt-note {
  padding: 0.5rem 0.85rem;
  font-size: 0.78rem;
  color: var(--text-2);
  border-top: 1px solid var(--border);
}

.tt-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem 1rem;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.legend-swatch {
  width: 0.95rem;
  height: 0.95rem;
  border-radius: 4px;
  background: var(--kind-bg);
  border-left: 3px solid var(--kind-accent);
}

.legend-conflict {
  background: transparent;
  border: 2px solid var(--danger);
}

.tt-reminder {
  color: var(--warning-text);
  background: var(--warning-bg);
}

@media (max-width: 600px) {
  .timetable-card {
    --tt-time-w: 38px;
    --tt-row-h: 50px;
  }
}
</style>
