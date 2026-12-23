<template>
  <div
    class="course-item"
    :class="{ conflict: hasConflict, selected }"
    role="button"
    tabindex="0"
    @click="$emit('open')"
    @keyup.enter="$emit('open')"
    @mouseenter="$emit('hover', true)"
    @mouseleave="$emit('hover', false)"
  >
    <div class="course-main">
      <div class="course-title">
        <span class="course-name">{{ item.name }}</span>
        <span class="course-id">{{ item.courseID }}</span>
      </div>
      <div class="course-meta">
        {{ item.teacher || '教師未定' }} · {{ item.credit }} 學分<span v-if="item.department">
          · {{ item.department }}</span
        >
      </div>
      <div v-for="(time, index) in item.times" :key="index" class="course-time">
        <span><AppIcon name="clock" :size="13" /> {{ time.text }}</span>
        <span v-if="time.place" class="course-place"
          ><AppIcon name="pin" :size="13" /> {{ time.place
          }}<template v-if="time.place2">（第二教室 {{ time.place2 }}）</template></span
        >
      </div>
      <div class="course-tags">
        <span v-if="hasConflict" class="tag tag-danger">衝堂：{{ conflictWith.join('、') }}</span>
        <span
          v-for="tag in item.tags"
          :key="tag.text"
          class="tag"
          :class="{ 'tag-type': tag.kind === 'type' }"
        >
          {{ tag.text }}
        </span>
      </div>
    </div>

    <button
      class="toggle-btn"
      :class="selected ? (removeStyle ? 'remove' : 'added') : 'add'"
      :aria-label="selected ? `移除 ${item.name}` : `加入 ${item.name}`"
      :title="selected ? '從課表移除' : '加入課表'"
      @click.stop="$emit('toggle')"
    >
      <template v-if="!selected"><AppIcon name="plus" :size="14" /> 加入</template>
      <template v-else-if="removeStyle">移除</template>
      <template v-else>
        <span class="when-idle"><AppIcon name="check" :size="14" /> 已加入</span>
        <span class="when-hover">移除</span>
      </template>
    </button>
  </div>
</template>

<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import { computed } from 'vue'
import type { CourseListEntry } from '@/types'

const props = defineProps<{
  item: CourseListEntry
  selected?: boolean
  removeStyle?: boolean // 已選課程清單：按鈕直接顯示「移除」
}>()
defineEmits<{ open: []; toggle: []; hover: [inside: boolean] }>()

const conflictWith = computed(() => props.item.conflictWith ?? [])
const hasConflict = computed(() => conflictWith.value.length > 0)
</script>

<style scoped>
.course-item {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  padding: 0.75rem 0.85rem;
  border-bottom: 1px solid var(--border);
  border-left: 3px solid transparent;
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.course-item:hover,
.course-item:focus-visible {
  background: var(--surface-2);
  outline: none;
}

.course-item.selected {
  border-left-color: var(--brand-1);
}

.course-item.conflict {
  border-left-color: var(--danger);
}

.course-main {
  flex: 1;
  min-width: 0;
}

.course-title {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.1rem 0.45rem;
  margin-bottom: 0.2rem;
}

.course-name {
  font-weight: 600;
  font-size: 0.95rem;
  line-height: 1.35;
}

.course-id {
  font-size: 0.72rem;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.course-meta,
.course-time {
  font-size: 0.8rem;
  color: var(--text-2);
  line-height: 1.5;
}

.course-time {
  display: flex;
  flex-wrap: wrap;
  gap: 0 0.7rem;
}

.course-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  margin-top: 0.35rem;
}

.course-tags:empty {
  display: none;
}

.toggle-btn {
  flex-shrink: 0;
  min-width: 4.6rem;
  padding: 0.4rem 0.6rem;
  border-radius: 999px;
  border: 1.5px solid var(--brand-1);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 0.12s ease,
    color 0.12s ease;
}

.toggle-btn.add {
  background: var(--brand-1);
  color: #fff;
}

.toggle-btn.add:hover {
  filter: brightness(1.1);
}

.toggle-btn.added {
  background: var(--brand-tint);
  color: var(--brand-text);
  border-color: var(--brand-tint-strong);
}

.toggle-btn.remove,
.toggle-btn.added:hover {
  background: transparent;
  color: var(--danger-text);
  border-color: var(--danger-text);
}

.toggle-btn.remove:hover {
  background: var(--danger-bg);
}

.when-hover,
.toggle-btn.added:hover .when-idle {
  display: none;
}

.toggle-btn.added:hover .when-hover {
  display: inline;
}

/* 觸控裝置沒有滑鼠停留，不要讓「已加入」卡在停留樣式 */
@media (hover: none) {
  .toggle-btn.added:hover {
    background: var(--brand-tint);
    color: var(--brand-text);
    border-color: var(--brand-tint-strong);
  }
  .toggle-btn.added:hover .when-idle {
    display: inline;
  }
  .toggle-btn.added:hover .when-hover {
    display: none;
  }
}
</style>
