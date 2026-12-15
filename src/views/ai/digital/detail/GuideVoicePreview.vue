<template>
  <ElForm
    label-position="top"
    class="voice-settings"
    :class="{ embedded: auditionOnly }"
    @submit.prevent
  >
    <ElFormItem v-if="!auditionOnly" :label="uiText('语音合成模型（TTS）')">
      <ElSelect
        :model-value="speech?.modelId"
        :placeholder="uiText('选择模型')"
        clearable
        @update:model-value="changeModel"
      >
        <ElOption v-for="item in models" :key="item.id" :label="item.name" :value="item.id" />
      </ElSelect>
    </ElFormItem>
    <p v-if="catalogError" role="alert"
      >{{ catalogError }}
      <ElButton v-if="model" link type="primary" @click="loadCatalog">{{
        uiText('重试')
      }}</ElButton></p
    >
    <template v-if="speech && model">
      <template v-if="!auditionOnly">
        <ElFormItem :label="uiText('分语种音色')">
          <div class="bindings">
            <button
              v-for="lang in languages"
              :key="lang.value"
              type="button"
              class="binding"
              :disabled="!catalog"
              :aria-label="
                uiText(
                  '{0}，{1}',
                  uiText(lang.label),
                  bindings[lang.value]?.voiceName || uiText('选择音色')
                )
              "
              @click="openPicker(lang)"
            >
              <span class="binding-avatar" aria-hidden="true">
                <VoiceAvatar
                  v-if="bindings[lang.value]?.voiceId"
                  :age="bindings[lang.value].age"
                  :gender="bindings[lang.value].gender"
                />
                <ElIcon v-else><Microphone /></ElIcon>
              </span>
              <span class="binding-copy">
                <span class="binding-language">{{ uiText(lang.shortLabel) }}</span>
                <strong>{{
                  bindings[lang.value]?.voiceName ||
                  (loading ? uiText('加载中…') : uiText('选择音色'))
                }}</strong>
              </span>
              <ElIcon class="binding-arrow" aria-hidden="true"><ArrowRight /></ElIcon>
            </button>
          </div>
        </ElFormItem>
        <ElFormItem :label="uiText('默认回复语种')">
          <ElRadioGroup
            :model-value="speech.language || 'Chinese'"
            :aria-label="uiText('默认回复语种')"
            @update:model-value="setDefault(String($event))"
          >
            <ElRadio v-for="lang in languages" :key="lang.value" :value="lang.value">{{
              uiText(lang.shortLabel)
            }}</ElRadio>
          </ElRadioGroup>
          <small v-if="!speech.voiceId">{{ uiText('请为默认回复语种选择音色。') }}</small>
        </ElFormItem>
        <div class="tuning">
          <div v-for="control in controls" :key="control.key" class="control">
            <div class="control-heading"
              ><span>{{ control.label }}</span
              ><output>{{ tuning[control.key] }}{{ control.unit }}</output></div
            >
            <ElSlider
              :model-value="tuning[control.key]"
              :min="control.min"
              :max="control.max"
              :step="control.step"
              :aria-label="control.label"
              @update:model-value="setControl(control.key, $event)"
            />
          </div>
        </div>
      </template>
      <section
        class="audition"
        :class="{ compact: auditionOnly }"
        :aria-label="auditionOnly ? uiText('合成讲解') : uiText('音色试听')"
      >
        <div class="audition-heading">
          <h3>{{ auditionOnly ? uiText('讲解稿') : uiText('音色试听') }}</h3>
          <p
            v-if="auditionOnly && feedback"
            class="audition-feedback"
            role="status"
            :title="feedback"
            >{{ feedback }}</p
          >
          <ElSelect
            v-if="!auditionOnly && configured.length && (configured.length > 1 || !currentVoice)"
            v-model="previewLanguage"
            size="small"
            :aria-label="uiText('试听语种')"
          >
            <ElOption
              v-for="lang in configured"
              :key="lang.value"
              :label="uiText(lang.label)"
              :value="lang.value"
            />
          </ElSelect>
        </div>
        <ElInput
          v-model="previewText"
          class="audition-text"
          type="textarea"
          :rows="auditionOnly ? 6 : 3"
          :maxlength="maxTextLength"
          show-word-limit
          resize="none"
          :placeholder="auditionOnly ? uiText('输入讲解稿') : uiText('输入想试听的文字')"
          :aria-label="auditionOnly ? uiText('讲解稿') : uiText('试听文本')"
        />
        <div class="audition-controls">
          <div class="listen">
            <ElButton
              type="primary"
              :icon="Headset"
              :loading="generating"
              :disabled="!canGenerate"
              @click="generate"
              >{{ auditionOnly ? uiText('生成讲解') : uiText('生成试听') }}</ElButton
            >
            <span v-if="currentVoice && !auditionOnly" class="listening-voice">
              <VoiceAvatar :age="currentVoice.age" :gender="currentVoice.gender" />
              {{ currentVoice.voiceName }}
            </span>
            <span v-else-if="!currentVoice">{{
              auditionOnly ? uiText('请先在「音色」中配置该语种的音色') : uiText('请先选择音色')
            }}</span>
            <span class="meter" :class="{ playing }" aria-hidden="true"
              ><i v-for="n in 5" :key="n"
            /></span>
          </div>
          <audio
            v-if="audioUrl"
            ref="player"
            :src="audioUrl"
            controls
            :aria-label="uiText('试听语音播放器')"
            @playing="playing = true"
            @pause="playing = false"
            @waiting="playing = false"
            @seeking="playing = false"
            @ended="playing = false"
            @error="playbackError"
          />
        </div>
        <p v-if="!auditionOnly && feedback" role="status">{{ feedback }}</p>
      </section>
    </template>
    <VoiceList
      v-if="pickerLanguage && model"
      :key="model.id + pickerLanguage.value"
      :model="model"
      :state="{ catalog, loading, error: catalogError }"
      :picker="{
        voiceId: bindings[pickerLanguage.value]?.voiceId,
        language: pickerLanguage.value,
        label: pickerLanguage.label,
        text: textFor(pickerLanguage.value),
        tuning
      }"
      @select="chooseVoice"
      @refresh="loadCatalog"
      @close="pickerLanguage = undefined"
    />
  </ElForm>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { ArrowRight, Headset, Microphone } from '@element-plus/icons-vue'
  import { aiState } from '../../shared/ai-store'
  import {
    guideConfiguration,
    guideReplyLanguages as languages,
    guideVoiceBindings,
    type GuideVoiceBinding
  } from '../../shared/scene-store'
  import {
    fetchModelVoices,
    generateVoicePreview,
    type ModelVoice,
    type VoiceCatalog
  } from '@/api/ai-models'
  import VoiceAvatar from '@/guide-sdk/VoiceAvatar.vue'
  import VoiceList from '../../llm/components/voice-list.vue'

  const props = withDefaults(
    defineProps<{
      guideId: string
      name: string
      rate: number
      auditionOnly?: boolean
      maxTextLength?: number
      replyLanguage?: string
    }>(),
    { maxTextLength: 200 }
  )
  const emit = defineEmits<{ changeRate: [rate: number] }>()
  const config = computed(() => guideConfiguration(props.guideId))
  const speech = computed(() => config.value.speech)
  const models = computed(() =>
    aiState.models.filter((m) => m.purpose === 'tts' && m.status === 'enabled')
  )
  const model = computed(() => models.value.find((m) => m.id === speech.value?.modelId))
  function voiceBinding(voice: ModelVoice): GuideVoiceBinding {
    return { voiceId: voice.id, voiceName: voice.name, age: voice.age, gender: voice.gender }
  }
  const bindings = computed(() => guideVoiceBindings(speech.value))
  const configured = computed(() => languages.filter((lang) => bindings.value[lang.value]?.voiceId))
  const pickerLanguage = ref<(typeof languages)[number]>()
  function openPicker(lang: (typeof languages)[number]) {
    stop()
    pickerLanguage.value = lang
  }
  const previewLanguage = ref('Chinese')
  const currentVoice = computed(() => bindings.value[previewLanguage.value])
  const catalog = shallowRef<VoiceCatalog>()
  const loading = ref(false)
  const catalogError = ref('')
  let catalogRequest = 0

  function changeModel(id?: number) {
    if (id === speech.value?.modelId) return
    if (id)
      config.value.speech = {
        modelId: id,
        voiceId: '',
        voiceName: '',
        language: 'Chinese',
        pitch: speech.value?.pitch ?? 0,
        volume: speech.value?.volume ?? 1,
        voicesByLanguage: {}
      }
    else delete config.value.speech
  }
  function setDefault(language: string) {
    if (!speech.value) return
    const voicesByLanguage = bindings.value
    const voice = voicesByLanguage[language]
    Object.assign(speech.value, {
      language,
      voicesByLanguage,
      voiceId: voice?.voiceId || '',
      voiceName: voice?.voiceName || ''
    })
  }
  function chooseVoice(id: string) {
    const lang = pickerLanguage.value
    const voice = catalog.value?.voices.find((v) => v.id === id)
    const draft = speech.value
    if (!lang || !draft || !voice) return
    draft.voicesByLanguage = {
      ...bindings.value,
      [lang.value]: voiceBinding(voice)
    }
    if ((draft.language || 'Chinese') === lang.value) setDefault(lang.value)
    previewLanguage.value = lang.value
  }
  async function loadCatalog() {
    const sequence = ++catalogRequest
    const row = model.value
    catalogError.value = ''
    if (!row) {
      if (speech.value) catalogError.value = uiText('模型已停用或移除，请重新选择。')
      loading.value = false
      return
    }
    loading.value = true
    try {
      const result = await fetchModelVoices(row)
      if (sequence !== catalogRequest || !speech.value || row.id !== speech.value.modelId) return
      catalog.value = result
      const byId = new Map(result.voices.map((voice) => [voice.id, voice]))
      const available: NonNullable<typeof speech.value.voicesByLanguage> = {}
      for (const [language, binding] of Object.entries(bindings.value)) {
        const voice = byId.get(binding.voiceId)
        if (
          voice &&
          (!voice.previewLanguages || voice.previewLanguages.some((l) => l.value === language))
        ) {
          available[language] = voiceBinding(voice)
        }
      }
      const language = speech.value.language
      speech.value.voicesByLanguage = available
      if (available[language]) setDefault(language)
      else Object.assign(speech.value, { voiceId: '', voiceName: '' })
    } catch (error) {
      if (sequence === catalogRequest)
        catalogError.value = error instanceof Error ? error.message : uiText('音色加载失败')
    } finally {
      if (sequence === catalogRequest) loading.value = false
    }
  }

  const controls = [
    { key: 'rate', label: uiText('语速'), min: 0.5, max: 2, step: 0.1, unit: '×' },
    { key: 'pitch', label: uiText('声调'), min: -12, max: 12, step: 1, unit: uiText(' 半音') },
    { key: 'volume', label: uiText('音量'), min: 0.1, max: 2, step: 0.1, unit: '×' }
  ] as const
  const tuning = computed(() => ({
    rate: props.rate,
    pitch: speech.value?.pitch ?? 0,
    volume: speech.value?.volume ?? 1
  }))
  function setControl(key: keyof typeof tuning.value, value: number | number[]) {
    if (typeof value !== 'number') return
    if (key === 'rate') emit('changeRate', value)
    else if (speech.value) speech.value[key] = value
  }
  const editedText = reactive<Record<string, string>>({})
  function textFor(language: string) {
    if (editedText[language] !== undefined) return editedText[language]
    const name = props.name.trim() || '讲解员'
    if (language === 'English')
      return `Welcome to the Digital Museum, I’m ${name}, and I’ll introduce you to the stories behind our exhibits.`
    if (language === 'Chinese,Yue')
      return `你好，欢迎嚟到数字博物馆，我系${name}，等我带你认识展品背后嘅故事啦！`
    return `你好，欢迎来到数字博物馆，我是${name}，我可以带你了解展品背后的故事。`
  }
  const previewText = computed({
    get: () => textFor(previewLanguage.value),
    set: (text: string) => {
      editedText[previewLanguage.value] = text
    }
  })
  const canGenerate = computed(
    () =>
      !!currentVoice.value &&
      !!previewText.value.trim() &&
      previewText.value.length <= props.maxTextLength &&
      (props.auditionOnly ||
        catalog.value?.voices.some((v) => v.id === currentVoice.value?.voiceId))
  )
  const player = ref<HTMLAudioElement>()
  const audioUrl = ref('')
  const feedback = ref('')
  const generating = ref(false)
  const playing = ref(false)
  let request: AbortController | undefined
  function stop() {
    request?.abort()
    request = undefined
    player.value?.pause()
    if (audioUrl.value) URL.revokeObjectURL(audioUrl.value)
    audioUrl.value = ''
    feedback.value = ''
    generating.value = playing.value = false
  }
  function playbackError() {
    if (audioUrl.value) feedback.value = uiText('音频播放失败，请重新生成试听。')
    playing.value = false
  }
  async function generate() {
    if (!model.value || !currentVoice.value || !canGenerate.value || generating.value) return
    stop()
    const active = new AbortController()
    request = active
    generating.value = true
    try {
      const blob = await generateVoicePreview(
        model.value,
        currentVoice.value.voiceId,
        previewText.value.trim(),
        previewLanguage.value,
        active.signal,
        tuning.value
      )
      if (active.signal.aborted) return
      audioUrl.value = URL.createObjectURL(blob)
      await nextTick()
      if (active.signal.aborted) return
      await player.value?.play().catch(() => {
        if (!active.signal.aborted) feedback.value = uiText('语音已生成，点击播放器即可试听。')
      })
    } catch (error) {
      if (!active.signal.aborted)
        feedback.value = error instanceof Error ? error.message : uiText('试听生成失败')
    } finally {
      if (request === active) generating.value = false
    }
  }
  watch(
    () => props.replyLanguage ?? speech.value?.language,
    (value) => {
      previewLanguage.value = value || 'Chinese'
    },
    { immediate: true, flush: 'sync' }
  )
  watch(
    [
      () => props.guideId,
      model,
      () => model.value?.baseUrl,
      () => model.value?.model,
      () => model.value?.credentialToken
    ],
    () => {
      stop()
      pickerLanguage.value = undefined
      catalog.value = undefined
      if (!props.auditionOnly) void loadCatalog()
    },
    { immediate: true }
  )
  watch([currentVoice, previewLanguage, previewText, tuning], stop, { flush: 'sync' })
  onDeactivated(() => {
    pickerLanguage.value = undefined
    stop()
  })
  onBeforeUnmount(() => {
    catalogRequest++
    stop()
  })
</script>

<style scoped>
  .voice-settings {
    display: grid;
    gap: var(--guide-section-gap, 20px);
    min-width: 0;
    margin-top: var(--guide-section-gap, 20px);
    container: guide-voice / inline-size;
  }

  .voice-settings.embedded {
    gap: 0;
    align-content: start;
    margin-top: 0;
  }

  .voice-settings :deep(.el-form-item) {
    min-width: 0;
    margin: 0;
  }

  .voice-settings :deep(.el-form-item__label),
  .control-heading,
  .audition-heading h3 {
    font-size: var(--guide-label-size, 14px);
    font-weight: 600;
    line-height: 1.5;
    color: var(--el-text-color-primary);
  }

  .voice-settings :deep(.el-form-item__label) {
    margin-bottom: 8px;
  }

  .voice-settings small,
  .voice-settings p {
    margin: 0;
    font-size: 13px;
    line-height: 1.6;
    color: var(--el-text-color-secondary);
    overflow-wrap: anywhere;
  }

  .voice-settings small {
    width: 100%;
  }

  .voice-settings [role='alert'] {
    color: var(--el-color-danger);
  }

  .bindings {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    width: 100%;
  }

  .binding {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 10px;
    align-items: center;
    min-width: 0;
    padding: 12px;
    font: inherit;
    line-height: 1.45;
    color: var(--el-text-color-primary);
    text-align: left;
    cursor: pointer;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-light);
    border-radius: var(--guide-card-radius, 12px);
  }

  .binding-avatar,
  .binding-avatar :deep(.voice-symbol) {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
  }

  .binding-avatar {
    color: var(--el-text-color-secondary);
    background: var(--el-fill-color-light);
  }

  .binding-copy {
    display: grid;
    gap: 2px;
    overflow-wrap: anywhere;
  }

  .binding-language,
  .binding-arrow {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .binding-copy strong {
    font-size: var(--guide-label-size, 14px);
    font-weight: 600;
  }

  .binding:hover:enabled,
  .binding:focus-visible {
    background: var(--el-fill-color-extra-light);
    border-color: var(--el-color-primary);
  }

  .binding:disabled {
    cursor: default;
    opacity: 0.65;
  }

  .tuning {
    display: grid;
    padding: 0 16px;
    border: 1px solid var(--el-border-color-light);
    border-radius: var(--guide-card-radius, 12px);
  }

  .control {
    min-width: 0;
    padding: 12px 0 4px;
  }

  .control + .control {
    border-top: 1px solid var(--el-border-color-lighter);
  }

  .control-heading,
  .audition-heading,
  .listen,
  .listening-voice {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .control-heading,
  .audition-heading {
    justify-content: space-between;
  }

  .control :deep(.el-slider) {
    width: auto;
    margin-inline: 8px;
  }

  output {
    padding: 2px 8px;
    font-size: 12px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    color: var(--el-text-color-regular);
    background: var(--el-fill-color-light);
    border-radius: 6px;
  }

  .audition {
    display: grid;
    gap: 10px;
    min-width: 0;
  }

  .audition.compact {
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }

  .compact .audition-heading {
    flex-wrap: nowrap;
  }

  .compact .audition-feedback {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-align: end;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .audition-controls {
    display: grid;
    gap: 10px;
  }

  .compact .audition-controls {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .compact audio {
    flex: 1;
    min-width: 0;
    height: var(--el-component-size, 32px);
  }

  .audition-heading {
    flex-wrap: wrap;
  }

  .audition-heading h3 {
    margin: 0;
  }

  .audition-heading .el-select {
    width: min(140px, 100%);
  }

  .audition:not(.compact) .audition-text :deep(.el-textarea__inner) {
    padding-bottom: 20px;
  }

  .listen {
    flex-wrap: wrap;
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  .listening-voice {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .listening-voice :deep(.voice-symbol) {
    width: 18px;
    height: 18px;
  }

  audio {
    display: block;
    width: 100%;
  }

  @container guide-voice (max-width: 580px) {
    .bindings {
      grid-template-columns: minmax(0, 1fr);
      gap: 8px;
    }
  }

  .meter {
    display: inline-flex;
    gap: 3px;
    align-items: center;
    height: 22px;
    color: var(--el-text-color-placeholder);
  }

  .meter i {
    width: 3px;
    height: 14px;
    background: currentcolor;
    border-radius: 2px;
    transform: scaleY(0.28);
  }

  .meter.playing {
    color: var(--el-color-primary);
  }

  .playing i {
    animation: pulse 0.58s ease-in-out infinite alternate;
  }

  .playing i:nth-child(2n) {
    animation-delay: -0.4s;
  }

  .playing i:nth-child(3n) {
    animation-delay: -0.18s;
  }

  @keyframes pulse {
    from {
      transform: scaleY(0.28);
    }

    to {
      transform: scaleY(1.25);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .playing i {
      transform: scaleY(0.8);
      animation: none;
    }
  }
</style>
