<template>
  <div class="voice-settings">
    <div class="voice-profile">
      <ElIcon><Microphone /></ElIcon>
      <div
        ><span>当前音色</span
        ><strong>{{ speech ? speech.voiceName || '请选择音色' : voice }}</strong></div
      >
    </div>
    <ElForm label-position="top" @submit.prevent>
      <ElFormItem v-if="!auditionOnly" label="语音合成模型（TTS）">
        <ElSelect
          :model-value="speech?.modelId"
          placeholder="选择模型"
          clearable
          @update:model-value="changeModel"
        >
          <ElOption v-for="item in models" :key="item.id" :label="item.name" :value="item.id" />
        </ElSelect>
      </ElFormItem>
      <template v-if="speech && !auditionOnly">
        <ElFormItem label="音色">
          <ElButton :disabled="!model" @click="openPicker">选择音色</ElButton>
          <div v-if="catalogError" role="alert"
            >{{ catalogError }}
            <ElButton link type="primary" @click="loadCatalog">重试</ElButton></div
          >
        </ElFormItem>
        <ElFormItem label="默认语种">
          <ElSelect v-model="speech.language" :disabled="!selectedVoice">
            <ElOption
              v-for="item in languages"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </ElFormItem>
      </template>
      <ElFormItem v-if="!auditionOnly" label="讲解语速">
        <div class="rate-control">
          <ElSlider
            :model-value="rate"
            :min="0.5"
            :max="1.5"
            :step="0.1"
            aria-label="讲解语速滑块"
            @update:model-value="setRate"
          />
          <ElInputNumber
            :model-value="rate"
            :min="0.5"
            :max="1.5"
            :step="0.1"
            :precision="1"
            :value-on-clear="rate"
            controls-position="right"
            aria-label="讲解语速"
            @change="setRate"
          />
        </div>
      </ElFormItem>
      <div class="sample-heading"><h3>讲解试听</h3></div>
      <div class="samples" role="group" aria-label="选择讲解示例">
        <button
          v-for="sample in samples"
          :key="sample.file"
          type="button"
          :aria-pressed="sample === currentSample"
          @click="script = sample.text"
          >{{ sample.label }}</button
        >
      </div>
      <ElInput
        v-model="script"
        type="textarea"
        :rows="4"
        :maxlength="speech ? 200 : 300"
        show-word-limit
        aria-label="试听文案"
        placeholder="输入想试听的讲解词"
      />
      <div class="listen">
        <ElButton
          type="primary"
          :icon="playing ? VideoPause : Headset"
          :disabled="!canPlay"
          @click="playing ? stop() : listen()"
          >{{ playing ? '停止试听' : speech ? '试听音色' : '试听语速' }}</ElButton
        >
        <small role="status">{{ feedback || sourceLabel }}</small>
      </div>
    </ElForm>
    <VoiceList
      v-if="pickerOpen && model && speech"
      :key="model.id"
      :model="model"
      :state="{ catalog, loading, error: catalogError }"
      :picker="{ voiceId: speech.voiceId, language: speech.language, text: script, rate }"
      @select="changeVoice"
      @refresh="loadCatalog"
      @close="pickerOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
  import { computed, onBeforeUnmount, onDeactivated, onMounted, ref, shallowRef, watch } from 'vue'
  import { Headset, Microphone, VideoPause } from '@element-plus/icons-vue'
  import { aiState } from '../../shared/ai-store'
  import { guideConfiguration } from '../../shared/scene-store'
  import { fetchModelVoices, generateVoicePreview, type VoiceCatalog } from '@/api/ai-models'
  import VoiceList from '../../llm/components/voice-list.vue'

  const props = defineProps<{
    guideId: string
    voice: string
    rate: number
    auditionOnly?: boolean
  }>()
  const config = computed(() => guideConfiguration(props.guideId))
  const speech = computed(() => config.value.speech)
  const models = computed(() =>
    aiState.models.filter((m) => m.purpose === 'tts' && m.status === 'enabled')
  )
  const model = computed(() => models.value.find((m) => m.id === speech.value?.modelId))
  const catalog = shallowRef<VoiceCatalog>()
  const pickerOpen = ref(false)
  function openPicker() {
    stop()
    pickerOpen.value = true
  }
  const loading = ref(false)
  const catalogError = ref('')
  let catalogRequest = 0
  const selectedVoice = computed(() =>
    catalog.value?.voices.find((v) => v.id === speech.value?.voiceId)
  )
  const languages = computed(
    () =>
      selectedVoice.value?.previewLanguages ?? [
        { label: '中文（普通话）', value: 'Chinese' },
        { label: '中文 (粤语)', value: 'Chinese,Yue' },
        { label: '英语', value: 'English' }
      ]
  )
  function changeModel(id?: number) {
    if (id) config.value.speech = { modelId: id, voiceId: '', voiceName: '', language: '' }
    else delete config.value.speech
  }
  function changeVoice(id: string) {
    const draft = speech.value
    const item = catalog.value?.voices.find((v) => v.id === id)
    if (!draft || !item) return
    draft.voiceId = item.id
    draft.voiceName = item.name
    if (!languages.value.some((l) => l.value === draft.language))
      draft.language = languages.value[0].value
  }
  async function loadCatalog() {
    const sequence = ++catalogRequest
    catalog.value = undefined
    catalogError.value = ''
    loading.value = false
    if (!model.value) {
      if (speech.value) catalogError.value = '模型已停用或移除，请重新选择。'
      return
    }
    loading.value = true
    try {
      const data = await fetchModelVoices(model.value)
      if (sequence !== catalogRequest || !speech.value) return
      catalog.value = data
      if (selectedVoice.value) changeVoice(selectedVoice.value.id)
      else {
        Object.assign(speech.value, { voiceId: '', voiceName: '', language: '' })
        if (data.defaultVoiceId) changeVoice(data.defaultVoiceId)
      }
    } catch (error) {
      if (sequence === catalogRequest)
        catalogError.value = error instanceof Error ? error.message : '音色加载失败'
    } finally {
      if (sequence === catalogRequest) loading.value = false
    }
  }
  const emit = defineEmits<{ changeRate: [rate: number] }>()
  const samples = [
    {
      label: '展厅迎宾',
      file: 'welcome.wav',
      text: '欢迎来到数字博物馆。请随我走进展厅，一起发现文物背后的故事。'
    },
    {
      label: '展品导览',
      file: 'exhibit.wav',
      text: '请看这件展品。沿着器身的纹饰，我们可以观察古人如何将日常生活融入工艺。'
    }
  ]
  const script = ref(samples[0].text)
  const currentSample = computed(() =>
    samples.find((sample) => sample.text === script.value.trim())
  )
  const nativeVoice = shallowRef<SpeechSynthesisVoice>()
  const synth = window.speechSynthesis
  const playing = ref(false)
  const feedback = ref('')
  const sourceLabel = computed(() =>
    speech.value
      ? ''
      : currentSample.value
        ? '标准普通话示例录音'
        : nativeVoice.value
          ? '使用本机中文语音朗读'
          : '此设备缺少本地中文语音，可试听上方两个示例'
  )
  const canPlay = computed(
    () =>
      !!script.value.trim() &&
      (speech.value
        ? !!(
            model.value &&
            (props.auditionOnly
              ? speech.value.voiceId && speech.value.language
              : selectedVoice.value) &&
            script.value.length <= 200
          )
        : !!(currentSample.value || nativeVoice.value))
  )
  let audio: HTMLAudioElement | undefined
  let request: AbortController | undefined
  let audioUrl = ''
  let utterance: SpeechSynthesisUtterance | undefined

  function updateVoices() {
    const voices = synth?.getVoices().filter((voice) => voice.localService) ?? []
    nativeVoice.value =
      voices.find((voice) => /^zh[-_]CN/i.test(voice.lang)) ??
      voices.find((voice) => /^zh\b/i.test(voice.lang))
  }
  function setRate(value: number | number[] | undefined) {
    if (typeof value === 'number' && Number.isFinite(value)) emit('changeRate', value)
  }
  function stop() {
    request?.abort()
    request = undefined
    if (audio) {
      audio.onended = audio.onerror = null
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      audio = undefined
    }
    if (utterance) {
      utterance.onend = utterance.onerror = null
      synth.cancel()
      utterance = undefined
    }
    if (audioUrl) URL.revokeObjectURL(audioUrl)
    audioUrl = ''
    playing.value = false
    feedback.value = ''
  }
  function playbackError() {
    stop()
    feedback.value = '播放失败，请重新试听'
  }
  async function listen() {
    stop()
    if (speech.value && model.value) {
      const current = new AbortController()
      request = current
      playing.value = true
      feedback.value = '正在生成语音…'
      try {
        const blob = await generateVoicePreview(
          model.value,
          speech.value.voiceId,
          script.value.trim(),
          speech.value.language,
          current.signal
        )
        if (current.signal.aborted) return
        audioUrl = URL.createObjectURL(blob)
        audio = new Audio(audioUrl)
        audio.playbackRate = props.rate
        audio.onended = stop
        audio.onerror = playbackError
        feedback.value = ''
        await audio.play()
      } catch (error) {
        if (!current.signal.aborted) {
          stop()
          feedback.value = error instanceof Error ? error.message : '试听失败'
        }
      }
      return
    }
    const sample = currentSample.value
    if (sample) {
      const recording = new Audio(import.meta.env.BASE_URL + 'digital-human/voice/' + sample.file)
      audio = recording
      recording.playbackRate = props.rate
      recording.onended = stop
      recording.onerror = playbackError
      playing.value = true
      try {
        await recording.play()
      } catch {
        if (audio === recording) playbackError()
      }
    } else if (nativeVoice.value && script.value.trim()) {
      utterance = new SpeechSynthesisUtterance(script.value.trim())
      utterance.voice = nativeVoice.value
      utterance.lang = nativeVoice.value.lang
      utterance.rate = props.rate
      utterance.onend = stop
      utterance.onerror = playbackError
      playing.value = true
      synth.speak(utterance)
    }
  }
  watch(script, stop, { flush: 'sync' })
  watch(
    [
      model,
      () => model.value?.model,
      () => model.value?.baseUrl,
      () => model.value?.credentialToken
    ],
    () => {
      if (!props.auditionOnly) void loadCatalog()
    },
    { immediate: true }
  )
  watch(
    [() => speech.value?.modelId, () => speech.value?.voiceId, () => speech.value?.language],
    stop,
    { flush: 'sync' }
  )
  watch(
    () => props.rate,
    (rate) => {
      if (audio) audio.playbackRate = rate
      if (utterance) stop()
    }
  )
  onMounted(() => {
    updateVoices()
    synth?.addEventListener('voiceschanged', updateVoices)
  })
  onDeactivated(() => {
    pickerOpen.value = false
    stop()
  })
  onBeforeUnmount(() => {
    catalogRequest++
    stop()
    synth?.removeEventListener('voiceschanged', updateVoices)
  })
</script>

<style scoped>
  .voice-profile,
  .rate-control,
  .samples,
  .listen {
    display: flex;
    gap: 10px;
    align-items: center;
  }

  .voice-profile {
    gap: 12px;
    padding: 16px;
    margin: 18px 0 22px;
    background: var(--el-color-primary-light-9);
    border-radius: 12px;
  }

  .voice-profile .el-icon {
    box-sizing: content-box;
    padding: 11px;
    font-size: 20px;
    color: var(--el-color-primary);
    background: var(--el-bg-color);
    border-radius: 50%;
  }

  .voice-profile span,
  .voice-profile strong {
    display: block;
  }

  .voice-profile span,
  .listen small {
    font-size: 12px;
    color: var(--el-text-color-regular);
  }

  .voice-profile strong {
    margin-top: 3px;
    font-size: 17px;
  }

  .rate-control {
    gap: 18px;
    width: 100%;
    padding-left: 8px;
  }

  .rate-control .el-input-number {
    flex: none;
    width: 88px;
  }

  .sample-heading {
    padding-top: 16px;
    margin-top: 20px;
    border-top: 1px solid var(--el-border-color-lighter);
  }

  h3 {
    margin: 0;
    font-size: 16px;
  }

  .samples {
    flex-wrap: wrap;
    gap: 7px;
    margin: 12px 0;
  }

  .samples button {
    padding: 5px 11px;
    font: inherit;
    font-size: 13px;
    color: var(--el-text-color-regular);
    cursor: pointer;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color);
    border-radius: 20px;
  }

  .samples button[aria-pressed='true'] {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border-color: var(--el-color-primary-light-5);
  }

  .listen {
    flex-wrap: wrap;
    margin-top: 14px;
  }
</style>
