<template>
  <div class="search-panel">
    <div class="search-row">
      <div class="search-box">
        <AppIcon name="search" class="search-icon" :size="17" />
        <input
          ref="keywordInput"
          v-model="search.keyword"
          type="search"
          class="search-input"
          data-tour="search-input"
          placeholder="搜尋課名、老師、課號、系所"
          autocomplete="off"
          enterkeyhint="search"
          @keyup.enter="$event.target.blur()"
        />
        <button
          v-if="search.keyword"
          class="clear-input"
          aria-label="清除關鍵字"
          @click="clearKeyword"
        >
          <AppIcon name="x" :size="13" />
        </button>
      </div>
      <button
        class="btn btn-outline filter-toggle"
        :class="{ active: filtersOpen || search.hasActiveFilters }"
        data-tour="filter-toggle"
        :aria-expanded="filtersOpen"
        @click="filtersOpen = !filtersOpen"
      >
        <AppIcon name="sliders" :size="15" />
        篩選
        <span v-if="search.activeFilterCount > 0" class="filter-count">{{
          search.activeFilterCount
        }}</span>
        <AppIcon name="chevron" class="chevron" :class="{ open: filtersOpen }" :size="14" />
      </button>
    </div>

    <!-- 已套用的篩選條件：篩選區收合時也看得到、可以直接移除 -->
    <div v-if="search.hasActiveFilters" class="active-filters">
      <template v-for="group in chipGroups" :key="group.key">
        <button
          v-for="value in search.filters[group.key]"
          :key="group.key + value"
          class="active-chip"
          :title="`移除「${group.format(value)}」`"
          @click="search.removeFilter(group.key, value)"
        >
          {{ group.format(value) }} <span aria-hidden="true">×</span>
        </button>
      </template>
      <button
        v-if="search.hideConflicts"
        class="active-chip"
        title="移除「只看不衝堂」"
        @click="search.toggleHideConflicts()"
      >
        只看不衝堂 <span aria-hidden="true">×</span>
      </button>
      <button class="clear-all" @click="search.clearFilters()">全部清除</button>
    </div>

    <div v-show="filtersOpen" class="filter-area">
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
            {{ group.format(value) }}
          </button>
        </div>
      </div>

      <div class="filter-group">
        <div class="filter-title">上課時間（可多選）</div>
        <div class="time-grid">
          <div class="time-corner"></div>
          <div v-for="dayLabel in dayLabels" :key="dayLabel" class="time-day">{{ dayLabel }}</div>
          <template v-for="period in timePeriods" :key="period.key">
            <div class="time-period">{{ period.label }}</div>
            <button
              v-for="(dayLabel, index) in dayLabels"
              :key="period.key + dayLabel"
              class="time-btn"
              :class="{
                active: search.filters.timeSlots.includes(getTimeSlot(index + 1, period.key)),
              }"
              :aria-pressed="search.filters.timeSlots.includes(getTimeSlot(index + 1, period.key))"
              :aria-label="getTimeSlot(index + 1, period.key)"
              :data-slot="getTimeSlot(index + 1, period.key)"
              @click="search.toggleFilter('timeSlots', getTimeSlot(index + 1, period.key))"
            ></button>
          </template>
        </div>
      </div>

      <button class="btn btn-primary btn-sm filter-done" @click="filtersOpen = false">
        完成{{ search.hasSearched ? `（${search.results.length} 門課程）` : '' }}
      </button>
    </div>
  </div>
</template>

<script setup>
import AppIcon from '@/components/AppIcon.vue'
import { computed, ref } from 'vue'
import { useCourseDataStore } from '@/stores/courseData'
import { useSearchStore } from '@/stores/search'
import {
  courseTypeOptions,
  creditOptions,
  dimensionLabel,
  gradeOptions,
  programOptions,
} from '@/utils/courseFilter'
import { getTimeSlot, timeDays, timePeriods } from '@/utils/courseTime'

const courseData = useCourseDataStore()
const search = useSearchStore()

const filtersOpen = ref(false) // 篩選區預設收合，搜尋結果才不會被擠到畫面外
const departmentInput = ref('')
const keywordInput = ref(null)

// 清掉關鍵字後把游標放回輸入框，可以直接接著打
const clearKeyword = () => {
  search.keyword = ''
  keywordInput.value?.focus()
}
const dayLabels = timeDays.map((day) => day.replace('週', ''))

const formatGrade = (grade) => `${grade} 年級`
const formatCredit = (credit) => (credit === '4+' ? '4 學分以上' : `${credit} 學分`)
const identity = (value) => value

const chipGroups = [
  { key: 'programs', format: identity },
  { key: 'departments', format: identity },
  { key: 'grades', format: formatGrade },
  { key: 'dimensions', format: dimensionLabel },
  { key: 'courseTypes', format: identity },
  { key: 'credits', format: formatCredit },
  { key: 'timeSlots', format: identity },
]

// 通識向度的選項來自資料，沒有資料時整組隱藏
const buttonGroups = computed(() => [
  { key: 'programs', label: '學制（會記住你的選擇）', options: programOptions, format: identity },
  { key: 'courseTypes', label: '課程性質', options: courseTypeOptions, format: identity },
  { key: 'dimensions', label: '通識向度', options: courseData.dimensions, format: dimensionLabel },
  { key: 'grades', label: '年級', options: gradeOptions, format: formatGrade },
  { key: 'credits', label: '學分數', options: creditOptions, format: formatCredit },
])

// 只有成功加入（或已在清單中）才清空輸入框；打到一半就失焦時保留文字
const addDepartment = () => {
  if (search.addDepartment(departmentInput.value)) departmentInput.value = ''
}
</script>

<style scoped>
.search-panel {
  padding: 0.85rem;
  border-bottom: 1px solid var(--border);
}

.search-row {
  display: flex;
  gap: 0.5rem;
}

.search-box {
  position: relative;
  flex: 1;
  min-width: 0;
}

.search-icon {
  position: absolute;
  left: 0.7rem;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-3);
  pointer-events: none;
}

.search-input {
  width: 100%;
  height: 2.6rem;
  padding: 0 2rem 0 2.2rem;
  border: 1.5px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  font-size: 1rem; /* 16px 以上，iOS 才不會在聚焦時自動放大頁面 */
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.search-input::placeholder {
  color: var(--text-3);
  font-size: 0.9rem;
}

.search-input::-webkit-search-cancel-button {
  display: none;
}

.search-input:focus,
.filter-input:focus {
  outline: none;
  border-color: var(--brand-1);
  box-shadow: 0 0 0 3px var(--brand-ring);
}

.clear-input {
  position: absolute;
  right: 0.4rem;
  top: 50%;
  transform: translateY(-50%);
  width: 1.6rem;
  height: 1.6rem;
  border: none;
  border-radius: 50%;
  background: var(--surface-3);
  color: var(--text-2);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.filter-toggle {
  height: 2.6rem;
  flex-shrink: 0;
}

.filter-toggle.active {
  border-color: var(--brand-1);
  color: var(--brand-text);
  background: var(--brand-tint);
}

.filter-count {
  min-width: 1.2rem;
  height: 1.2rem;
  padding: 0 0.3rem;
  border-radius: 999px;
  background: var(--brand-1);
  color: #fff;
  font-size: 0.72rem;
  font-weight: 700;
  line-height: 1.2rem;
  text-align: center;
}

.chevron {
  transition: transform 0.15s ease;
}

.chevron.open {
  transform: rotate(180deg);
}

.active-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  margin-top: 0.6rem;
}

.active-chip {
  border: 1px solid var(--brand-tint-strong);
  background: var(--brand-tint);
  color: var(--brand-text);
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  font-size: 0.78rem;
  cursor: pointer;
}

.active-chip:hover {
  background: var(--brand-tint-strong);
}

.clear-all {
  border: none;
  background: none;
  color: var(--text-2);
  font-size: 0.78rem;
  text-decoration: underline;
  cursor: pointer;
  padding: 0.2rem 0.3rem;
}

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

.filter-btn:hover,
.time-btn:hover {
  background: var(--surface-3);
}

.filter-btn.active,
.time-btn.active {
  background: var(--brand-1);
  border-color: var(--brand-1);
  color: #fff;
}

/* 上課時間：星期 × 上午／下午／晚上 的格子，點格子即可選取 */
.time-grid {
  display: grid;
  grid-template-columns: 2.6rem repeat(7, 1fr);
  gap: 0.25rem;
  align-items: center;
}

.time-day,
.time-period {
  font-size: 0.75rem;
  color: var(--text-2);
  text-align: center;
}

.time-btn {
  height: 1.9rem;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.time-btn.active::after {
  content: '✓';
  font-size: 0.75rem;
}

.filter-done {
  width: 100%;
}
</style>
