// 介面狀態：提示訊息（toast）、課表預覽、手機版分頁、使用說明視窗

import { defineStore } from 'pinia'
import { track } from '@/utils/analytics'
import { ref, shallowRef } from 'vue'
import { storageGet, storageSet } from '@/utils/storage'

const HELP_SEEN_KEY = 'helpSeen'

export const useUiStore = defineStore('ui', () => {
  const toast = ref(null) // { id, message, actionLabel, action }
  const previewCourse = shallowRef(null) // 滑鼠停在搜尋結果上時，在課表上預覽的課程
  const mobileTab = ref('search') // 手機版目前顯示的分頁：'search' | 'timetable'
  const sidebarTab = ref('results') // 側欄清單：'results' | 'selected'
  const helpOpen = ref(false)

  let toastTimer = null
  let toastId = 0

  function showToast(message, { actionLabel = '', action = null, duration = 5000 } = {}) {
    clearTimeout(toastTimer)
    toast.value = { id: ++toastId, message, actionLabel, action }
    toastTimer = setTimeout(() => {
      toast.value = null
    }, duration)
  }

  function dismissToast() {
    clearTimeout(toastTimer)
    toast.value = null
  }

  function runToastAction() {
    const action = toast.value?.action
    dismissToast()
    if (action) action()
  }

  function openHelp() {
    helpOpen.value = true
    track('help_open')
  }

  function closeHelp() {
    helpOpen.value = false
    storageSet(HELP_SEEN_KEY, '1')
  }

  const hasSeenHelp = () => storageGet(HELP_SEEN_KEY) === '1'

  return {
    toast,
    previewCourse,
    mobileTab,
    sidebarTab,
    helpOpen,
    showToast,
    dismissToast,
    runToastAction,
    openHelp,
    closeHelp,
    hasSeenHelp,
  }
})
