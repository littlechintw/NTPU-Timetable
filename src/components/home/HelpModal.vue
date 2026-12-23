<template>
  <BaseModal title="使用說明" max-width="560px" @close="$emit('close')">
    <p class="help-intro">
      這是學生自己做的<strong>非官方</strong>試排工具，讓你在正式選課前先把課排排看。<strong>這裡不會真的幫你選課</strong>，排好後請到學校選課系統正式選課。
    </p>

    <ol class="help-steps">
      <li v-for="step in steps" :key="step.title">
        <span class="step-icon"><AppIcon :name="step.icon" :size="18" /></span>
        <div>
          <p class="step-title">{{ step.title }}</p>
          <p class="step-text">{{ step.text }}</p>
        </div>
      </li>
    </ol>

    <p class="help-note">
      課表只存在你目前這個瀏覽器裡，不需要登入；換裝置時可以用「分享連結」把課表帶過去。課程資料定期從北大課程查詢系統更新，不保證完全正確即時。問題回報：{{
        SUPPORT_EMAIL
      }}
    </p>

    <template #footer>
      <a
        v-if="TUTORIAL_VIDEO_URL"
        class="btn btn-outline"
        :href="TUTORIAL_VIDEO_URL"
        target="_blank"
        rel="noopener noreferrer"
      >
        <AppIcon name="play" :size="13" /> 教學影片
      </a>
      <a class="btn btn-ghost" :href="MANUAL_PDF_URL" target="_blank" rel="noopener noreferrer"
        >說明書 PDF</a
      >
      <a class="btn btn-ghost" :href="USAGE_DOC_URL" target="_blank" rel="noopener noreferrer"
        >完整說明</a
      >
      <button class="btn btn-primary" data-tour="help-close" @click="$emit('close')">
        開始排課
      </button>
    </template>
  </BaseModal>
</template>

<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import BaseModal from './BaseModal.vue'
import { MANUAL_PDF_URL, SUPPORT_EMAIL, TUTORIAL_VIDEO_URL, USAGE_DOC_URL } from '@/config/links'

defineEmits<{ close: [] }>()

const steps = [
  {
    icon: 'search',
    title: '搜尋課程',
    text: '輸入課名、老師、課號或系所，結果會邊打邊出現。按「篩選」可以依系所、年級、通識向度、上課時間縮小範圍。',
  },
  {
    icon: 'plus',
    title: '加入課表',
    text: '按「加入」把課排進課表。用電腦時，滑鼠停在課程上就能先預覽它會排在哪個時段。',
  },
  {
    icon: 'alert',
    title: '留意衝堂',
    text: '時間重疊的課會標示「衝堂」並以紅框顯示。點課表上的色塊可以看課程資訊或移除。',
  },
  {
    icon: 'link',
    title: '保存與分享',
    text: '想把課表分享給別人，按課表上方的「分享連結」，會出現 QR Code 和課表網址，按「複製連結」再貼給對方就行（分享的是當下的課表，之後修改不會同步給對方）；也可以「存成圖片」，有一般、手機桌布、摺疊機等比例可選，預覽後再下載。',
  },
  {
    icon: 'folder',
    title: '存好幾份課表',
    text: '課表左上角的按鈕可以新增、切換、重新命名課表。打開別人分享的連結時，可以存成新的課表，不會蓋掉你自己的。',
  },
]
</script>

<style scoped>
.help-intro {
  font-size: 0.92rem;
  line-height: 1.65;
}

.help-steps {
  list-style: none;
  margin: 1rem 0;
  display: grid;
  gap: 0.6rem;
}

.help-steps li {
  display: flex;
  gap: 0.75rem;
  padding: 0.75rem;
  background: var(--surface-2);
  border-radius: var(--radius-md);
}

.step-icon {
  flex-shrink: 0;
  width: 2.2rem;
  height: 2.2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--brand-text);
  background: var(--brand-tint-strong);
  border-radius: 50%;
}

.step-title {
  font-weight: 700;
  font-size: 0.92rem;
}

.step-text {
  margin-top: 0.15rem;
  font-size: 0.84rem;
  line-height: 1.6;
  color: var(--text-2);
}

.help-note {
  font-size: 0.78rem;
  line-height: 1.65;
  color: var(--text-3);
  overflow-wrap: anywhere;
}
</style>
