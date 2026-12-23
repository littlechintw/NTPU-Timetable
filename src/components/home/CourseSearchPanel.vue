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
          @keyup.enter="keywordInput?.blur()"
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
      <template v-for="key in chipOrder" :key="key">
        <button
          v-for="value in search.filters[key]"
          :key="key + value"
          class="active-chip"
          :title="`移除「${filterValueLabel(key, value)}」`"
          @click="search.removeFilter(key, value)"
        >
          {{ filterValueLabel(key, value) }} <span aria-hidden="true">×</span>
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

    <CourseFilterPanel v-show="filtersOpen" @done="filtersOpen = false" />
  </div>
</template>

<script setup lang="ts">
// 搜尋列：關鍵字輸入、篩選開關、已套用的篩選條件；篩選選項本身在 CourseFilterPanel
import { ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import CourseFilterPanel from './CourseFilterPanel.vue'
import { useSearchStore } from '@/stores/search'
import { filterValueLabel } from '@/utils/courseFilter'
import type { FilterKey } from '@/types'

const search = useSearchStore()

const filtersOpen = ref(false) // 篩選區預設收合，搜尋結果才不會被擠到畫面外
const keywordInput = ref<HTMLInputElement | null>(null)

// 清掉關鍵字後把游標放回輸入框，可以直接接著打
const clearKeyword = () => {
  search.keyword = ''
  keywordInput.value?.focus()
}

// 已套用條件的顯示順序
const chipOrder: FilterKey[] = [
  'programs',
  'departments',
  'grades',
  'dimensions',
  'courseTypes',
  'credits',
  'timeSlots',
]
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

.search-input:focus {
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
</style>
