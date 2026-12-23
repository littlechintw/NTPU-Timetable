<template>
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
      <span v-if="hasConflict" class="tag tag-danger">有衝堂</span>
    </div>

    <div class="tt-actions">
      <button
        class="toggle-chip"
        :class="{ on: weekendPinned || hasWeekend }"
        :disabled="hasWeekend"
        :aria-pressed="weekendPinned || hasWeekend"
        :title="hasWeekend ? '課表中有週末的課，固定顯示' : '顯示／隱藏週六、週日'"
        @click="weekendPinned = !weekendPinned"
      >
        週末
      </button>
      <button
        class="toggle-chip"
        :class="{ on: eveningPinned || hasEvening }"
        :disabled="hasEvening"
        :aria-pressed="eveningPinned || hasEvening"
        :title="hasEvening ? '課表中有晚上的課，固定顯示' : '顯示／隱藏晚上第 10～13 節'"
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
        @click="$emit('export')"
      >
        <AppIcon name="download" :size="14" />
        <span class="action-label">存成圖片</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
// 課表上方的工具列：切換課表、學分摘要、顯示週末／晚上、分享與存圖
import AppIcon from '@/components/AppIcon.vue'
import { useSelectionStore } from '@/stores/selection'

defineProps<{
  hasWeekend: boolean // 課表中有週末的課（固定顯示，不能收起來）
  hasEvening: boolean
  hasConflict: boolean
}>()
defineEmits<{ timetables: []; share: []; export: [] }>()

// 使用者手動要求顯示週末／晚上
const weekendPinned = defineModel<boolean>('weekendPinned', { required: true })
const eveningPinned = defineModel<boolean>('eveningPinned', { required: true })

const selection = useSelectionStore()
</script>

<style scoped>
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

@media (max-width: 600px) {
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
