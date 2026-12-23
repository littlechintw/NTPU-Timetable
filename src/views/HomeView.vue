<template>
  <div class="home" :class="`tab-${ui.mobileTab}`">
    <CourseDetailModal :course="detailCourse" @close="detailCourse = null" />
    <CourseChangeNoticeModal :notices="changeNotices" @close="changeNotices = []" />
    <HelpModal v-if="ui.helpOpen" @close="ui.closeHelp()" />
    <ShareModal
      v-if="shareOpen"
      :url="shareUrl"
      :name="selection.active.name"
      :count="selection.courses.length"
      @close="shareOpen = false"
    />

    <TimetablesModal v-if="timetablesOpen" @close="timetablesOpen = false" />

    <!-- 開啟別人分享的課表連結、而自己已經有課表時：存成新課表，或取代目前這份 -->
    <ImportShareModal
      v-if="pendingShare"
      :count="pendingShare.courses.length"
      :suggested-name="pendingShare.name"
      :current-name="selection.active.name"
      :current-count="selection.courses.length"
      @new="(name) => importAsNew(name)"
      @replace="importReplace"
      @cancel="cancelImport"
    />

    <div class="main-layout">
      <aside class="sidebar">
        <CourseSidebar @open="openDetail" />
      </aside>

      <main class="timetable-pane">
        <TimetableGrid
          @open="openDetail"
          @share="shareOpen = true"
          @timetables="timetablesOpen = true"
        />
      </main>
    </div>

    <!-- 手機版：底部分頁列，在「找課」與「課表」之間切換 -->
    <nav class="mobile-tabbar">
      <button
        :class="{ active: ui.mobileTab === 'search' }"
        data-tour="tab-search"
        @click="ui.mobileTab = 'search'"
      >
        <span class="tabbar-icon"><AppIcon name="search" :size="21" /></span>
        <span>找課</span>
      </button>
      <button
        :class="{ active: ui.mobileTab === 'timetable' }"
        data-tour="tab-timetable"
        @click="ui.mobileTab = 'timetable'"
      >
        <span class="tabbar-icon">
          <AppIcon name="calendar" :size="21" />
          <span v-if="selection.courses.length > 0" class="tabbar-badge">{{
            selection.courses.length
          }}</span>
        </span>
        <span>我的課表</span>
      </button>
    </nav>
  </div>
</template>

<script setup>
import AppIcon from '@/components/AppIcon.vue'
import { computed, onMounted, ref } from 'vue'
import CourseChangeNoticeModal from '@/components/home/CourseChangeNoticeModal.vue'
import CourseDetailModal from '@/components/home/CourseDetailModal.vue'
import CourseSidebar from '@/components/home/CourseSidebar.vue'
import ImportShareModal from '@/components/home/ImportShareModal.vue'
import HelpModal from '@/components/home/HelpModal.vue'
import ShareModal from '@/components/home/ShareModal.vue'
import TimetablesModal from '@/components/home/TimetablesModal.vue'
import TimetableGrid from '@/components/home/TimetableGrid.vue'
import { useCourseDataStore } from '@/stores/courseData'
import { useSelectionStore } from '@/stores/selection'
import { track } from '@/utils/analytics'
import { useUiStore } from '@/stores/ui'

const SHARE_PARAM = 'courses'
const SHARE_NAME_PARAM = 'name'
const SHARED_DEFAULT_NAME = '分享的課表'

const courseData = useCourseDataStore()
const selection = useSelectionStore()
const ui = useUiStore()

const detailCourse = ref(null) // 課程資訊視窗顯示的課程，null 表示關閉
const changeNotices = ref([]) // 課程異動通知，空陣列表示關閉
const shareOpen = ref(false)
const timetablesOpen = ref(false)
const pendingShare = ref(null) // 等待使用者決定怎麼處理的分享課表：{ name, courses }

const openDetail = (courseID) => {
  const course = courseData.getCourse(courseID)
  if (!course) return
  detailCourse.value = course
  track('course_detail_open')
}

// 分享連結：把課號和課表名稱放在網址參數裡（?courses=U1066,U1206&name=…）。
// 連結本身就是當下的內容，對方開啟後由最新課程資料還原；之後再修改課表，舊連結不會跟著變
const shareUrl = computed(() => {
  const url = new URL(window.location.href)
  url.search = ''
  url.hash = ''
  const ids = selection.courses.map((course) => course.courseID).join(',')
  return `${url.toString()}?${SHARE_PARAM}=${ids}&${SHARE_NAME_PARAM}=${encodeURIComponent(selection.active.name)}`
})

const finishImport = (message) => {
  pendingShare.value = null
  ui.mobileTab = 'timetable'
  ui.showToast(message)
}

const importAsNew = (name) => {
  track('share_import', { choice: 'new' })
  const timetable = selection.createTimetable(name, pendingShare.value.courses)
  finishImport(`已存成新課表「${timetable.name}」，原本的課表還在，可以從上方切換`)
}

const cancelImport = () => {
  track('share_import', { choice: 'cancel' })
  pendingShare.value = null
}

const importReplace = () => {
  track('share_import', { choice: 'replace' })
  const count = pendingShare.value.courses.length
  selection.replaceAll(pendingShare.value.courses.map((course, index) => ({ ...course, index })))
  finishImport(`已用分享的課表取代（${count} 門課）`)
}

const sameCourses = (list, ids) =>
  list.length === ids.length && list.every((course) => ids.includes(course.courseID))

// 回傳是否處理了分享連結
const handleShareLink = () => {
  const params = new URLSearchParams(window.location.search)
  const raw = params.get(SHARE_PARAM)
  if (!raw) return false
  const sharedName = (params.get(SHARE_NAME_PARAM) || '').trim().slice(0, 20)

  // 處理完就把參數拿掉，之後重新整理才不會又跳出來
  params.delete(SHARE_PARAM)
  params.delete(SHARE_NAME_PARAM)
  const query = params.toString()
  window.history.replaceState(null, '', window.location.pathname + (query ? `?${query}` : ''))

  const ids = [
    ...new Set(
      raw
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  ]
  const courses = ids.map((id) => courseData.getCourse(id)).filter(Boolean)
  if (courses.length === 0) {
    ui.showToast('分享連結裡的課程在目前學期找不到')
    return true
  }
  const foundIDs = courses.map((course) => course.courseID)

  // 已經存過一模一樣的課表：直接切換過去，不用再問
  const existing = selection.timetables.find((timetable) =>
    sameCourses(timetable.courses, foundIDs),
  )
  if (existing) {
    const isCurrent = existing.id === selection.activeID
    track('share_import', { choice: 'already_saved' })
    selection.switchTimetable(existing.id)
    ui.mobileTab = 'timetable'
    ui.showToast(
      isCurrent
        ? `連結裡的課表和你目前的「${existing.name}」一模一樣，不需要另外儲存`
        : `這份課表你已經存過了，已切換到「${existing.name}」`,
      { duration: 7000 },
    )
    return true
  }

  pendingShare.value = { name: sharedName || SHARED_DEFAULT_NAME, courses }
  // 目前的課表是空的：不會蓋掉任何東西，直接載入
  if (selection.courses.length === 0) {
    track('share_import', { choice: 'auto_empty' })
    const count = courses.length
    selection.replaceAll(courses.map((course, index) => ({ ...course, index })))
    if (sharedName && selection.timetables.length > 1)
      selection.renameTimetable(selection.activeID, sharedName)
    finishImport(`已載入分享的課表（${count} 門課）`)
  }
  return true
}

onMounted(async () => {
  await courseData.load()
  if (!courseData.isLoaded) return

  // 課程資料是定期重新抓取的，先確認已選課程沒有被下架或改時間，有的話會被移出並列在通知裡
  changeNotices.value = selection.reconcile(courseData.getCourse)
  if (changeNotices.value.length > 0) {
    const updated = changeNotices.value.filter((notice) => notice.type === 'updated').length
    track('course_change_notice', { updated, removed: changeNotices.value.length - updated })
  }
  const shared = handleShareLink()

  if (selection.courses.length > 0) ui.mobileTab = 'timetable'
  // 第一次來、課表也還是空的：先顯示使用說明
  else if (!shared && !ui.hasSeenHelp() && changeNotices.value.length === 0) ui.openHelp()
})
</script>

<!-- 各元件共用的卡片／按鈕／標籤樣式（非 scoped） -->
<style src="@/assets/ui.css"></style>

<style scoped>
.home {
  flex: 1;
}

/* 桌面版：左邊找課、右邊課表。左欄固定在畫面內、清單在欄內捲動，找課時課表一直看得到 */
.main-layout {
  display: grid;
  grid-template-columns: minmax(340px, 400px) minmax(0, 1fr);
  gap: var(--gap);
  align-items: start;
  max-width: var(--container-max);
  margin: 0 auto;
  padding: var(--gap);
}

.sidebar {
  position: sticky;
  top: calc(var(--nav-h) + var(--gap));
  height: calc(100vh - var(--nav-h) - var(--gap) * 2);
  min-height: 420px;
}

.timetable-pane {
  min-width: 0;
}

.share-text {
  line-height: 1.7;
  font-size: 0.92rem;
}

.mobile-tabbar {
  display: none;
}

/* 手機／平板：一次只顯示一個分頁，用底部分頁列切換 */
@media (max-width: 1024px) {
  .main-layout {
    display: block;
    padding: 0.5rem;
    padding-bottom: calc(var(--tabbar-h) + env(safe-area-inset-bottom, 0px) + 0.5rem);
  }

  .sidebar {
    position: static;
    height: calc(100dvh - var(--nav-h) - var(--tabbar-h) - env(safe-area-inset-bottom, 0px) - 1rem);
    min-height: 0;
  }

  .tab-search .timetable-pane,
  .tab-timetable .sidebar {
    display: none;
  }

  .mobile-tabbar {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 400;
    display: flex;
    height: calc(var(--tabbar-h) + env(safe-area-inset-bottom, 0px));
    padding-bottom: env(safe-area-inset-bottom, 0px);
    background: var(--surface);
    border-top: 1px solid var(--border);
  }

  .mobile-tabbar button {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.1rem;
    background: none;
    border: none;
    font-size: 0.72rem;
    font-weight: 600;
    color: var(--text-3);
    cursor: pointer;
  }

  .mobile-tabbar button.active {
    color: var(--brand-text);
  }

  .tabbar-icon {
    position: relative;
    display: flex;
  }

  .tabbar-badge {
    position: absolute;
    top: -0.3rem;
    right: -0.9rem;
    min-width: 1.1rem;
    padding: 0 0.25rem;
    border-radius: 999px;
    background: var(--brand-1);
    color: #fff;
    font-size: 0.65rem;
    line-height: 1.1rem;
    text-align: center;
  }
}
</style>
