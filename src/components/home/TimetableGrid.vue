<template>
  <div class="tt-scroll">
    <div class="tt-grid" :style="gridStyle" data-tour="timetable">
      <div class="tt-corner" style="grid-row: 1; grid-column: 1"></div>
      <div
        v-for="(column, index) in columns"
        :key="column.day"
        class="tt-day"
        :class="{ today: !readonly && column.day === today }"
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
        v-for="block in blocks"
        :key="block.key"
        class="tt-block"
        :class="[
          `kind-${block.kind}`,
          { preview: block.preview, conflict: block.conflict, static: readonly },
        ]"
        :style="blockStyle(block)"
        :title="
          block.preview
            ? ''
            : `${block.courseID} ${block.name}${block.place ? '｜' + block.place : ''}${block.place2 ? '（第二教室 ' + block.place2 + '）' : ''}`
        "
        @click="!block.preview && !readonly && $emit('open', block.courseID)"
      >
        <div class="tt-block-name">{{ block.name }}</div>
        <div v-if="block.place || block.week" class="tt-block-place">
          {{ [block.week, block.place].filter(Boolean).join(' ') }}
        </div>
        <button
          v-if="!block.preview && !readonly"
          class="tt-block-remove"
          :aria-label="`移除 ${block.name}`"
          title="從課表移除"
          @click.stop="$emit('remove', block.courseID)"
        >
          ×
        </button>
      </div>

      <div v-if="empty" class="tt-empty">
        <div class="tt-empty-icon"><AppIcon name="calendar" :size="30" /></div>
        <p class="tt-empty-title">課表還是空的</p>
        <p>搜尋課程後按「加入」，課就會排進來；時間重疊會以紅框提醒。</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// 課表格子：只負責把色塊畫在對的位置，資料由外面算好傳進來
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import type { DayColumn, Period, TimetableBlock } from '@/types'

const props = defineProps<{
  blocks: TimetableBlock[] // 要顯示的色塊（只含目前有顯示的星期）
  columns: DayColumn[]
  rows: Period[]
  empty: boolean // 顯示「課表還是空的」
  readonly?: boolean // 只能看：不能點開或移除，也不標示今天
}>()
defineEmits<{ open: [courseID: string]; remove: [courseID: string] }>()

// 今天星期幾（1=週一 … 7=週日），用來標示今天的欄位
const today = new Date().getDay() || 7

const columnOfDay = computed(
  () => new Map(props.columns.map((column, index) => [column.day, index])),
)

const gridStyle = computed(() => ({
  gridTemplateColumns: `var(--tt-time-w) repeat(${props.columns.length}, minmax(0, 1fr))`,
  gridTemplateRows: `auto repeat(${props.rows.length}, minmax(var(--tt-row-h), auto))`,
}))

// 第一列是星期、第一欄是時間，所以格線座標都要 +2（CSS grid 從 1 起算）
const blockStyle = (block: TimetableBlock) => ({
  gridColumn: (columnOfDay.value.get(block.day) ?? 0) + 2,
  gridRow: `${block.rowStart + 2} / ${block.rowEnd + 3}`,
  width: `calc(${100 / block.lanes}% - 4px)`,
  marginLeft: `calc(${(100 / block.lanes) * block.lane}% + 2px)`,
})
</script>

<style scoped>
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

.tt-block:hover {
  filter: brightness(1.05);
}

.tt-block.static {
  cursor: default;
}

.tt-block.static:hover {
  filter: none;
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

@media (max-width: 600px) {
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
}
</style>
