<template>
  <BaseModal v-if="notices.length > 0" title="課程異動通知" @close="$emit('close')">
    <p class="change-notice-intro">
      課程資料更新了，你已選的課程裡有 {{ notices.length }} 門有異動。
      <template v-if="updatedCount > 0">
        內容有變的課（{{ updatedCount }}
        門）已經<strong>自動更新成最新資料</strong>，仍留在課表裡，請看一下新的時間有沒有衝堂。
      </template>
      <template v-if="removedCount > 0">
        已停開或換學期的課（{{ removedCount }}
        門）已<strong>從課表移除</strong>，需要的話請重新搜尋加入。
      </template>
    </p>

    <div v-for="notice in notices" :key="notice.key" class="change-notice-item">
      <div class="change-notice-title">
        <span class="tag" :class="tagOf[notice.type].className">{{
          tagOf[notice.type].label
        }}</span>
        <strong>{{ notice.courseID }} {{ notice.title }}</strong>
        <span v-if="notice.timetableName" class="tag">{{ notice.timetableName }}</span>
      </div>
      <div class="change-notice-diff">
        <div class="change-notice-before">異動前：{{ notice.before }}</div>
        <div v-if="notice.after" class="change-notice-after">異動後：{{ notice.after }}</div>
        <div v-else class="change-notice-after">此課程已從課程資料中移除，可能是停開或課號變動</div>
      </div>
    </div>

    <template #footer>
      <button class="btn btn-primary" @click="$emit('close')">知道了</button>
    </template>
  </BaseModal>
</template>

<script setup>
import { computed } from 'vue'
import BaseModal from './BaseModal.vue'

const props = defineProps({
  notices: { type: Array, default: () => [] },
})
defineEmits(['close'])

const tagOf = {
  updated: { label: '已更新', className: 'tag-type' },
  changed: { label: '換學期，已移除', className: 'tag-danger' },
  removed: { label: '已停開／下架，已移除', className: 'tag-danger' },
}

const updatedCount = computed(() => props.notices.filter((n) => n.type === 'updated').length)
const removedCount = computed(() => props.notices.length - updatedCount.value)
</script>

<style scoped>
.change-notice-intro {
  margin-bottom: 1rem;
  line-height: 1.6;
  font-size: 0.92rem;
}

.change-notice-item {
  padding: 0.8rem;
  margin-bottom: 0.8rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: var(--surface-2);
}

.change-notice-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.change-notice-diff {
  font-size: 0.85rem;
  line-height: 1.6;
  color: var(--text-2);
}

.change-notice-before {
  text-decoration: line-through;
  opacity: 0.75;
}

.change-notice-after {
  color: var(--brand-text);
  font-weight: 500;
}
</style>
