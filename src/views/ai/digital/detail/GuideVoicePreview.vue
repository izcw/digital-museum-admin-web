<template>
  <div class="voice-settings">
    <div class="voice-profile">
      <ElIcon><Microphone /></ElIcon>
      <div
        ><span>当前音色</span><strong>{{ voice }}</strong></div
      >
    </div>
    <ElForm label-position="top" @submit.prevent>
      <ElFormItem label="讲解语速">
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
        maxlength="300"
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
          >{{ playing ? '停止试听' : '试听语速' }}</ElButton
        >
        <small role="status">{{ feedback || sourceLabel }}</small>
      </div>
    </ElForm>
  </div>
</template>

<script setup lang="ts">
  import { computed, onBeforeUnmount, onDeactivated, onMounted, ref, shallowRef, watch } from 'vue'
  import { Headset, Microphone, VideoPause } from '@element-plus/icons-vue'

  const props = defineProps<{ voice: string; rate: number }>()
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
    currentSample.value
      ? '标准普通话示例录音'
      : nativeVoice.value
        ? '使用本机中文语音朗读'
        : '此设备缺少本地中文语音，可试听上方两个示例'
  )
  const canPlay = computed(
    () => !!script.value.trim() && !!(currentSample.value || nativeVoice.value)
  )
  let audio: HTMLAudioElement | undefined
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
    playing.value = false
    feedback.value = ''
  }
  function playbackError() {
    stop()
    feedback.value = '播放失败，请重新试听'
  }
  async function listen() {
    stop()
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
  onDeactivated(stop)
  onBeforeUnmount(() => {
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
