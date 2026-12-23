<template>
  <div class="card sidebar-card">
    <CourseSearchPanel />

    <div class="list-tabs" role="tablist">
      <button
        class="list-tab"
        :class="{ active: ui.sidebarTab === 'results' }"
        role="tab"
        :aria-selected="ui.sidebarTab === 'results'"
        @click="ui.sidebarTab = 'results'"
      >
        搜尋結果
        <span v-if="search.hasSearched" class="tab-count">{{ search.results.length }}</span>
      </button>
      <button
        class="list-tab"
        :class="{ active: ui.sidebarTab === 'selected' }"
        role="tab"
        data-tour="selected-tab"
        :aria-selected="ui.sidebarTab === 'selected'"
        @click="ui.sidebarTab = 'selected'"
      >
        已選課程
        <span class="tab-count">{{ selection.courses.length }}</span>
      </button>
    </div>

    <!-- 搜尋結果 -->
    <div v-show="ui.sidebarTab === 'results'" class="list-body" data-tour="results">
      <div v-if="courseData.status === 'loading'" class="empty-state">
        <div class="spinner"></div>
        <p>課程資料載入中…</p>
      </div>

      <div v-else-if="courseData.status === 'error'" class="empty-state">
        <div class="empty-icon"><AppIcon name="alert" :size="26" /></div>
        <p class="empty-title">課程資料載入失敗</p>
        <p>請檢查網路連線後再試一次。</p>
        <button class="btn btn-primary btn-sm" @click="courseData.load()">重新載入</button>
      </div>

      <div v-else-if="!search.hasSearched" class="empty-state">
        <div class="empty-icon"><AppIcon name="search" :size="26" /></div>
        <p class="empty-title">輸入關鍵字開始找課</p>
        <p>可以搜尋課名、老師、課號或系所，用空白隔開多個關鍵字；也可以只用「篩選」找課。</p>
        <div class="suggestions">
          <span>試試看：</span>
          <button
            v-for="word in suggestions"
            :key="word"
            class="suggestion"
            @click="search.keyword = word"
          >
            {{ word }}
          </button>
        </div>
      </div>

      <div v-else-if="search.notFound" class="empty-state">
        <div class="empty-icon"><AppIcon name="search" :size="26" /></div>
        <p class="empty-title">找不到符合條件的課程</p>
        <p>{{ notFoundHint }}</p>
        <button
          v-if="search.hasActiveFilters"
          class="btn btn-outline btn-sm"
          @click="search.clearFilters()"
        >
          清除所有篩選
        </button>
      </div>

      <template v-else>
        <p v-if="resultNote" class="result-note">{{ resultNote }}</p>
        <CourseListItem
          v-for="item in search.visibleResults"
          :key="item.courseID"
          :item="item"
          :selected="selection.isSelected(item.courseID)"
          @open="$emit('open', item.courseID)"
          @toggle="actions.toggle(item.courseID)"
          @hover="(inside) => setPreview(item.courseID, inside)"
        />
        <button
          v-if="search.hiddenCount > 0"
          class="btn btn-outline load-more"
          @click="search.showMore()"
        >
          顯示更多（還有 {{ search.hiddenCount }} 門）
        </button>
      </template>
    </div>

    <!-- 已選課程 -->
    <div v-show="ui.sidebarTab === 'selected'" class="list-body">
      <div v-if="selection.courses.length === 0" class="empty-state">
        <div class="empty-icon"><AppIcon name="clipboard" :size="26" /></div>
        <p class="empty-title">還沒有加入任何課程</p>
        <p>在「搜尋結果」按「加入」，課程就會出現在這裡和課表上。</p>
      </div>
      <template v-else>
        <div class="selected-summary">
          <span>
            共 {{ selection.courses.length }} 門 ·
            <strong>{{ selection.totalCredits }}</strong> 學分 · {{ selection.totalHours }} 小時
          </span>
          <span class="summary-actions">
            <button
              class="btn btn-ghost btn-sm"
              title="複製所有課號，方便到選課系統輸入"
              @click="copyCourseIDs"
            >
              <AppIcon name="copy" :size="13" /> 複製課號
            </button>
            <button class="btn btn-danger-ghost btn-sm" @click="actions.clearAll()">
              全部清除
            </button>
          </span>
        </div>
        <CourseListItem
          v-for="item in selection.listItems"
          :key="item.courseID"
          :item="item"
          selected
          remove-style
          @open="$emit('open', item.courseID)"
          @toggle="actions.remove(item.courseID)"
        />
      </template>
    </div>

    <div class="sidebar-footer">
      <span><AppIcon name="device" :size="12" /> 課表只存在這台裝置，免登入</span>
      <span v-if="courseData.updatedAt">資料更新 {{ courseData.updatedAt.slice(5, 16) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import { computed } from 'vue'
import CourseListItem from './CourseListItem.vue'
import CourseSearchPanel from './CourseSearchPanel.vue'
import { useCourseActions } from '@/composables/courseActions'
import { useCourseDataStore } from '@/stores/courseData'
import { useSearchStore } from '@/stores/search'
import { useSelectionStore } from '@/stores/selection'
import { useUiStore } from '@/stores/ui'

defineEmits<{ open: [courseID: string] }>()

const courseData = useCourseDataStore()
const search = useSearchStore()
const selection = useSelectionStore()
const ui = useUiStore()
const actions = useCourseActions()

const suggestions = ['通識', '體育', '英文', '程式設計']

// 滑鼠停在搜尋結果上時，在課表上預覽這門課會排在哪裡
const setPreview = (courseID: string, inside: boolean) => {
  if (inside) ui.previewCourse = courseData.getCourse(courseID)
  else if (ui.previewCourse?.courseID === courseID) ui.previewCourse = null
}

// 到學校選課系統加選時要輸入課號，一次複製比較方便
const copyCourseIDs = async () => {
  const text = selection.courses
    .map((course) => `${course.courseID} ${course.title?.ch ?? ''}`)
    .join('\n')
  try {
    await navigator.clipboard.writeText(text)
    ui.showToast(`已複製 ${selection.courses.length} 門課的課號與課名`)
  } catch {
    window.prompt('請複製以下課號：', selection.courses.map((course) => course.courseID).join(', '))
  }
}

const notFoundHint = computed(() => {
  // search.message 在查無結果時會說明是否有「時間未定」的課被時間篩選排除
  const extra = search.message.match(/（(.+)）/)
  if (extra) return extra[1]
  return search.hasActiveFilters
    ? '試著減少篩選條件，或換個關鍵字。'
    : '換個關鍵字試試，例如只輸入課名的一部分。'
})

const resultNote = computed(() => {
  const extra = search.message.match(/，(另有.+)$/)
  return extra ? extra[1] : ''
})
</script>

<style scoped>
.sidebar-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.list-tabs {
  display: flex;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}

.list-tab {
  flex: 1;
  padding: 0.65rem 0.5rem;
  background: none;
  border: none;
  border-bottom: 2.5px solid transparent;
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--text-2);
  cursor: pointer;
}

.list-tab:hover {
  background: var(--surface-2);
}

.list-tab.active {
  color: var(--brand-text);
  border-bottom-color: var(--brand-1);
}

.tab-count {
  display: inline-block;
  min-width: 1.4rem;
  margin-left: 0.25rem;
  padding: 0 0.35rem;
  border-radius: 999px;
  background: var(--surface-3);
  font-size: 0.72rem;
  line-height: 1.4rem;
}

.list-tab.active .tab-count {
  background: var(--brand-tint-strong);
}

.list-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 2.5rem 1.5rem;
  text-align: center;
  color: var(--text-2);
  font-size: 0.85rem;
  line-height: 1.6;
}

.empty-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3.4rem;
  height: 3.4rem;
  border-radius: 50%;
  background: var(--brand-tint);
  color: var(--brand-text);
}

.empty-title {
  font-size: 1rem;
  font-weight: 600;
  color: var(--text);
}

.suggestions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 0.35rem;
  margin-top: 0.4rem;
}

.suggestion {
  padding: 0.25rem 0.7rem;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface-2);
  font-size: 0.82rem;
  cursor: pointer;
}

.suggestion:hover {
  border-color: var(--brand-1);
  color: var(--brand-text);
}

.result-note {
  padding: 0.5rem 0.85rem;
  font-size: 0.78rem;
  color: var(--warning-text);
  background: var(--warning-bg);
  border-bottom: 1px solid var(--border);
}

.load-more {
  display: flex;
  width: calc(100% - 1.7rem);
  margin: 0.85rem;
}

.selected-summary {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem 0.5rem 0.5rem 0.85rem;
  font-size: 0.82rem;
  color: var(--text-2);
  background: var(--surface-2);
  border-bottom: 1px solid var(--border);
}

.selected-summary strong {
  color: var(--text);
  font-size: 0.95rem;
}

.summary-actions {
  display: flex;
  flex-shrink: 0;
}

.sidebar-footer {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  flex-shrink: 0;
  padding: 0.4rem 0.85rem;
  border-top: 1px solid var(--border);
  font-size: 0.72rem;
  color: var(--text-3);
  min-height: 1.9rem;
}

.spinner {
  width: 28px;
  height: 28px;
  border: 3px solid var(--surface-3);
  border-top-color: var(--brand-1);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
