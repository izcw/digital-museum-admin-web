<template>
  <section ref="stage" class="preview-stage" aria-label="数字人调试">
    <iframe
      v-if="attempt && previewStatus !== 'failed'"
      :key="attempt"
      ref="frame"
      class="client-screen"
      :class="{ ready: previewStatus === 'ready' }"
      :src="previewUrl"
      title="一体机数字人交互预览"
      @error="previewStatus = 'failed'"
    />
    <div v-if="previewStatus !== 'ready'" class="preview-status" role="status">
      {{ previewStatus === 'failed' ? '一体机预览加载失败' : '正在加载一体机预览…' }}
      <ElButton v-if="previewStatus === 'failed'" @click="loadPreview">重新加载</ElButton>
    </div>
    <details ref="controls" class="mode-panel" :style="{ transform: `scale(${panelScale})` }" open>
      <summary>
        <span>调试设置</span>
        <ElIcon class="chevron" aria-hidden="true"><ArrowDown /></ElIcon>
      </summary>
      <div class="reply-row">
        <span class="field-label">回复语种</span>
        <ElRadioGroup v-model="replyLanguage" class="language-switch" aria-label="回复语种">
          <ElRadio v-for="lang in guideReplyLanguages" :key="lang.value" :value="lang.value">{{
            lang.shortLabel
          }}</ElRadio>
        </ElRadioGroup>
      </div>
      <div class="reply-voice" aria-live="polite">
        <span class="field-label">回复音色</span>
        <span v-if="replyVoice?.voiceId" class="voice-value">
          <VoiceAvatar :age="replyVoice.age" :gender="replyVoice.gender" />
          <span :title="replyVoice.voiceName || replyVoice.voiceId">{{
            replyVoice.voiceName || replyVoice.voiceId
          }}</span>
        </span>
        <span v-else class="unbound-voice">未配置音色</span>
      </div>
      <div class="mode-heading field-label">模式切换</div>
      <ElSegmented v-model="mode" class="mode-switch" :options="modes" block aria-label="对话模式">
        <template #default="{ item }">
          <span class="mode-label"
            ><ElIcon aria-hidden="true"><component :is="item.icon" /></ElIcon>{{ item.label }}</span
          >
        </template>
      </ElSegmented>
      <div class="mode-content">
        <form class="text-entry" :inert="mode !== 'text'" @submit.prevent="sendQuestion">
          <h3 class="field-label">提问内容</h3>
          <ElInput
            v-model="draft"
            type="textarea"
            :rows="6"
            :maxlength="debugTextLimit"
            show-word-limit
            resize="none"
            aria-label="文字提问"
            placeholder="输入问题，按回车提问"
            @keydown.enter.exact="submitOnEnter"
          />
          <ElButton native-type="submit" type="primary" :disabled="!draft.trim()">提问</ElButton>
        </form>
        <template v-if="mode === 'narration'">
          <GuideVoicePreview
            v-if="guide && speechReady"
            audition-only
            :max-text-length="debugTextLimit"
            :reply-language="replyLanguage"
            :guide-id="guideId"
            :name="guide.name"
            :rate="guide.rate"
          />
          <p v-else role="status">请先在「音色」中选择可用的语音合成模型。</p>
        </template>
        <div v-else-if="mode === 'upload'" class="recording">
          <input
            ref="fileInput"
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac,.webm"
            hidden
            @change="selectRecording"
          />
          <ElButton :icon="Upload" @click="fileInput?.click()">{{
            recordingUrl ? '更换录音' : '选择录音文件'
          }}</ElButton>
          <span v-if="recordingName" class="recording-name" :title="recordingName">{{
            recordingName
          }}</span>
          <audio
            v-if="recordingUrl"
            :key="recordingUrl"
            :src="recordingUrl"
            controls
            aria-label="录音播放"
            @error="recordingError = '无法解码此录音，请选择浏览器支持的音频格式。'"
          />
          <span v-if="recordingError" role="alert">{{ recordingError }}</span>
        </div>
      </div>
    </details>
  </section>
</template>

<script setup lang="ts">
  import { ArrowDown, ChatDotRound, Headset, Microphone, Upload } from '@element-plus/icons-vue'
  import { useElementSize } from '@vueuse/core'
  import { aiState } from '../../shared/ai-store'
  import {
    guideConfiguration,
    guideReplyLanguages,
    guideVoiceBindings,
    sceneState
  } from '../../shared/scene-store'
  import VoiceAvatar from '../../shared/VoiceAvatar.vue'
  import GuideVoicePreview from './GuideVoicePreview.vue'
  import { accessActionGroups, actionVideoUrl } from './action-groups'

  const props = defineProps<{ guideId: string }>()
  const debugTextLimit = 400
  const stage = ref<HTMLElement>()
  const controls = ref<HTMLDetailsElement>()
  const available = useElementSize(stage)
  const panel = useElementSize(controls, undefined, { box: 'border-box' })
  const panelScale = computed(() =>
    Math.min(
      1,
      available.width.value / (panel.width.value || 1),
      available.height.value / (panel.height.value || 1)
    )
  )
  const modes = [
    { value: 'voice', label: '语音交互', icon: Microphone },
    { value: 'text', label: '文本问答', icon: ChatDotRound },
    { value: 'narration', label: '合成讲解', icon: Headset },
    { value: 'upload', label: '上传录音', icon: Upload }
  ]
  const mode = ref('voice')
  const guide = computed(() => sceneState.identities.find((item) => item.id === props.guideId))
  const config = computed(() => guideConfiguration(props.guideId))
  const replyLanguage = ref(
    guideReplyLanguages.find((lang) => lang.value === config.value.speech?.language)?.value ??
      'Chinese'
  )
  const replyLocale = computed(
    () => guideReplyLanguages.find((lang) => lang.value === replyLanguage.value)!.locale
  )
  const replyVoice = computed(() => guideVoiceBindings(config.value.speech)[replyLanguage.value])
  const speechReady = computed(() =>
    aiState.models.some(
      (m) => m.id === config.value.speech?.modelId && m.purpose === 'tts' && m.status === 'enabled'
    )
  )
  const draft = ref('')
  const textTurn = ref<{ question: string; reply?: string }>()
  function submitOnEnter(event: Event) {
    if (!(event instanceof KeyboardEvent) || event.isComposing || event.keyCode === 229) return
    event.preventDefault()
    sendQuestion()
  }
  function sendQuestion() {
    const question = draft.value.trim()
    if (!question || draft.value.length > debugTextLimit) return
    const narration = config.value.narrations.find(
      (n) => n.reviewed && n.name.trim() && question.includes(n.name.trim())
    )
    textTurn.value = { question, reply: narration?.text.trim() || undefined }
    draft.value = ''
  }

  const fileInput = ref<HTMLInputElement>()
  const recordingName = ref('')
  const recordingUrl = ref('')
  const recordingError = ref('')
  function clearRecording() {
    if (recordingUrl.value) URL.revokeObjectURL(recordingUrl.value)
    recordingUrl.value = recordingName.value = recordingError.value = ''
  }
  function selectRecording(event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    clearRecording()
    if (
      !file.size ||
      (!file.type.startsWith('audio/') && !/\.(mp3|wav|m4a|ogg|flac|aac|webm)$/i.test(file.name))
    ) {
      recordingError.value = '请选择有效的录音文件。'
      return
    }
    recordingUrl.value = URL.createObjectURL(file)
    recordingName.value = file.name
  }

  const frame = ref<HTMLIFrameElement>()
  const previewUrl = import.meta.env.BASE_URL + 'client-preview/index.html'
  const previewStatus = ref<'loading' | 'ready' | 'failed'>('loading')
  const attempt = ref(0)
  let readyTimer: number | undefined
  function loadPreview() {
    previewStatus.value = 'loading'
    attempt.value++
    window.clearTimeout(readyTimer)
    readyTimer = window.setTimeout(() => {
      previewStatus.value = 'failed'
    }, 15000)
  }
  const videoUrl = ref('')
  let disposed = false
  function syncPreview() {
    if (!guide.value) return
    frame.value?.contentWindow?.postMessage(
      {
        type: 'museum-guide-preview',
        mode: mode.value,
        replyLocale: replyLocale.value,
        turn: textTurn.value ? { ...textTurn.value } : undefined,
        guide: {
          name: guide.value.name,
          avatar: new URL(guide.value.avatar, document.baseURI).href,
          video: videoUrl.value
        }
      },
      location.origin
    )
  }
  function previewReady(event: MessageEvent) {
    if (
      event.origin === location.origin &&
      event.source === frame.value?.contentWindow &&
      event.data?.type === 'museum-guide-preview-ready'
    ) {
      window.clearTimeout(readyTimer)
      previewStatus.value = 'ready'
      syncPreview()
    }
  }
  watch(
    mode,
    () => {
      textTurn.value = undefined
      clearRecording()
    },
    { flush: 'sync' }
  )
  watch(
    [mode, replyLocale, textTurn, () => guide.value?.name, () => guide.value?.avatar, videoUrl],
    syncPreview
  )
  onMounted(async () => {
    if (controls.value && controls.value.parentElement!.clientWidth < 640)
      controls.value.open = false
    window.addEventListener('message', previewReady)
    loadPreview()
    const groups = await accessActionGroups(props.guideId).catch(() => [])
    const idle = groups.find((group) => group.id === 'idle')?.videos[0]
    if (idle && !disposed) videoUrl.value = new URL(actionVideoUrl(idle), document.baseURI).href
  })
  onBeforeUnmount(() => {
    disposed = true
    window.clearTimeout(readyTimer)
    clearRecording()
    window.removeEventListener('message', previewReady)
    if (videoUrl.value.startsWith('blob:')) URL.revokeObjectURL(videoUrl.value)
  })
</script>
<style scoped>
  .mode-panel {
    position: absolute;
    inset-block-start: var(--panel-inset);
    inset-inline-end: var(--panel-inset);
    box-sizing: border-box;
    padding: 9px 14px;
    color: var(--el-text-color-primary);
    background: var(--el-bg-color-overlay);
    border: 1px solid var(--el-border-color-light);
    border-radius: var(--guide-card-radius, 12px);
    box-shadow: 0 6px 22px rgb(24 39 65 / 12%);
    transform-origin: top right;
  }

  .mode-panel[open] {
    width: 432px;
    padding: 14px 18px 16px;
  }

  .mode-panel summary {
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
    min-height: 24px;
    font-size: 16px;
    font-weight: 600;
    list-style: none;
    cursor: pointer;
  }

  .mode-panel[open] summary {
    padding-bottom: 10px;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  .mode-panel summary::-webkit-details-marker {
    display: none;
  }

  .mode-panel summary:focus-visible {
    outline: 2px solid var(--el-color-primary);
    outline-offset: 3px;
  }

  .chevron {
    font-size: 14px;
    color: var(--el-text-color-secondary);
  }

  .mode-panel[open] .chevron {
    transform: rotate(180deg);
  }

  .reply-row,
  .reply-voice {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    align-items: center;
    justify-content: space-between;
  }

  .reply-row {
    padding-top: 10px;
  }

  .language-switch {
    gap: 10px;
  }

  .language-switch :deep(.el-radio) {
    margin: 0;
  }

  .language-switch :deep(.el-radio__label) {
    padding-left: 4px;
  }

  .reply-voice {
    min-height: 26px;
  }

  .voice-value {
    display: inline-flex;
    gap: 7px;
    align-items: center;
    min-width: 0;
    max-width: 70%;
    font-size: 13px;
  }

  .voice-value span[title] {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .voice-value .voice-symbol {
    width: 20px;
    height: 20px;
  }

  .unbound-voice,
  .mode-content > p {
    font-size: 13px;
    line-height: 1.6;
    color: var(--el-text-color-secondary);
  }

  .field-label {
    font-size: var(--guide-label-size, 14px);
    font-weight: 600;
    line-height: 1.5;
    color: var(--el-text-color-primary);
  }

  .mode-heading {
    margin-block: 14px 8px;
  }

  .mode-switch {
    --el-segmented-item-selected-bg-color: var(--el-bg-color);
    --el-segmented-item-selected-color: var(--el-color-primary);
    --el-border-radius-base: 8px;
    --el-segmented-padding: 3px;

    min-height: 48px;
    font-size: 12px;
  }

  .mode-switch :deep(.el-segmented__item) {
    padding-inline: 2px;
  }

  .mode-switch :deep(.el-segmented__item-selected) {
    box-shadow: 0 1px 4px rgb(24 39 65 / 12%);
  }

  .mode-panel :deep(.is-focus-visible::before) {
    outline-color: var(--el-color-primary);
  }

  .mode-label {
    display: grid;
    gap: 4px;
    place-items: center;
    line-height: 1.3;
  }

  .mode-label .el-icon {
    font-size: 16px;
  }

  .mode-content {
    position: relative;
    margin-top: 12px;
  }

  /* The text form sizes the shared space even while another mode is visible. */
  .text-entry[inert] {
    visibility: hidden;
  }

  .mode-content > :not(.text-entry) {
    position: absolute;
    inset: 0;
  }

  .text-entry,
  .recording {
    display: grid;
    gap: 8px;
    min-width: 0;
  }

  .text-entry button {
    justify-self: end;
  }

  .text-entry h3 {
    margin: 0;
  }

  .mode-panel :deep(.el-textarea__inner) {
    box-sizing: border-box;
    height: 148px;
    padding: 10px 12px 24px;
    font-size: 14px;
    line-height: 22px;
  }

  .recording {
    grid-template-columns: minmax(0, 1fr);
    place-content: center;
    justify-items: center;
    text-align: center;
  }

  .recording-name {
    max-width: 100%;
    overflow: hidden;
    font-size: 13px;
    color: var(--el-text-color-regular);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .recording audio {
    width: 100%;
  }

  .recording [role='alert'] {
    font-size: 13px;
    color: var(--el-color-danger);
  }

  .mode-content > p {
    margin: 0;
  }

  .preview-stage {
    --panel-inset: clamp(6px, 1.2vw, 18px);

    position: relative;
    container: kiosk-stage / inline-size;
    box-sizing: border-box;
    width: min(100cqw, calc(100cqh * 16 / 9));
    aspect-ratio: 16 / 9;
    padding: var(--panel-inset);
    overflow: clip;
    background: #fff url('@/assets/images/digital-human/hologram-cabin.webp') center / cover
      no-repeat;
    border-radius: 10px;
  }

  .client-screen {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    visibility: hidden;
    border: 0;
  }

  .client-screen.ready {
    visibility: visible;
  }

  .preview-status {
    position: absolute;
    inset: 0;
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: center;
  }

  @container kiosk-stage (max-width: 460px) {
    .mode-panel[open] {
      padding: 10px 12px;
    }

    .mode-panel[open] summary {
      padding-bottom: 6px;
    }

    .mode-heading {
      margin-top: 8px;
    }

    .mode-switch {
      min-height: 32px;
    }

    .mode-label {
      display: flex;
      justify-content: center;
    }

    .mode-label .el-icon {
      font-size: 14px;
    }
  }
</style>
