<template>
  <div class="modal-overlay" @click.self="$emit('close')">
    <div
      ref="dialog"
      class="modal-dialog"
      tabindex="-1"
      role="dialog"
      aria-modal="true"
      :aria-label="title"
      :style="{ maxWidth }"
    >
      <div class="modal-header">
        <h3>{{ title }}</h3>
        <button class="modal-close" aria-label="關閉" @click="$emit('close')">×</button>
      </div>
      <div class="modal-body">
        <slot />
      </div>
      <div v-if="$slots.footer" class="modal-footer">
        <slot name="footer" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'

withDefaults(defineProps<{ title: string; maxWidth?: string }>(), { maxWidth: '640px' })
const emit = defineEmits<{ close: [] }>()

const dialog = ref<HTMLElement | null>(null)
let openedFrom: HTMLElement | null = null // 開啟視窗前焦點所在的元素，關閉時還回去

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'

// 同時開著多個視窗時，只有最上面那個處理鍵盤
const isTopmost = (): boolean => {
  const dialogs = document.querySelectorAll('.modal-dialog')
  return dialogs[dialogs.length - 1] === dialog.value
}

const onKeydown = (event: KeyboardEvent) => {
  if (!dialog.value || !isTopmost()) return
  if (event.key === 'Escape') {
    emit('close')
    return
  }
  if (event.key !== 'Tab') return

  // 把 Tab 鍵的焦點留在視窗裡，不要跑到背景的按鈕
  const items = [...dialog.value.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (item) => item.getClientRects().length > 0,
  )
  if (items.length === 0) {
    event.preventDefault()
    return
  }
  const first = items[0]
  const last = items[items.length - 1]
  const current = document.activeElement
  if (!dialog.value.contains(current)) {
    event.preventDefault()
    first.focus()
  } else if (event.shiftKey && (current === first || current === dialog.value)) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && current === last) {
    event.preventDefault()
    first.focus()
  }
}

// 視窗開著時鎖住背景捲動、把焦點移進視窗，並支援按 Esc 關閉
onMounted(() => {
  openedFrom = document.activeElement instanceof HTMLElement ? document.activeElement : null
  document.addEventListener('keydown', onKeydown)
  document.body.style.overflow = 'hidden'
  // 視窗內容自己指定了焦點（例如名稱輸入框）就不搶
  nextTick(() => {
    if (dialog.value && !dialog.value.contains(document.activeElement)) dialog.value.focus()
  })
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown)
  // 還有別的視窗開著時，背景要繼續鎖住
  if (document.querySelectorAll('.modal-dialog').length <= 1) document.body.style.overflow = ''
  if (openedFrom?.isConnected) openedFrom.focus()
})
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(10, 12, 20, 0.55);
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 1rem;
  z-index: 1000;
}

.modal-dialog {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-height: min(90vh, 90dvh);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  overflow: hidden;
}

.modal-dialog:focus {
  outline: none;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.85rem 1rem 0.85rem 1.25rem;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}

.modal-header h3 {
  font-size: 1rem;
}

.modal-close {
  background: none;
  border: none;
  font-size: 1.5rem;
  line-height: 1;
  width: 2.2rem;
  height: 2.2rem;
  border-radius: 50%;
  cursor: pointer;
  color: var(--text-2);
}

.modal-close:hover {
  background: var(--surface-3);
}

.modal-body {
  padding: 1.25rem;
  overflow-y: auto;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding: 0.75rem 1.25rem;
  border-top: 1px solid var(--border);
  background: var(--surface-2);
  flex-shrink: 0;
}

@media (max-width: 600px) {
  .modal-overlay {
    align-items: flex-end;
    padding: 0;
  }

  .modal-dialog {
    max-width: none !important;
    border-radius: var(--radius-lg) var(--radius-lg) 0 0;
    border-bottom: none;
  }

  .modal-footer {
    padding-bottom: calc(0.75rem + env(safe-area-inset-bottom, 0px));
  }
}
</style>
