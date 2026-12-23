<template>
  <BaseModal title="開啟分享的課表" max-width="460px" @close="$emit('cancel')">
    <p class="import-text">
      這個連結裡有 <strong>{{ count }} 門課</strong>。你目前的課表「{{ currentName }}」已經有
      {{ currentCount }} 門課，要怎麼處理？
    </p>

    <div class="option primary-option">
      <p class="option-title">存成新的課表（建議）</p>
      <p class="option-hint">你原本的課表會保留，之後可以從課表上方的按鈕切換。</p>
      <label class="name-label" for="import-name">新課表的名稱</label>
      <div class="name-row">
        <input
          id="import-name"
          v-model="name"
          class="name-input"
          data-tour="import-name"
          :maxlength="MAX_NAME_LENGTH"
          placeholder="例如：小明的課表"
          @keyup.enter="saveAsNew"
        />
        <button class="btn btn-primary" data-tour="import-new" @click="saveAsNew">
          存成新課表
        </button>
      </div>
    </div>

    <div class="option">
      <p class="option-title">取代目前的課表</p>
      <p class="option-hint">「{{ currentName }}」原本的 {{ currentCount }} 門課會被換掉。</p>
      <button class="btn btn-outline" @click="$emit('replace')">取代「{{ currentName }}」</button>
    </div>

    <template #footer>
      <button class="btn btn-ghost" @click="$emit('cancel')">不要開啟</button>
    </template>
  </BaseModal>
</template>

<script setup>
import { ref } from 'vue'
import BaseModal from './BaseModal.vue'
import { MAX_NAME_LENGTH } from '@/stores/selection'

const props = defineProps({
  count: { type: Number, required: true }, // 連結裡的課程數
  suggestedName: { type: String, default: '分享的課表' },
  currentName: { type: String, required: true },
  currentCount: { type: Number, required: true },
})
const emit = defineEmits(['new', 'replace', 'cancel'])

const name = ref(props.suggestedName)

const saveAsNew = () => emit('new', name.value.trim() || props.suggestedName)
</script>

<style scoped>
.import-text {
  font-size: 0.92rem;
  line-height: 1.7;
}

.option {
  margin-top: 0.85rem;
  padding: 0.85rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
}

.primary-option {
  border-color: var(--brand-1);
  background: var(--brand-tint);
}

.option-title {
  font-weight: 700;
  font-size: 0.92rem;
}

.option-hint {
  margin: 0.15rem 0 0.6rem;
  font-size: 0.82rem;
  line-height: 1.55;
  color: var(--text-2);
}

.name-label {
  display: block;
  margin-bottom: 0.3rem;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--text-2);
}

.name-row {
  display: flex;
  gap: 0.5rem;
}

.name-input {
  flex: 1;
  min-width: 0;
  padding: 0.5rem 0.7rem;
  border: 1.5px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  font-size: 1rem;
}

.name-input:focus {
  outline: none;
  border-color: var(--brand-1);
  box-shadow: 0 0 0 3px var(--brand-ring);
}

@media (max-width: 480px) {
  .name-row {
    flex-direction: column;
  }
}
</style>
