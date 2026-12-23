<template>
  <BaseModal title="我的課表" max-width="480px" @close="$emit('close')">
    <p class="intro">
      可以存好幾份課表，例如自己的 A、B 方案，或同學分享給你的課表。點名稱切換，鉛筆可以改名。
    </p>

    <ul class="timetable-list">
      <li
        v-for="timetable in selection.timetables"
        :key="timetable.id"
        class="timetable-row"
        :class="{ active: timetable.id === selection.activeID }"
      >
        <form v-if="editingID === timetable.id" class="rename-form" @submit.prevent="saveName">
          <input
            ref="renameInput"
            v-model="editingName"
            class="name-input"
            :maxlength="MAX_NAME_LENGTH"
            aria-label="課表名稱"
            @keyup.esc.stop="editingID = null"
          />
          <button type="submit" class="btn btn-primary btn-sm">儲存</button>
          <button type="button" class="btn btn-ghost btn-sm" @click="editingID = null">取消</button>
        </form>

        <template v-else>
          <button class="pick-btn" @click="pick(timetable.id)">
            <span class="radio" :class="{ on: timetable.id === selection.activeID }"></span>
            <span class="pick-text">
              <span class="pick-name">{{ timetable.name }}</span>
              <span class="pick-meta">
                {{ timetable.courses.length }} 門課 · {{ creditsOf(timetable) }} 學分
                <template v-if="timetable.id === selection.activeID"> · 目前顯示</template>
              </span>
            </span>
          </button>
          <button
            class="icon-btn"
            :aria-label="`重新命名 ${timetable.name}`"
            title="重新命名"
            @click="startRename(timetable)"
          >
            <AppIcon name="edit" :size="15" />
          </button>
          <button
            class="icon-btn danger"
            :disabled="selection.timetables.length <= 1"
            :aria-label="`刪除 ${timetable.name}`"
            :title="selection.timetables.length <= 1 ? '至少要保留一份課表' : '刪除這份課表'"
            @click="remove(timetable)"
          >
            <AppIcon name="trash" :size="15" />
          </button>
        </template>
      </li>
    </ul>

    <template #footer>
      <button class="btn btn-outline" @click="duplicate">
        <AppIcon name="copy" :size="14" /> 複製目前這份
      </button>
      <button class="btn btn-primary" data-tour="timetable-new" @click="createEmpty">
        <AppIcon name="plus" :size="14" /> 新增空白課表
      </button>
    </template>
  </BaseModal>
</template>

<script setup>
import { nextTick, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import BaseModal from './BaseModal.vue'
import { MAX_NAME_LENGTH, useSelectionStore } from '@/stores/selection'
import { track } from '@/utils/analytics'
import { useUiStore } from '@/stores/ui'

const emit = defineEmits(['close'])

const selection = useSelectionStore()
const ui = useUiStore()

const editingID = ref(null)
const editingName = ref('')
const renameInput = ref(null)

const creditsOf = (timetable) =>
  timetable.courses.reduce((sum, course) => sum + (parseInt(course.credit) || 0), 0)

const pick = (id) => {
  if (id !== selection.activeID) track('timetable_switch', { count: selection.timetables.length })
  selection.switchTimetable(id)
  emit('close')
}

const startRename = async (timetable) => {
  editingID.value = timetable.id
  editingName.value = timetable.name
  await nextTick()
  const input = Array.isArray(renameInput.value) ? renameInput.value[0] : renameInput.value
  input?.focus()
  input?.select()
}

const saveName = () => {
  if (!selection.renameTimetable(editingID.value, editingName.value)) return
  editingID.value = null
  track('timetable_rename')
}

const remove = (timetable) => {
  const removed = selection.deleteTimetable(timetable.id)
  if (!removed) return
  track('timetable_delete')
  ui.showToast(`已刪除「${timetable.name}」`, {
    actionLabel: '復原',
    action: () => selection.restoreTimetable(removed),
    duration: 8000,
  })
}

// 新增後直接進入改名，讓使用者順手取個名字
const createEmpty = () => {
  track('timetable_create', { source: 'blank' })
  startRename(selection.createTimetable('新課表'))
}
const duplicate = () => {
  track('timetable_create', { source: 'duplicate' })
  startRename(selection.createTimetable(`${selection.active.name} 的副本`, selection.courses))
}
</script>

<style scoped>
.intro {
  font-size: 0.85rem;
  line-height: 1.65;
  color: var(--text-2);
}

.timetable-list {
  list-style: none;
  margin-top: 0.85rem;
  display: grid;
  gap: 0.45rem;
}

.timetable-row {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.3rem 0.4rem 0.3rem 0;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
}

.timetable-row.active {
  border-color: var(--brand-1);
  background: var(--brand-tint);
}

.pick-btn {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.45rem 0.6rem 0.45rem 0.75rem;
  background: none;
  border: none;
  text-align: left;
  cursor: pointer;
}

.radio {
  flex-shrink: 0;
  width: 1.05rem;
  height: 1.05rem;
  border: 2px solid var(--text-3);
  border-radius: 50%;
}

.radio.on {
  border-color: var(--brand-1);
  background: radial-gradient(circle, var(--brand-1) 0 45%, transparent 50%);
}

.pick-text {
  min-width: 0;
}

.pick-name {
  display: block;
  font-weight: 600;
  font-size: 0.95rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pick-meta {
  display: block;
  font-size: 0.78rem;
  color: var(--text-2);
}

.icon-btn {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.2rem;
  height: 2.2rem;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--text-2);
  cursor: pointer;
}

.icon-btn:hover:not(:disabled) {
  background: var(--surface-3);
  color: var(--text);
}

.icon-btn.danger:hover:not(:disabled) {
  background: var(--danger-bg);
  color: var(--danger-text);
}

.icon-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.rename-form {
  flex: 1;
  display: flex;
  gap: 0.4rem;
  padding: 0.3rem 0.2rem 0.3rem 0.6rem;
}

.name-input {
  flex: 1;
  min-width: 0;
  padding: 0.4rem 0.6rem;
  border: 1.5px solid var(--brand-1);
  border-radius: var(--radius-sm);
  background: var(--surface);
  font-size: 1rem;
}

.name-input:focus {
  outline: none;
  box-shadow: 0 0 0 3px var(--brand-ring);
}
</style>
