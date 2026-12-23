// 介面狀態：提示訊息（toast）、課表預覽、手機版分頁、使用說明視窗

import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { Course, Toast, ToastOptions } from '@/types'
import { track } from '@/utils/analytics'
import { STORAGE_KEYS, storageGet, storageSet } from '@/utils/storage'

export const useUiStore = defineStore('ui', () => {
  const toast = ref<Toast | null>(null)
  const previewCourse = shallowRef<Course | null>(null) // 滑鼠停在搜尋結果上時，在課表上預覽的課程
  const mobileTab = ref<'search' | 'timetable'>('search') // 手機版目前顯示的分頁
  const sidebarTab = ref<'results' | 'selected'>('results') // 側欄清單
  const helpOpen = ref(false)

  let toastTimer: ReturnType<typeof setTimeout> | undefined
  let toastId = 0

  function showToast(
    message: string,
    { actionLabel = '', action = null, duration = 5000 }: ToastOptions = {},
  ) {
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
    storageSet(STORAGE_KEYS.helpSeen, '1')
  }

  const hasSeenHelp = (): boolean => storageGet(STORAGE_KEYS.helpSeen) === '1'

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
