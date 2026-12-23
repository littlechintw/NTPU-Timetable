<template>
  <Transition name="toast">
    <div v-if="ui.toast" :key="ui.toast.id" class="toast" role="status">
      <span class="toast-message">{{ ui.toast.message }}</span>
      <button v-if="ui.toast.actionLabel" class="toast-action" @click="ui.runToastAction()">
        {{ ui.toast.actionLabel }}
      </button>
      <button class="toast-close" aria-label="關閉" @click="ui.dismissToast()">×</button>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
</script>

<style scoped>
.toast {
  position: fixed;
  left: 50%;
  bottom: 1.5rem;
  transform: translateX(-50%);
  z-index: 2000;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: max-content;
  max-width: min(92vw, 560px);
  padding: 0.7rem 0.8rem 0.7rem 1.1rem;
  background: #262a38;
  color: #fff;
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-lg);
  font-size: 0.9rem;
  line-height: 1.4;
}

.toast-action {
  flex-shrink: 0;
  background: transparent;
  border: none;
  color: #b9b3ff;
  font-weight: 700;
  font-size: 0.9rem;
  padding: 0.3rem 0.5rem;
  border-radius: 6px;
  cursor: pointer;
}

.toast-action:hover {
  background: rgba(255, 255, 255, 0.1);
}

.toast-close {
  flex-shrink: 0;
  background: transparent;
  border: none;
  color: rgba(255, 255, 255, 0.6);
  font-size: 1.2rem;
  line-height: 1;
  width: 1.6rem;
  height: 1.6rem;
  border-radius: 50%;
  cursor: pointer;
}

.toast-close:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 12px);
}

@media (max-width: 1024px) {
  .toast {
    bottom: calc(var(--tabbar-h) + env(safe-area-inset-bottom, 0px) + 0.75rem);
  }
}
</style>
