<template>
  <div class="card timetable-card">
    <ExportModal
      v-if="exportOpen"
      :grid-element="gridEl"
      :row-count="rows.length"
      :title="selection.active.name"
      :subtitle="exportSubtitle"
      @close="exportOpen = false"
    />
    <div class="tt-toolbar">
      <button
        class="btn btn-outline btn-sm timetable-switch"
        data-tour="timetables"
        title="切換、新增或重新命名已儲存的課表"
        @click="$emit('timetables')"
      >
        <AppIcon name="folder" :size="14" />
        <span class="timetable-name">{{ selection.active.name }}</span>
        <span v-if="selection.timetables.length > 1" class="timetable-count">{{
          selection.timetables.length
        }}</span>
        <AppIcon name="chevron" :size="13" />
      </button>
      <div class="tt-summary" data-tour="summary">
        <strong>{{ selection.totalCredits }}</strong> 學分
        <span class="dot">·</span>
        <strong class="minor">{{ selection.totalHours }}</strong> 小時
        <span class="dot">·</span>
        {{ selection.courses.length }} 門課
        <span v-if="conflictCount > 0" class="tag tag-danger">有衝堂</span>
      </div>

      <div class="tt-actions">
        <button
          class="toggle-chip"
          :class="{ on: showWeekend }"
          :disabled="layout.hasWeekend"
          :aria-pressed="showWeekend"
          :title="layout.hasWeekend ? '課表中有週末的課，固定顯示' : '顯示／隱藏週六、週日'"
          @click="weekendPinned = !weekendPinned"
        >
          週末
        </button>
        <button
          class="toggle-chip"
          :class="{ on: showEvening }"
          :disabled="layout.hasEvening"
          :aria-pressed="showEvening"
          :title="layout.hasEvening ? '課表中有晚上的課，固定顯示' : '顯示／隱藏晚上第 10～13 節'"
          @click="eveningPinned = !eveningPinned"
        >
          晚上
        </button>
        <span class="divider"></span>
        <button
          class="btn btn-outline btn-sm"
          data-tour="share"
          :disabled="selection.courses.length === 0"
          @click="$emit('share')"
        >
          <AppIcon name="link" :size="14" /> <span class="action-label">分享連結</span>
        </button>
        <button
          class="btn btn-outline btn-sm"
          data-tour="export"
          :disabled="selection.courses.length === 0"
          @click="exportOpen = true"
        >
          <AppIcon name="download" :size="14" />
          <span class="action-label">存成圖片</span>
        </button>
      </div>
    </div>

    <div class="tt-scroll">
      <div ref="gridEl" class="tt-grid" :style="gridStyle" data-tour="timetable">
        <div class="tt-corner" style="grid-row: 1; grid-column: 1"></div>
        <div
          v-for="(column, index) in columns"
          :key="column.day"
          class="tt-day"
          :class="{ today: column.day === today }"
          :style="{ gridRow: 1, gridColumn: index + 2 }"
        >
          {{ column.label }}
        </div>

        <template v-for="(period, row) in rows" :key="period.label">
          <div
            class="tt-time"
            :class="{ noon: period.noon }"
            :style="{ gridRow: row + 2, gridColumn: 1 }"
          >
            <span class="tt-period">{{ period.label }}</span>
            <span class="tt-clock">{{ period.start }}</span>
            <span class="tt-clock tt-clock-end">{{ period.end }}</span>
          </div>
          <div
            v-for="(column, index) in columns"
            :key="period.label + column.day"
            class="tt-cell"
            :class="{ noon: period.noon }"
            :style="{ gridRow: row + 2, gridColumn: index + 2 }"
          ></div>
        </template>

        <div
          v-for="block in visibleBlocks"
          :key="block.key"
          class="tt-block"
          :class="[`kind-${block.kind}`, { preview: block.preview, conflict: block.conflict }]"
          :style="blockStyle(block)"
          :title="
            block.preview
              ? ''
              : `${block.courseID} ${block.name}${block.place ? '｜' + block.place : ''}`
          "
          @click="!block.preview && $emit('open', block.courseID)"
        >
          <div class="tt-block-name">{{ block.name }}</div>
          <div v-if="block.place || block.week" class="tt-block-place">
            {{ [block.week, block.place].filter(Boolean).join(' ') }}
          </div>
          <button
            v-if="!block.preview"
            class="tt-block-remove"
            data-html2canvas-ignore
            :aria-label="`移除 ${block.name}`"
            title="從課表移除"
            @click.stop="actions.remove(block.courseID)"
          >
            ×
          </button>
        </div>

        <div v-if="selection.courses.length === 0 && !ui.previewCourse" class="tt-empty">
          <div class="tt-empty-icon"><AppIcon name="calendar" :size="30" /></div>
          <p class="tt-empty-title">課表還是空的</p>
          <p>搜尋課程後按「加入」，課就會排進來；時間重疊會以紅框提醒。</p>
        </div>
      </div>
    </div>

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

<script setup>
import AppIcon from '@/components/AppIcon.vue'
import { computed, ref } from 'vue'
import ExportModal from './ExportModal.vue'
import { useCourseActions } from '@/composables/courseActions'
import { useSelectionStore } from '@/stores/selection'
import { useUiStore } from '@/stores/ui'
import { hasAnyValidTime, periods } from '@/utils/courseTime'
import { courseKinds } from '@/utils/courseFormat'
import { buildTimetableBlocks, weekdayColumns, weekendColumns } from '@/utils/timetable'

defineEmits(['open', 'share', 'timetables'])

const selection = useSelectionStore()
const ui = useUiStore()
const actions = useCourseActions()

const gridEl = ref(null)
const exportOpen = ref(false) // 「存成圖片」視窗

// 週末與晚上節次預設收起來讓課表更寬鬆；課表（或預覽）用到時自動顯示，也可以手動固定顯示
const weekendPinned = ref(false)
const eveningPinned = ref(false)

const layout = computed(() => buildTimetableBlocks(selection.courses, ui.previewCourse))

const showWeekend = computed(() => weekendPinned.value || layout.value.hasWeekend)
const showEvening = computed(() => eveningPinned.value || layout.value.hasEvening)

const columns = computed(() =>
  showWeekend.value ? [...weekdayColumns, ...weekendColumns] : weekdayColumns,
)
const rows = computed(() =>
  showEvening.value ? periods : periods.filter((period) => !period.evening),
)

const columnOfDay = computed(
  () => new Map(columns.value.map((column, index) => [column.day, index])),
)
const visibleBlocks = computed(() =>
  layout.value.blocks.filter((block) => columnOfDay.value.has(block.day)),
)
const conflictCount = computed(
  () => layout.value.blocks.filter((b) => b.conflict && !b.preview).length,
)

const untimedCourses = computed(() =>
  selection.courses
    .filter((course) => !hasAnyValidTime(course))
    .map((course) => course.title?.ch || course.courseID),
)

// 今天星期幾（1=週一 … 7=週日），用來標示今天的欄位
const today = new Date().getDay() || 7

const gridStyle = computed(() => ({
  gridTemplateColumns: `var(--tt-time-w) repeat(${columns.value.length}, minmax(0, 1fr))`,
  gridTemplateRows: `auto repeat(${rows.value.length}, minmax(var(--tt-row-h), auto))`,
}))

const blockStyle = (block) => ({
  gridColumn: columnOfDay.value.get(block.day) + 2,
  gridRow: `${block.rowStart + 2} / ${block.rowEnd + 3}`,
  width: `calc(${100 / block.lanes}% - 4px)`,
  marginLeft: `calc(${(100 / block.lanes) * block.lane}% + 2px)`,
})

const exportSubtitle = computed(
  () =>
    `${selection.totalCredits} 學分 · ${selection.totalHours} 小時 · ${selection.courses.length} 門課`,
)
</script>

<style scoped>
.timetable-card {
  --tt-time-w: 68px;
  --tt-row-h: 46px;
  --tt-line: var(--border);
}

.tt-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  padding: 0.6rem 0.85rem;
  border-bottom: 1px solid var(--border);
}

.timetable-switch {
  flex-shrink: 0;
  max-width: 12rem;
}

.timetable-name {
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 600;
}

.timetable-count {
  min-width: 1.15rem;
  padding: 0 0.3rem;
  border-radius: 999px;
  background: var(--brand-tint-strong);
  color: var(--brand-text);
  font-size: 0.7rem;
  line-height: 1.15rem;
}

.tt-summary {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.88rem;
  color: var(--text-2);
  white-space: nowrap;
}

.tt-summary strong {
  font-size: 1.25rem;
  color: var(--brand-text);
  font-variant-numeric: tabular-nums;
}

.tt-summary strong.minor {
  font-size: 1rem;
  color: var(--text);
}

.dot {
  color: var(--text-3);
}

.tt-actions {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.divider {
  width: 1px;
  height: 1.3rem;
  background: var(--border);
  margin: 0 0.15rem;
}

.toggle-chip {
  padding: 0.3rem 0.65rem;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  color: var(--text-2);
  font-size: 0.78rem;
  cursor: pointer;
}

.toggle-chip.on {
  background: var(--brand-tint);
  border-color: var(--brand-tint-strong);
  color: var(--brand-text);
  font-weight: 600;
}

.toggle-chip:disabled {
  cursor: default;
}

.tt-scroll {
  overflow-x: auto;
}

.tt-grid {
  position: relative;
  display: grid;
  background: var(--surface);
}

.tt-corner,
.tt-day {
  position: sticky;
  top: 0;
  padding: 0.5rem 0;
  text-align: center;
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--text-2);
  background: var(--surface-2);
  border-bottom: 1px solid var(--tt-line);
}

.tt-day.today {
  color: var(--brand-text);
  box-shadow: inset 0 -2px 0 var(--brand-1);
}

.tt-time {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  background: var(--surface-2);
  border-bottom: 1px solid var(--tt-line);
  border-right: 1px solid var(--tt-line);
  line-height: 1.15;
}

.tt-period {
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--text);
}

.tt-clock {
  font-size: 0.65rem;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.tt-clock-end {
  display: none;
}

.tt-cell {
  border-bottom: 1px solid var(--tt-line);
  border-right: 1px solid var(--tt-line);
}

.tt-cell.noon,
.tt-time.noon {
  background: var(--surface-2);
}

.tt-time.noon .tt-period {
  font-size: 0.78rem;
  color: var(--text-3);
}

.tt-block {
  position: relative;
  z-index: 1;
  margin-top: 2px;
  margin-bottom: 3px;
  padding: 0.3rem 0.4rem;
  border-radius: 7px;
  border-left: 4px solid var(--kind-accent);
  background: var(--kind-bg);
  color: var(--kind-text);
  font-size: 0.78rem;
  line-height: 1.25;
  overflow: hidden;
  cursor: pointer;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.14);
  transition: filter 0.12s ease;
}

/* 色塊顏色依課程類別區分（顏色變數定義在 App.vue，深淺色模式各一組） */
.kind-required {
  --kind-bg: var(--kind-required-bg);
  --kind-accent: var(--kind-required-accent);
}

.kind-elective {
  --kind-bg: var(--kind-elective-bg);
  --kind-accent: var(--kind-elective-accent);
}

.kind-general {
  --kind-bg: var(--kind-general-bg);
  --kind-accent: var(--kind-general-accent);
}

.kind-mixed {
  --kind-bg: var(--kind-mixed-bg);
  --kind-accent: var(--kind-mixed-accent);
}

.tt-block:hover {
  filter: brightness(1.05);
}

.tt-block-name {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.tt-block-place {
  margin-top: 0.1rem;
  font-size: 0.7rem;
  opacity: 0.85;
  overflow-wrap: anywhere;
}

.tt-block.conflict {
  outline: 2px solid var(--danger);
  outline-offset: -2px;
}

.tt-block.preview {
  background: var(--surface-3);
  color: var(--text);
  border: 2px dashed var(--brand-1);
  box-shadow: none;
  pointer-events: none;
  z-index: 2;
}

.tt-block.preview.conflict {
  background: var(--danger-bg);
  color: var(--danger-text);
  border-color: var(--danger);
  outline: none;
}

.tt-block-remove {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 1.25rem;
  height: 1.25rem;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 0.85rem;
  line-height: 1;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.12s ease;
}

.tt-block:hover .tt-block-remove,
.tt-block-remove:focus-visible {
  opacity: 1;
}

.tt-block-remove:hover {
  background: var(--danger);
}

/* 觸控裝置沒有滑鼠停留：點色塊開啟課程資訊，在那裡移除 */
@media (hover: none) {
  .tt-block-remove {
    display: none;
  }
}

.tt-empty {
  position: absolute;
  inset: 2.2rem 0 0 var(--tt-time-w);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 1rem;
  text-align: center;
  color: var(--text-2);
  font-size: 0.85rem;
  line-height: 1.6;
  pointer-events: none;
}

.tt-empty-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 4rem;
  height: 4rem;
  border-radius: 50%;
  background: var(--brand-tint);
  color: var(--brand-text);
}

.tt-empty-title {
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--text);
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

@media (min-width: 1025px) {
  .tt-clock-end {
    display: none;
  }
}

@media (max-width: 600px) {
  .timetable-card {
    --tt-time-w: 38px;
    --tt-row-h: 50px;
  }

  .tt-clock {
    font-size: 0.58rem;
  }

  .tt-block {
    padding: 0.2rem 0.25rem;
    font-size: 0.7rem;
    border-radius: 5px;
  }

  .tt-block-place {
    font-size: 0.62rem;
  }

  .divider {
    display: none;
  }

  /* 手機寬度不夠時按鈕換到第二列，保留文字標籤，不用只有圖示的按鈕 */
  .tt-toolbar {
    flex-wrap: wrap;
  }

  .tt-actions {
    flex: 1 1 100%;
    justify-content: flex-end;
  }
}
</style>
