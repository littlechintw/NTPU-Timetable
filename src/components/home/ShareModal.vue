<template>
  <BaseModal title="分享課表" max-width="420px" @close="$emit('close')">
    <p class="share-intro">
      把這個連結傳給同學，或用手機掃 QR Code，對方打開就會看到這份課表「{{ name }}」（{{ count }}
      門課），不需要登入。
    </p>

    <!-- eslint-disable-next-line vue/no-v-html -- QR Code 的 SVG 由套件依網址產生 -->
    <div class="qr-box" data-tour="share-qr" v-html="qrSvg"></div>

    <div class="link-row">
      <input
        class="link-input"
        :value="url"
        readonly
        aria-label="課表連結"
        @focus="$event.target.select()"
      />
      <button class="btn btn-primary" data-tour="share-copy" @click="copy">
        <AppIcon :name="copied ? 'check' : 'copy'" :size="14" />
        {{ copied ? '已複製' : '複製連結' }}
      </button>
    </div>
    <p class="share-status" :class="{ ok: copied }">
      {{
        copyFailed
          ? '無法自動複製，請長按或選取上面的網址手動複製。'
          : copied
            ? '連結已複製，直接貼上就可以傳給對方。'
            : '按「複製連結」，再貼給對方。'
      }}
    </p>
    <p class="share-note">
      <AppIcon name="alert" :size="13" />
      連結分享的是<strong>現在這一刻</strong>的課表。之後你再修改課表，對方那邊不會跟著更新，需要重新分享一次。
    </p>

    <template #footer>
      <button v-if="canNativeShare" class="btn btn-outline" @click="nativeShare">
        <AppIcon name="external" :size="14" /> 用其他 App 分享
      </button>
      <button class="btn btn-ghost" @click="$emit('close')">完成</button>
    </template>
  </BaseModal>
</template>

<script setup>
import { track } from '@/utils/analytics'
import { onMounted, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import BaseModal from './BaseModal.vue'

const props = defineProps({
  url: { type: String, required: true },
  name: { type: String, default: '' },
  count: { type: Number, default: 0 },
})
defineEmits(['close'])

const qrSvg = ref('')
const copied = ref(false)
const copyFailed = ref(false)
const canNativeShare = typeof navigator.share === 'function'

const copy = async () => {
  try {
    await navigator.clipboard.writeText(props.url)
    copied.value = true
    copyFailed.value = false
    track('share_copy')
  } catch {
    copyFailed.value = true // 瀏覽器不允許複製時，請使用者手動選取輸入框裡的網址
  }
}

const nativeShare = () => {
  track('share_native')
  navigator.share({ title: '我的北大課表', url: props.url }).catch(() => {})
}

onMounted(async () => {
  track('share_open', { course_count: props.count })
  // QR Code 套件只有這裡會用到，開啟時才載入
  const { default: QRCode } = await import('qrcode')
  qrSvg.value = await QRCode.toString(props.url, {
    type: 'svg',
    margin: 1,
    errorCorrectionLevel: 'M',
  })
})
</script>

<style scoped>
.share-intro {
  font-size: 0.88rem;
  line-height: 1.65;
  color: var(--text-2);
}

/* QR Code 一律白底黑碼，深色模式下才掃得到 */
.qr-box {
  width: 200px;
  height: 200px;
  margin: 1rem auto;
  padding: 8px;
  background: #fff;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
}

.qr-box :deep(svg) {
  display: block;
  width: 100%;
  height: 100%;
}

.link-row {
  display: flex;
  gap: 0.5rem;
}

.link-input {
  flex: 1;
  min-width: 0;
  padding: 0.5rem 0.7rem;
  border: 1.5px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface-2);
  font-size: 0.82rem;
  color: var(--text-2);
}

.link-input:focus {
  outline: none;
  border-color: var(--brand-1);
}

.share-status {
  margin-top: 0.5rem;
  font-size: 0.8rem;
  color: var(--text-3);
}

.share-note {
  margin-top: 0.85rem;
  padding: 0.6rem 0.75rem;
  border-radius: var(--radius-sm);
  background: var(--warning-bg);
  color: var(--warning-text);
  font-size: 0.8rem;
  line-height: 1.6;
}

.share-status.ok {
  color: var(--success-text);
}
</style>
