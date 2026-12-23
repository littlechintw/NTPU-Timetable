<template>
  <BaseModal v-if="notices.length > 0" :title="title" @close="$emit('close')">
    <!-- 換學期：不逐筆列出，只說明上學期的課表去哪了 -->
    <div v-if="archived.length > 0" class="term-notice">
      <p class="term-title">
        <AppIcon name="calendar" :size="16" />
        {{ term ? termLabel(term) : '新學期' }}開始了
      </p>
      <p>
        網站已經換成新學期的課程資料。你之前排的
        <strong>{{ archived.length }} 門課</strong
        >是過去學期的，已經移到「<strong>過去學期</strong>」保留下來，現在的課表清空讓你重新排。
      </p>
      <p class="term-hint">
        想看之前的課表：按課表左上角的課表名稱，最下面的「過去學期」就找得到。
      </p>
      <details class="term-details">
        <summary>看看移走了哪些課</summary>
        <ul>
          <li v-for="notice in archived" :key="notice.key">
            {{ notice.courseID }} {{ notice.title }}
            <span v-if="notice.timetableName" class="tag">{{ notice.timetableName }}</span>
          </li>
        </ul>
      </details>
    </div>

    <template v-if="changes.length > 0">
      <p class="change-notice-intro">
        課程資料更新了，你已選的課程裡有 {{ changes.length }} 門有異動。
        <template v-if="updatedCount > 0">
          內容有變的課（{{ updatedCount }}
          門）已經<strong>自動更新成最新資料</strong>，仍留在課表裡，請看一下新的時間有沒有衝堂。
        </template>
        <template v-if="removedCount > 0">
          已停開的課（{{ removedCount }} 門）已<strong>從課表移除</strong>。
        </template>
      </p>

      <div v-for="notice in changes" :key="notice.key" class="change-notice-item">
        <div class="change-notice-title">
          <span class="tag" :class="notice.type === 'updated' ? 'tag-type' : 'tag-danger'">
            {{ notice.type === 'updated' ? '已更新' : '已停開／下架，已移除' }}
          </span>
          <strong>{{ notice.courseID }} {{ notice.title }}</strong>
          <span v-if="notice.timetableName" class="tag">{{ notice.timetableName }}</span>
        </div>
        <div class="change-notice-diff">
          <div class="change-notice-before">異動前：{{ notice.before }}</div>
          <div v-if="notice.after" class="change-notice-after">異動後：{{ notice.after }}</div>
          <div v-else class="change-notice-after">
            此課程已從課程資料中移除，可能是停開或課號變動
          </div>
        </div>
      </div>
    </template>

    <template #footer>
      <button class="btn btn-primary" data-tour="notice-close" @click="$emit('close')">
        知道了
      </button>
    </template>
  </BaseModal>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import BaseModal from './BaseModal.vue'
import type { ChangeNotice, Term } from '@/types'
import { termLabel } from '@/utils/courseFormat'

const props = defineProps<{
  notices: ChangeNotice[]
  term: Term | null // 目前的學期
}>()
defineEmits<{ close: [] }>()

// 過去學期的課（換學期時移到「過去學期」）和本學期的異動分開顯示
const archived = computed(() => props.notices.filter((notice) => notice.type === 'archived'))
const changes = computed(() => props.notices.filter((notice) => notice.type !== 'archived'))
const updatedCount = computed(() => changes.value.filter((n) => n.type === 'updated').length)
const removedCount = computed(() => changes.value.length - updatedCount.value)

const title = computed(() => (changes.value.length === 0 ? '新學期開始了' : '課程異動通知'))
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

.term-notice {
  margin-bottom: 1rem;
  padding: 0.85rem 1rem;
  border-radius: var(--radius-md);
  background: var(--brand-tint);
  font-size: 0.9rem;
  line-height: 1.7;
}

.term-title {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin-bottom: 0.3rem;
  font-size: 1rem;
  font-weight: 700;
  color: var(--brand-text);
}

.term-hint {
  margin-top: 0.35rem;
  font-size: 0.82rem;
  color: var(--text-2);
}

.term-details {
  margin-top: 0.5rem;
  font-size: 0.82rem;
}

.term-details summary {
  cursor: pointer;
  color: var(--brand-text);
}

.term-details ul {
  margin: 0.4rem 0 0 1.1rem;
  line-height: 1.8;
}
</style>
