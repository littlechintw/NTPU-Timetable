<template>
  <div class="time-grid">
    <div class="time-corner"></div>
    <div v-for="dayLabel in dayLabels" :key="dayLabel" class="time-day">{{ dayLabel }}</div>
    <template v-for="period in timePeriods" :key="period.key">
      <div class="time-period">{{ period.label }}</div>
      <button
        v-for="(dayLabel, index) in dayLabels"
        :key="period.key + dayLabel"
        class="time-btn"
        :class="{
          active: selected.includes(getTimeSlot(index + 1, period.key)),
        }"
        :aria-pressed="selected.includes(getTimeSlot(index + 1, period.key))"
        :aria-label="getTimeSlot(index + 1, period.key)"
        :data-slot="getTimeSlot(index + 1, period.key)"
        @click="$emit('toggle', getTimeSlot(index + 1, period.key))"
      ></button>
    </template>
  </div>
</template>

<script setup lang="ts">
// 上課時間的選擇格：星期 × 上午／下午／晚上，點格子選取或取消
import { getTimeSlot, timeDays, timePeriods } from '@/utils/courseTime'

defineProps<{ selected: string[] }>() // 已選的時段，例如「週三下午」
defineEmits<{ toggle: [slot: string] }>()

const dayLabels = timeDays.map((day) => day.replace('週', ''))
</script>

<style scoped>
/* 上課時間：星期 × 上午／下午／晚上 的格子，點格子即可選取 */
.time-grid {
  display: grid;
  grid-template-columns: 2.6rem repeat(7, 1fr);
  gap: 0.25rem;
  align-items: center;
}

.time-day,
.time-period {
  font-size: 0.75rem;
  color: var(--text-2);
  text-align: center;
}

.time-btn {
  height: 1.9rem;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.time-btn.active::after {
  content: '✓';
  font-size: 0.75rem;
}

.time-btn:hover {
  background: var(--surface-3);
}

.time-btn.active {
  background: var(--brand-1);
  border-color: var(--brand-1);
  color: #fff;
}
</style>
