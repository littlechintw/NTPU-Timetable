<template>
  <BaseModal title="存成圖片" max-width="560px" @close="$emit('close')">
    <p class="export-label">選擇圖片比例</p>
    <div class="preset-list" role="radiogroup" aria-label="圖片比例">
      <button
        v-for="preset in exportPresets"
        :key="preset.id"
        class="preset"
        :class="{ active: preset.id === presetID }"
        role="radio"
        :aria-checked="preset.id === presetID"
        :data-preset="preset.id"
        :title="preset.hint"
        @click="presetID = preset.id"
      >
        <span class="preset-shape" :style="shapeStyle(preset)"></span>
        <span class="preset-name">{{ preset.label }}</span>
      </button>
    </div>
    <p class="preset-hint">
      {{ current.hint }}{{ current.width ? `（${current.width}×${current.height}）` : '' }}
    </p>

    <div class="option-row">
      <div class="option-group">
        <span class="export-label">主題</span>
        <div class="segmented" role="radiogroup" aria-label="圖片主題">
          <button
            v-for="option in themeOptions"
            :key="option.id"
            role="radio"
            :aria-checked="theme === option.id"
            :class="{ active: theme === option.id }"
            :data-theme="option.id"
            @click="theme = option.id"
          >
            <AppIcon :name="option.icon" :size="13" /> {{ option.label }}
          </button>
        </div>
      </div>
      <div v-if="canAlign" class="option-group">
        <span class="export-label">課表位置</span>
        <div class="segmented" role="radiogroup" aria-label="課表位置">
          <button
            v-for="option in alignOptions"
            :key="option.id"
            role="radio"
            :aria-checked="align === option.id"
            :class="{ active: align === option.id }"
            :data-align="option.id"
            :title="option.hint"
            @click="align = option.id"
          >
            {{ option.label }}
          </button>
        </div>
      </div>
    </div>

    <div class="preview" :class="{ loading: rendering }" data-tour="export-preview">
      <img v-if="previewUrl" :src="previewUrl" :alt="`課表圖片預覽：${current.label}`" />
      <p v-if="rendering" class="preview-status">產生預覽中…</p>
      <p v-else-if="failed" class="preview-status">圖片產生失敗，請改用螢幕截圖。</p>
    </div>
    <p v-if="canAlign" class="export-note">
      「垂直置中」把課表放在畫面正中間；「避開時鐘」會把課表往下放，設成鎖定畫面時不會被時鐘擋住。
    </p>

    <template #footer>
      <button v-if="canShareFile" class="btn btn-outline" :disabled="!blob" @click="shareFile">
        <AppIcon name="external" :size="14" /> 分享／存到相簿
      </button>
      <button
        class="btn btn-primary"
        data-tour="export-download"
        :disabled="!blob || rendering"
        @click="download"
      >
        <AppIcon name="download" :size="14" /> 下載圖片
      </button>
    </template>
  </BaseModal>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import BaseModal from './BaseModal.vue'
import { useUiStore } from '@/stores/ui'
import type { DayColumn, Period, TimetableBlock } from '@/types'
import { track } from '@/utils/analytics'
import {
  exportPresets,
  isPortraitWallpaper,
  renderTimetableImage,
  type ExportAlign,
  type ExportPreset,
} from '@/utils/exportImage'
import { STORAGE_KEYS, storageGet, storageSet } from '@/utils/storage'

const props = defineProps<{
  blocks: TimetableBlock[] // 課表上目前顯示的色塊
  columns: DayColumn[]
  rows: Period[]
  title: string // 課表名稱
  subtitle: string // 學分摘要
}>()
defineEmits<{ close: [] }>()

const ui = useUiStore()

type Theme = 'light' | 'dark'
const themeOptions: { id: Theme; label: string; icon: string }[] = [
  { id: 'light', label: '淺色', icon: 'sun' },
  { id: 'dark', label: '深色', icon: 'moon' },
]
const alignOptions: { id: ExportAlign; label: string; hint: string }[] = [
  { id: 'center', label: '垂直置中', hint: '課表放在畫面正中間' },
  { id: 'lower', label: '避開時鐘', hint: '課表往下放，上方留給鎖定畫面的時鐘' },
]

// 比例、主題、位置都會記住上次的選擇；主題沒選過時跟著網站目前的顯示模式
const savedPreset = storageGet(STORAGE_KEYS.exportPreset)
const presetID = ref(
  exportPresets.some((preset) => preset.id === savedPreset) ? savedPreset! : 'normal',
)
const current = computed<ExportPreset>(
  () => exportPresets.find((preset) => preset.id === presetID.value) ?? exportPresets[0],
)

const savedTheme = storageGet(STORAGE_KEYS.exportTheme)
const theme = ref<Theme>(
  savedTheme === 'light' || savedTheme === 'dark'
    ? savedTheme
    : document.body.classList.contains('dark-mode')
      ? 'dark'
      : 'light',
)
const align = ref<ExportAlign>(
  storageGet(STORAGE_KEYS.exportAlign) === 'lower' ? 'lower' : 'center',
)
// 直式桌布才需要選位置
const canAlign = computed(() => isPortraitWallpaper(current.value))

const rendering = ref(false)
const failed = ref(false)
const blob = ref<Blob | null>(null)
const previewUrl = ref('')
let renderID = 0

const fileName = computed(
  () => `${props.title}${current.value.id === 'normal' ? '' : `-${current.value.label}`}.png`,
)

// 選項上的小圖示：依比例畫出外框
const shapeStyle = (preset: ExportPreset) => {
  const ratio = preset.width && preset.height ? preset.width / preset.height : 1.35
  const height = ratio >= 1 ? 18 : 26
  return { height: `${height}px`, width: `${Math.round(height * ratio)}px` }
}

const exportChoice = () => ({ preset: presetID.value, theme: theme.value, align: align.value })

const clearPreview = () => {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  previewUrl.value = ''
  blob.value = null
}

const render = async () => {
  const id = ++renderID
  rendering.value = true
  failed.value = false
  try {
    const canvas = renderTimetableImage({
      blocks: props.blocks,
      columns: props.columns,
      rows: props.rows,
      preset: current.value,
      title: props.title,
      subtitle: props.subtitle,
      dark: theme.value === 'dark',
      align: align.value,
    })
    const result = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (id !== renderID) return // 期間又換了選項，這次的結果不用了
    if (!result) throw new Error('無法輸出圖片')
    clearPreview()
    blob.value = result
    previewUrl.value = URL.createObjectURL(result)
  } catch (error) {
    if (id !== renderID) return
    console.error('產生課表圖片失敗:', error)
    clearPreview()
    failed.value = true
  } finally {
    if (id === renderID) rendering.value = false
  }
}

const download = () => {
  if (!blob.value) return
  const link = document.createElement('a')
  link.href = previewUrl.value
  link.download = fileName.value
  link.click()
  ui.showToast('課表圖片已下載')
  track('export_download', exportChoice())
}

// 手機上可以直接分享或存到相簿（瀏覽器支援分享檔案時才顯示）
const canShareFile = (() => {
  try {
    return Boolean(
      navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] }),
    )
  } catch {
    return false
  }
})()
const shareFile = async () => {
  if (!blob.value) return
  track('export_share', exportChoice())
  try {
    await navigator.share({
      files: [new File([blob.value], fileName.value, { type: 'image/png' })],
    })
  } catch {
    // 使用者取消分享，不需要處理
  }
}

watch(presetID, (id) => {
  storageSet(STORAGE_KEYS.exportPreset, id)
  render()
})
watch(theme, (value) => {
  storageSet(STORAGE_KEYS.exportTheme, value)
  render()
})
watch(align, (value) => {
  storageSet(STORAGE_KEYS.exportAlign, value)
  render()
})
onMounted(() => {
  track('export_open')
  render()
})
onBeforeUnmount(() => {
  renderID += 1
  clearPreview()
})
</script>

<style scoped>
.export-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-2);
  margin-bottom: 0.45rem;
}

.preset-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.preset {
  flex: 1 1 5.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 0.35rem;
  min-height: 4.4rem;
  padding: 0.5rem 0.35rem;
  border: 1.5px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--text);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.preset:hover {
  background: var(--surface-2);
}

.preset.active {
  border-color: var(--brand-1);
  background: var(--brand-tint);
  color: var(--brand-text);
}

.preset-shape {
  border: 2px solid currentColor;
  border-radius: 4px;
  opacity: 0.75;
}

.preset-hint {
  margin-top: 0.5rem;
  font-size: 0.8rem;
  color: var(--text-2);
}

.option-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem 1.5rem;
  margin-top: 0.85rem;
}

.option-group .export-label {
  display: block;
}

.preview {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 12rem;
  margin-top: 0.75rem;
  padding: 0.75rem;
  border-radius: var(--radius-md);
  background: var(--surface-3);
}

.preview img {
  display: block;
  max-width: 100%;
  max-height: min(38vh, 22rem);
  border-radius: 8px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
  transition: opacity 0.15s;
}

.preview.loading img {
  opacity: 0.35;
}

.preview-status {
  position: absolute;
  padding: 0.35rem 0.8rem;
  border-radius: 999px;
  background: var(--surface);
  color: var(--text);
  font-size: 0.85rem;
  box-shadow: var(--shadow-sm, 0 1px 4px rgba(0, 0, 0, 0.15));
}

.export-note {
  margin-top: 0.6rem;
  font-size: 0.78rem;
  line-height: 1.6;
  color: var(--text-2);
}
</style>
