<template>
  <div class="filter-area">
    <button
      class="switch-row"
      role="switch"
      data-tour="hide-conflicts"
      :aria-checked="search.hideConflicts"
      @click="search.toggleHideConflicts()"
    >
      <span>
        <span class="switch-title">只看不衝堂的課</span>
        <span class="switch-hint">隱藏和已選課程時間重疊的課</span>
      </span>
      <span class="switch" :class="{ on: search.hideConflicts }"></span>
    </button>

    <div class="filter-group">
      <label class="filter-title" for="department-input">系所（開放修課的系所）</label>
      <input
        id="department-input"
        v-model="departmentInput"
        type="text"
        list="department-options"
        class="filter-input"
        placeholder="輸入系所名稱，例如：資工系"
        autocomplete="off"
        @change="addDepartment"
        @keyup.enter="addDepartment"
      />
      <datalist id="department-options">
        <option v-for="dept in courseData.departments" :key="dept" :value="dept" />
      </datalist>
    </div>

    <div
      v-for="group in buttonGroups"
      v-show="group.options.length > 0"
      :key="group.key"
      class="filter-group"
    >
      <div class="filter-title">{{ group.label }}</div>
      <div class="filter-buttons">
        <button
          v-for="value in group.options"
          :key="value"
          class="filter-btn"
          :class="{ active: search.filters[group.key].includes(value) }"
          :aria-pressed="search.filters[group.key].includes(value)"
          @click="search.toggleFilter(group.key, value)"
        >
          {{ filterValueLabel(group.key, value) }}
        </button>
      </div>
    </div>

    <div class="filter-group">
      <div class="filter-title">上課時間（可多選）</div>
      <TimeSlotGrid
        :selected="search.filters.timeSlots"
        @toggle="(slot) => search.toggleFilter('timeSlots', slot)"
      />
    </div>

    <button class="btn btn-primary btn-sm filter-done" @click="$emit('done')">
      完成{{ search.hasSearched ? `（${search.results.length} 門課程）` : '' }}
    </button>
  </div>
</template>

<script setup lang="ts">
// 篩選選項：只看不衝堂、系所、學制／課程性質／通識向度／年級／學分數、上課時間
import { computed, ref } from 'vue'
import TimeSlotGrid from './TimeSlotGrid.vue'
import { useCourseDataStore } from '@/stores/courseData'
import { useSearchStore } from '@/stores/search'
import type { FilterKey } from '@/types'
import {
  courseTypeOptions,
  creditOptions,
  filterValueLabel,
  gradeOptions,
  programOptions,
} from '@/utils/courseFilter'

defineEmits<{ done: [] }>()

const courseData = useCourseDataStore()
const search = useSearchStore()

const departmentInput = ref('')

// 通識向度的選項來自資料，沒有資料時整組隱藏
const buttonGroups = computed<{ key: FilterKey; label: string; options: string[] }[]>(() => [
  { key: 'programs', label: '學制（會記住你的選擇）', options: programOptions },
  { key: 'courseTypes', label: '課程性質', options: courseTypeOptions },
  { key: 'dimensions', label: '通識向度', options: courseData.dimensions },
  { key: 'grades', label: '年級', options: gradeOptions },
  { key: 'credits', label: '學分數', options: creditOptions },
])

// 只有成功加入（或已在清單中）才清空輸入框；打到一半就失焦時保留文字
const addDepartment = () => {
  if (search.addDepartment(departmentInput.value)) departmentInput.value = ''
}
</script>

<style scoped>
.filter-area {
  margin-top: 0.75rem;
  padding-top: 0.75rem;
  border-top: 1px dashed var(--border);
  max-height: 46vh;
  overflow-y: auto;
}

.filter-group {
  margin-bottom: 0.85rem;
}

.switch-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  margin-bottom: 0.85rem;
  padding: 0.55rem 0.7rem;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  text-align: left;
  cursor: pointer;
}

.switch-title {
  display: block;
  font-size: 0.85rem;
  font-weight: 600;
}

.switch-hint {
  display: block;
  font-size: 0.74rem;
  color: var(--text-3);
}

.switch {
  position: relative;
  flex-shrink: 0;
  width: 2.3rem;
  height: 1.3rem;
  border-radius: 999px;
  background: var(--surface-3);
  border: 1px solid var(--border);
  transition: background-color 0.15s ease;
}

.switch::after {
  content: '';
  position: absolute;
  top: 1px;
  left: 1px;
  width: calc(1.3rem - 4px);
  height: calc(1.3rem - 4px);
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
  transition: transform 0.15s ease;
}

.switch.on {
  background: var(--brand-1);
  border-color: var(--brand-1);
}

.switch.on::after {
  transform: translateX(1rem);
}

.filter-title {
  display: block;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-2);
  margin-bottom: 0.4rem;
}

.filter-input:focus {
  outline: none;
  border-color: var(--brand-1);
  box-shadow: 0 0 0 3px var(--brand-ring);
}

.filter-input {
  width: 100%;
  padding: 0.5rem 0.7rem;
  border: 1.5px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  font-size: 0.9rem;
}

.filter-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.filter-btn {
  padding: 0.35rem 0.7rem;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 999px;
  cursor: pointer;
  font-size: 0.8rem;
  transition: background-color 0.15s ease;
}

.filter-btn:hover {
  background: var(--surface-3);
}

.filter-btn.active {
  background: var(--brand-1);
  border-color: var(--brand-1);
  color: #fff;
}

.filter-done {
  width: 100%;
}
</style>
