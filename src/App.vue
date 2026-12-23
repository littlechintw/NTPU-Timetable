<template>
  <div id="app">
    <nav class="top-navbar">
      <div class="navbar-content">
        <div class="brand">
          <h1 class="app-title">北大課程試排</h1>
          <span
            class="unofficial-tag"
            title="此網站非北大官方網站，僅供試排參考，請以學校選課系統為準"
            >非官方</span
          >
          <span class="semester-info" title="目前顯示的學期">{{ semesterInfo }}</span>
        </div>
        <div class="navbar-controls">
          <button class="nav-btn" data-tour="help" @click="ui.openHelp()">
            <AppIcon name="help" :size="18" />
            <span class="nav-label">使用說明</span>
          </button>
          <button
            class="nav-btn"
            data-tour="theme"
            :title="isDarkMode ? '切換至淺色模式' : '切換至深色模式'"
            @click="toggleDarkMode"
          >
            <AppIcon :name="isDarkMode ? 'sun' : 'moon'" :size="18" />
            <span class="nav-label">{{ isDarkMode ? '淺色' : '深色' }}</span>
          </button>
        </div>
      </div>
    </nav>

    <HomeView />

    <footer class="app-footer">
      <p>
        非北大官方網站，資料來源為北大課程查詢系統，不保證完全正確 · &copy;
        {{ new Date().getFullYear() }}
        <a href="https://littlechin.tw" target="_blank" rel="noopener noreferrer">littlechin.tw</a>
      </p>
      <p v-if="analyticsEnabled" class="footer-note">
        本站使用 Google 代碼（Google Analytics）
        統計匿名的使用情況（例如哪些功能被使用），用來改善介面；不會記錄你的課表內容或搜尋關鍵字。
      </p>
    </footer>

    <ToastHost />
  </div>
</template>

<script setup lang="ts">
import { analyticsEnabled, track } from '@/utils/analytics'
import AppIcon from '@/components/AppIcon.vue'
import { onMounted, ref } from 'vue'
import ToastHost from '@/components/ToastHost.vue'
import HomeView from '@/views/HomeView.vue'
import { useUiStore } from '@/stores/ui'
import { semesterLabel } from '@/utils/courseFormat'
import { STORAGE_KEYS, storageGet, storageSet } from '@/utils/storage'

const ui = useUiStore()

// 深色模式：在 body 加上 dark-mode class，所有顏色變數跟著切換
const isDarkMode = ref(false)

const semesterInfo = ref('')

const loadSemesterInfo = async () => {
  try {
    const response = await fetch('/config.json')
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const config = (await response.json()) as { year: string; semester: string }
    semesterInfo.value = `${config.year} 學年 ${semesterLabel(config.semester)}`
  } catch (error) {
    console.error('載入學期資訊時發生錯誤:', error)
    semesterInfo.value = ''
  }
}

const applyTheme = () => {
  document.body.classList.toggle('dark-mode', isDarkMode.value)
}

const toggleDarkMode = () => {
  isDarkMode.value = !isDarkMode.value
  storageSet(STORAGE_KEYS.darkMode, isDarkMode.value.toString())
  track('theme_toggle', { theme: isDarkMode.value ? 'dark' : 'light' })
  applyTheme()
}

onMounted(() => {
  // 沒有手動切換過時，依系統偏好決定
  const saved = storageGet(STORAGE_KEYS.darkMode)
  isDarkMode.value = saved
    ? saved === 'true'
    : window.matchMedia('(prefers-color-scheme: dark)').matches
  applyTheme()
  loadSemesterInfo()
})
</script>

<style>
/* 全站色彩與尺寸都用變數定義，深色模式只需要換掉變數的值。
   .theme-light／.theme-dark 讓單一元素不受網站目前的模式影響（匯出圖片時用來讀取另一種主題的顏色） */
:root,
.theme-light {
  --brand-1: #6c63d6;
  --brand-2: #4a3b8c;
  --brand-text: #4a3b8c;
  --brand-tint: rgba(108, 99, 214, 0.08);
  --brand-tint-strong: rgba(108, 99, 214, 0.16);
  --brand-ring: rgba(108, 99, 214, 0.35);

  --bg: #f0f2f8;
  --surface: #ffffff;
  --surface-2: #f6f7fb;
  --surface-3: #eceef5;
  --border: #e3e6ee;
  --text: #1f2333;
  --text-2: #5b6275;
  --text-3: #6b7285;
  --nav-bg: #4a3b8c;

  --danger: #e53e3e;
  --danger-strong: #c53030;
  --danger-bg: #fdecea;
  --danger-text: #b42318;
  --warning-bg: #fff8e6;
  --warning-border: #f0c96b;
  --warning-text: #8a6109;
  --success-bg: #e6f6ec;
  --success-text: #1e7a45;

  /* 課表色塊：依課程類別（必修／選修／通識／必選依系所）區分，紅色保留給衝堂 */
  --kind-text: #23263a;
  --kind-required-bg: #dcd6f7;
  --kind-required-accent: #6c63d6;
  --kind-elective-bg: #cfe0f5;
  --kind-elective-accent: #3f7fd1;
  --kind-general-bg: #cdebd6;
  --kind-general-accent: #2f9e5b;
  --kind-mixed-bg: #f8e3b0;
  --kind-mixed-accent: #c98a0b;

  --nav-h: 52px;
  --tabbar-h: 58px;
  --container-max: 1500px;
  --gap: 1rem;

  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;

  --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.06), 0 1px 1px rgba(15, 23, 42, 0.04);
  --shadow-md: 0 8px 24px rgba(15, 23, 42, 0.08), 0 2px 6px rgba(15, 23, 42, 0.05);
  --shadow-lg: 0 16px 40px rgba(15, 23, 42, 0.18);
}

body.dark-mode,
.theme-dark {
  --brand-1: #6f65dd;
  --brand-text: #cdc7f5;
  --brand-tint: rgba(130, 121, 234, 0.14);
  --brand-tint-strong: rgba(130, 121, 234, 0.26);

  --bg: #13151c;
  --surface: #1e222e;
  --surface-2: #262b39;
  --surface-3: #303648;
  --border: #363c4f;
  --text: #e7e9f0;
  --text-2: #adb4c6;
  --text-3: #9aa1b4;
  --nav-bg: #1a1d28;

  --danger-bg: #4a2226;
  --danger-text: #ffb4ab;
  --warning-bg: #3a2f12;
  --warning-border: #5c4a1a;
  --warning-text: #f0d78c;
  --success-bg: #1d3a2a;
  --success-text: #8fd9ab;

  --kind-text: #f4f5f9;
  --kind-required-bg: #4b418f;
  --kind-required-accent: #a9a2f5;
  --kind-elective-bg: #2f5480;
  --kind-elective-accent: #7fb2f0;
  --kind-general-bg: #2c6247;
  --kind-general-accent: #7ad3a0;
  --kind-mixed-bg: #6e5417;
  --kind-mixed-accent: #e9c46a;

  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.4);
  --shadow-md: 0 8px 24px rgba(0, 0, 0, 0.4);
  --shadow-lg: 0 16px 40px rgba(0, 0, 0, 0.6);
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family:
    -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang TC', 'Noto Sans TC',
    'Microsoft JhengHei', Roboto, Helvetica, Arial, sans-serif;
  background-color: var(--bg);
  color: var(--text);
  -webkit-font-smoothing: antialiased;
}

button,
input {
  font-family: inherit;
  color: inherit;
}

#app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.top-navbar {
  background: var(--nav-bg);
  color: white;
  height: var(--nav-h);
  padding: 0 var(--gap);
  position: sticky;
  top: 0;
  z-index: 500;
  box-shadow: var(--shadow-sm);
}

.navbar-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 100%;
  max-width: var(--container-max);
  margin: 0 auto;
}

.brand {
  display: flex;
  align-items: baseline;
  gap: 0.75rem;
  min-width: 0;
}

.app-title {
  font-size: 1.15rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.unofficial-tag {
  align-self: center;
  padding: 0.1rem 0.45rem;
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.18);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  white-space: nowrap;
  cursor: help;
}

.semester-info {
  font-size: 0.8rem;
  color: rgba(255, 255, 255, 0.78);
  white-space: nowrap;
}

.navbar-controls {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.nav-btn {
  background: transparent;
  border: none;
  color: white;
  padding: 0.45rem 0.65rem;
  border-radius: var(--radius-sm);
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.85rem;
  transition: background-color 0.15s ease;
}

.nav-btn:hover {
  background: rgba(255, 255, 255, 0.14);
}

.app-footer {
  margin-top: auto;
  padding: 0.9rem var(--gap);
  text-align: center;
  font-size: 0.78rem;
  color: var(--text-3);
}

.footer-note {
  margin-top: 0.25rem;
  font-size: 0.72rem;
}

.app-footer a {
  color: var(--text-2);
}

@media (max-width: 1024px) {
  .app-footer {
    display: none; /* 手機版底部是分頁列，同樣的說明放在使用說明視窗裡 */
  }
}

@media (max-width: 480px) {
  .app-title {
    font-size: 1.05rem;
  }

  .brand {
    gap: 0.4rem;
  }

  .semester-info {
    font-size: 0.72rem;
  }

  .nav-label {
    display: none;
  }
}
</style>
