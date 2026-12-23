<template>
  <BaseModal :title="archive.name" max-width="760px" @close="$emit('close')">
    <p class="archive-meta">
      <span class="tag tag-type">{{ termLabel(archive) }}</span>
      {{ credits }} 學分 · {{ archive.courses.length }} 門課
      <span class="readonly-note">過去學期的課表，只能查看</span>
    </p>

    <div class="archive-grid">
      <TimetableGrid
        :blocks="view.blocks"
        :columns="view.columns"
        :rows="view.rows"
        :empty="false"
        readonly
      />
    </div>

    <ul class="archive-courses">
      <li v-for="item in items" :key="item.courseID">
        <strong>{{ item.name }}</strong>
        <span class="course-id">{{ item.courseID }}</span>
        <span class="course-info">
          {{ item.teacher || '教師未定' }} · {{ item.credit }} 學分 ·
          {{ item.times.map((time) => time.text).join('、') }}
        </span>
      </li>
    </ul>

    <template #footer>
      <button class="btn btn-outline" @click="download">
        <AppIcon name="download" :size="14" /> 存成圖片
      </button>
      <button class="btn btn-primary" @click="$emit('close')">關閉</button>
    </template>
  </BaseModal>
</template>

<script setup lang="ts">
// 查看過去學期的課表（唯讀）
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import BaseModal from './BaseModal.vue'
import TimetableGrid from './TimetableGrid.vue'
import { useUiStore } from '@/stores/ui'
import type { ArchivedTimetable } from '@/types'
import { track } from '@/utils/analytics'
import { termLabel, toListItem } from '@/utils/courseFormat'
import { periods } from '@/utils/courseTime'
import { exportPresets, renderTimetableImage } from '@/utils/exportImage'
import { buildTimetableBlocks, weekdayColumns, weekendColumns } from '@/utils/timetable'

const props = defineProps<{ archive: ArchivedTimetable }>()
defineEmits<{ close: [] }>()

const ui = useUiStore()

const items = computed(() => props.archive.courses.map(toListItem))
const credits = computed(() =>
  props.archive.courses.reduce((sum, course) => sum + (parseInt(course.credit ?? '') || 0), 0),
)

// 有用到週末或晚上才顯示那些欄列
const view = computed(() => {
  const layout = buildTimetableBlocks(props.archive.courses)
  return {
    blocks: layout.blocks,
    columns: layout.hasWeekend ? [...weekdayColumns, ...weekendColumns] : weekdayColumns,
    rows: layout.hasEvening ? periods : periods.filter((period) => !period.evening),
  }
})

const download = () => {
  try {
    const canvas = renderTimetableImage({
      ...view.value,
      preset: exportPresets[0],
      title: props.archive.name,
      subtitle: `${termLabel(props.archive)} · ${credits.value} 學分`,
      dark: document.body.classList.contains('dark-mode'),
    })
    const link = document.createElement('a')
    link.href = canvas.toDataURL('image/png')
    link.download = `${props.archive.name}-${termLabel(props.archive)}.png`
    link.click()
    track('archive_download')
  } catch (error) {
    console.error('產生課表圖片失敗:', error)
    ui.showToast('圖片產生失敗，請改用螢幕截圖')
  }
}
</script>

<style scoped>
.archive-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.88rem;
  color: var(--text-2);
}

.readonly-note {
  margin-left: auto;
  font-size: 0.78rem;
  color: var(--text-3);
}

.archive-grid {
  --tt-time-w: 52px;
  --tt-row-h: 40px;
  --tt-line: var(--border);
  margin-top: 0.75rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.archive-courses {
  list-style: none;
  margin-top: 0.85rem;
  display: grid;
  gap: 0.4rem;
  font-size: 0.85rem;
}

.course-id {
  margin-left: 0.4rem;
  font-size: 0.75rem;
  color: var(--text-3);
}

.course-info {
  display: block;
  color: var(--text-2);
  font-size: 0.8rem;
}

@media (max-width: 600px) {
  .archive-grid {
    --tt-time-w: 34px;
  }
}
</style>
