<template>
  <div class="home" :class="`tab-${ui.mobileTab}`">
    <CourseDetailModal v-if="detailCourse" :course="detailCourse" @close="detailCourse = null" />
    <CourseChangeNoticeModal
      :notices="changeNotices"
      :term="courseData.term"
      @close="changeNotices = []"
    />
    <HelpModal v-if="ui.helpOpen" @close="ui.closeHelp()" />
    <ShareModal
      v-if="shareOpen"
      :url="shareUrl"
      :name="selection.active.name"
      :count="selection.courses.length"
      @close="shareOpen = false"
    />

    <TimetablesModal
      v-if="timetablesOpen"
      @close="timetablesOpen = false"
      @view-archive="openArchive"
    />
    <ArchiveModal v-if="viewingArchive" :archive="viewingArchive" @close="viewingArchive = null" />

    <!-- 開啟別人分享的課表連結、而自己已經有課表時：存成新課表，或取代目前這份 -->
    <ImportShareModal
      v-if="pendingShare"
      :count="pendingShare.courses.length"
      :suggested-name="pendingShare.name"
      :current-name="selection.active.name"
      :current-count="selection.courses.length"
      @new="importAsNew"
      @replace="importReplace"
      @cancel="cancelImport"
    />

    <div class="main-layout">
      <aside class="sidebar">
        <CourseSidebar @open="openDetail" />
      </aside>

      <main class="timetable-pane">
        <TimetablePanel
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

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import ArchiveModal from '@/components/home/ArchiveModal.vue'
import CourseChangeNoticeModal from '@/components/home/CourseChangeNoticeModal.vue'
import CourseDetailModal from '@/components/home/CourseDetailModal.vue'
import CourseSidebar from '@/components/home/CourseSidebar.vue'
import HelpModal from '@/components/home/HelpModal.vue'
import ImportShareModal from '@/components/home/ImportShareModal.vue'
import ShareModal from '@/components/home/ShareModal.vue'
import TimetablePanel from '@/components/home/TimetablePanel.vue'
import TimetablesModal from '@/components/home/TimetablesModal.vue'
import { useShareLink } from '@/composables/shareLink'
import { useCourseDataStore } from '@/stores/courseData'
import { useSelectionStore } from '@/stores/selection'
import { useUiStore } from '@/stores/ui'
import type { ArchivedTimetable, ChangeNotice, Course } from '@/types'
import { track } from '@/utils/analytics'

const courseData = useCourseDataStore()
const selection = useSelectionStore()
const ui = useUiStore()
const { shareUrl, pendingShare, handleShareLink, importAsNew, importReplace, cancelImport } =
  useShareLink()

const detailCourse = ref<Course | null>(null) // 課程資訊視窗顯示的課程，null 表示關閉
const changeNotices = ref<ChangeNotice[]>([]) // 課程異動通知，空陣列表示關閉
const shareOpen = ref(false)
const timetablesOpen = ref(false)
const viewingArchive = ref<ArchivedTimetable | null>(null) // 正在查看的過去學期課表

const openArchive = (archive: ArchivedTimetable) => {
  timetablesOpen.value = false
  viewingArchive.value = archive
  track('archive_view')
}

const openDetail = (courseID: string) => {
  const course = courseData.getCourse(courseID)
  if (!course) return
  detailCourse.value = course
  track('course_detail_open')
}

onMounted(async () => {
  await courseData.load()
  if (!courseData.isLoaded) return

  // 課程資料是定期重新抓取的：已選課程有異動的話會被更新或移出，並列在通知裡
  if (!courseData.term) return
  changeNotices.value = selection.reconcile(courseData.getCourse, courseData.term)
  if (changeNotices.value.length > 0) {
    const updated = changeNotices.value.filter((notice) => notice.type === 'updated').length
    const archived = changeNotices.value.filter((notice) => notice.type === 'archived').length
    track('course_change_notice', {
      updated,
      archived,
      removed: changeNotices.value.length - updated - archived,
    })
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
