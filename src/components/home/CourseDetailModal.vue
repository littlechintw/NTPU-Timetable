<template>
  <BaseModal title="課程資訊" @close="$emit('close')">
    <div class="detail-head">
      <h2>{{ course.title?.ch }}</h2>
      <p v-if="course.title?.en" class="detail-en">{{ course.title.en }}</p>
      <div class="detail-tags">
        <span class="tag">{{ course.courseID }}</span>
        <span class="tag tag-type">{{ course.department }}</span>
        <span v-if="selected" class="tag tag-success"
          ><AppIcon name="check" :size="11" /> 已加入課表</span
        >
        <span v-if="conflicts.length > 0" class="tag tag-danger"
          >衝堂：{{ conflicts.join('、') }}</span
        >
      </div>
    </div>

    <dl class="detail-list">
      <dt>授課教師</dt>
      <dd>{{ formatTeachers(course) || '未定' }}</dd>

      <dt>學分 / 時數</dt>
      <dd>
        {{ course.credit }} 學分 / {{ course.hours }} 小時{{
          course.category === '全' ? '（全學年）' : ''
        }}
      </dd>

      <dt>上課時間</dt>
      <dd>
        <div v-for="(time, index) in times" :key="index">
          {{ time.text
          }}<span v-if="time.place" class="detail-place">
            <AppIcon name="pin" :size="13" /> {{ time.place
            }}<template v-if="time.place2">（第二教室 {{ time.place2 }}）</template></span
          >
        </div>
      </dd>

      <dt>人數</dt>
      <dd>
        {{
          course.max_people && course.max_people !== '0'
            ? `限修 ${course.max_people} 人`
            : '未設限修人數'
        }}
        <span v-if="course.sign === '是'"> · 可加簽{{ signLimit }}</span>
      </dd>

      <dt v-if="course.language">授課語言</dt>
      <dd v-if="course.language">{{ course.language }}</dd>

      <dt>開放修課</dt>
      <dd class="detail-levels">
        <span v-for="level in course.department_level" :key="level.original" class="tag">
          {{ level.original }}{{ compulsoryText(level.original) }}
        </span>
      </dd>

      <dt v-if="course.title?.other">備註</dt>
      <dd v-if="course.title?.other" class="detail-note">{{ course.title.other }}</dd>
    </dl>

    <details class="raw-data">
      <summary>原始資料（除錯用）</summary>
      <pre>{{ JSON.stringify(course, null, 2) }}</pre>
    </details>

    <template #footer>
      <a class="btn btn-ghost" :href="googleSearchUrl" target="_blank" rel="noopener noreferrer"
        >Google 評價</a
      >
      <a class="btn btn-outline" :href="courseInfoUrl" target="_blank" rel="noopener noreferrer"
        >官方課程大綱 <AppIcon name="external" :size="13"
      /></a>
      <button v-if="selected" class="btn btn-danger" data-tour="detail-toggle" @click="toggle">
        從課表移除
      </button>
      <button v-else class="btn btn-primary" data-tour="detail-toggle" @click="toggle">
        <AppIcon name="plus" :size="14" /> 加入課表
      </button>
    </template>
  </BaseModal>
</template>

<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import { computed } from 'vue'
import BaseModal from './BaseModal.vue'
import type { Course } from '@/types'
import { useCourseActions } from '@/composables/courseActions'
import { useSelectionStore } from '@/stores/selection'
import {
  courseName,
  formatCourseTimes,
  formatTeachers,
  getCompulsoryForLevel,
} from '@/utils/courseFormat'
import { hasTimeConflict } from '@/utils/courseTime'

const props = defineProps<{ course: Course }>()
const emit = defineEmits<{ close: [] }>()

const selection = useSelectionStore()
const actions = useCourseActions()

const selected = computed(() => selection.isSelected(props.course.courseID))
const times = computed(() => formatCourseTimes(props.course))
const conflicts = computed(() =>
  selection.courses
    .filter(
      (other) => other.courseID !== props.course.courseID && hasTimeConflict(props.course, other),
    )
    .map(courseName),
)

const signLimit = computed(() => {
  const limit = props.course.sign_people
  return limit && limit !== '-' ? `（上限 ${limit} 人）` : ''
})

const compulsoryText = (original: string) => {
  const code = getCompulsoryForLevel(props.course, original)
  return code && code !== 'Error!' ? `（${code}）` : ''
}

const toggle = () => {
  actions.toggle(props.course.courseID)
  emit('close')
}

// 課程資料含使用者無法控制的特殊字元（& # 空白等），需編碼避免產生錯誤的網址
const courseInfoUrl = computed(() => {
  const params = new URLSearchParams({
    g_serial: props.course.courseID,
    g_year: props.course.year,
    g_term: props.course.semester,
    show_info: 'all',
  })
  return `https://sea.cc.ntpu.edu.tw/pls/dev_stud/course_query.queryGuide?${params.toString()}`
})

const googleSearchUrl = computed(() => {
  const query = `北大 ${props.course.title?.ch || ''} ${formatTeachers(props.course).replaceAll('、', ' ')} 評價`
  return `https://google.com/search?q=${encodeURIComponent(query)}`
})
</script>

<style scoped>
.detail-head h2 {
  font-size: 1.3rem;
  line-height: 1.35;
}

.detail-en {
  margin-top: 0.15rem;
  font-size: 0.85rem;
  color: var(--text-2);
}

.detail-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  margin-top: 0.6rem;
}

.detail-list {
  display: grid;
  grid-template-columns: 6rem 1fr;
  gap: 0.6rem 0.75rem;
  margin-top: 1.1rem;
  font-size: 0.9rem;
  line-height: 1.55;
}

.detail-list dt {
  color: var(--text-2);
}

.detail-place {
  color: var(--text-2);
}

.detail-levels {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  max-height: 7.5rem;
  overflow-y: auto;
}

.detail-note {
  white-space: pre-line;
}

.raw-data {
  margin-top: 1.1rem;
  font-size: 0.8rem;
  color: var(--text-3);
}

.raw-data summary {
  cursor: pointer;
}

.raw-data pre {
  margin-top: 0.5rem;
  padding: 0.75rem;
  max-height: 240px;
  overflow: auto;
  background: var(--surface-2);
  border-radius: var(--radius-sm);
  color: var(--text-2);
}

@media (max-width: 600px) {
  .detail-list {
    grid-template-columns: 5rem 1fr;
  }
}
</style>
