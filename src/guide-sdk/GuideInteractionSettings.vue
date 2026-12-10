<script setup lang="ts">
  import { computed, nextTick, onBeforeUnmount, reactive, ref, useId, watch } from 'vue'
  import VoiceAvatar from './VoiceAvatar.vue'
  import GuideMicrophoneInput from './GuideMicrophoneInput.vue'
  import GuideTurnAnalysis from './GuideTurnAnalysis.vue'
  import type { GuideMode, GuideSettingsAction, GuideSettingsState } from './settings'

  import { narrationGestures, type NarrationCue } from './settings'
  const props = withDefaults(
    defineProps<{
      state: GuideSettingsState
      editNarration?: boolean
      initiallyOpen?: boolean
      visitVersion?: number
    }>(),
    {
      initiallyOpen: true
    }
  )
  const emit = defineEmits<{ action: [action: GuideSettingsAction] }>()
  const languageGroupId = useId()
  const modes: [GuideMode, string][] = [
    ['voice', '语音交互'],
    ['text', '文本问答'],
    ['narration', '合成讲解'],
    ['upload', '上传录音']
  ]
  const languages = [
    ['zh-CN', '普通话'],
    ['yue-HK', '粤语'],
    ['en-US', '英语']
  ]
  const drafts = reactive({ text: '', narration: '' })
  const textMode = computed(() => (props.state.mode === 'narration' ? 'narration' : 'text'))
  const file = ref<File>(),
    durationMs = ref<number>(),
    fileUrl = ref(''),
    picker = ref<HTMLInputElement>()
  const panel = ref<HTMLDetailsElement>()
  const editor = ref<HTMLTextAreaElement>()
  const caption = ref<HTMLElement>()
  async function compose(text: string) {
    if (props.state.busy) return
    if (panel.value) panel.value.open = true
    drafts.text = text.slice(0, 400)
    if (props.state.mode !== 'text') emit('action', { type: 'mode', value: 'text' })
    await nextTick()
    editor.value?.focus({ preventScroll: true })
  }
  defineExpose({ compose })
  watch(
    () => props.state.transcript,
    () => {
      if (caption.value) caption.value.scrollTop = caption.value.scrollHeight
    },
    { flush: 'post' }
  )
  function clearFile() {
    file.value = undefined
    durationMs.value = undefined
    if (fileUrl.value) URL.revokeObjectURL(fileUrl.value)
    fileUrl.value = ''
  }
  function readDuration(event: Event) {
    const audio = event.currentTarget as HTMLAudioElement
    if (audio.currentSrc === fileUrl.value && Number.isFinite(audio.duration))
      durationMs.value = Math.round(audio.duration * 1000)
  }
  function chooseFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement
    const selected = input.files?.[0]
    input.value = ''
    if (!selected) return
    clearFile()
    file.value = selected
    fileUrl.value = URL.createObjectURL(selected)
  }
  const manualCues = ref<NarrationCue[]>([])
  const gesture = ref<NarrationCue['group']>('emphasis')
  watch(
    () => drafts.narration,
    () => {
      manualCues.value = []
    },
    { flush: 'sync' }
  )
  function markText() {
    const start =
      (editor.value?.selectionStart ?? 0) -
      (drafts.narration.length - drafts.narration.trimStart().length)
    if (start < 0 || start >= drafts.narration.trim().length) return
    manualCues.value = [
      ...manualCues.value.filter((c) => c.start !== start),
      { start, group: gesture.value }
    ].sort((a, b) => a.start - b.start)
  }
  function submit() {
    const mode = textMode.value
    const value = drafts[mode].trim()
    if (!value || props.state.busy || value.length > 400) return
    emit('action', {
      type: 'submit',
      mode,
      value,
      ...(mode === 'narration' && manualCues.value.length && { cues: manualCues.value.slice() })
    })
    if (mode === 'text') drafts.text = ''
  }
  function enter(e: KeyboardEvent) {
    if (textMode.value === 'text' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault()
      submit()
    }
  }
  function newVisit() {
    drafts.text = drafts.narration = ''
    clearFile()
    emit('action', { type: 'new' })
  }
  watch(
    () => props.visitVersion,
    () => {
      drafts.text = drafts.narration = ''
      clearFile()
    }
  )
  onBeforeUnmount(() => {
    clearFile()
  })
</script>

<template>
  <details
    ref="panel"
    class="mode-panel"
    :class="{ 'split-cards': !!$slots['turn-detail'] }"
    :open="initiallyOpen !== false"
  >
    <summary class="panel-title"><strong>调试设置</strong></summary>
    <div class="settings-body">
      <div class="question-settings">
        <div class="reply-config">
          <div class="reply-row">
            <strong>回复语种</strong>
            <div class="languages" role="radiogroup" aria-label="回复语种">
              <label v-for="[value, label] in languages" :key="value">
                <input
                  type="radio"
                  :name="languageGroupId"
                  :checked="state.language === value"
                  :disabled="state.busy"
                  @change="emit('action', { type: 'language', value })"
                />
                <span>{{ label }}</span>
              </label>
            </div>
          </div>
          <div class="reply-row">
            <strong>回复音色</strong>
            <span class="voice-name">
              <VoiceAvatar :age="state.voiceAge" :gender="state.voiceGender" aria-hidden="true" />
              {{ state.voiceName || '服务端默认音色' }}
            </span>
          </div>
        </div>

        <section class="mode-settings" aria-label="模式切换">
          <strong class="heading">模式切换</strong>
          <div class="mode-switch" role="group" aria-label="对话模式">
            <button
              v-for="[value, label] in modes"
              :key="value"
              type="button"
              :aria-pressed="value === state.mode"
              :disabled="state.busy"
              @click="emit('action', { type: 'mode', value })"
              >{{ label }}</button
            >
          </div>
          <div class="mode-content">
            <form
              v-if="state.mode === 'text' || state.mode === 'narration'"
              @submit.prevent="submit"
            >
              <label class="editor">
                <span>{{ textMode === 'text' ? '提问内容' : '讲解稿' }}</span>
                <textarea
                  ref="editor"
                  v-model="drafts[textMode]"
                  rows="6"
                  maxlength="400"
                  :aria-label="textMode === 'text' ? '文字提问' : '讲解稿'"
                  :placeholder="textMode === 'text' ? '输入问题，按回车提问' : '输入要朗读的讲解稿'"
                  @keydown.enter="enter"
                ></textarea>
              </label>
              <div v-if="textMode === 'narration' && editNarration">
                <select v-model="gesture" aria-label="讲解稿手势"
                  ><option v-for="(label, key) in narrationGestures" :key="key" :value="key">{{
                    label
                  }}</option></select
                >
                <button
                  type="button"
                  :disabled="!drafts.narration.trim() || state.busy"
                  @click="markText"
                  >在选中文字起点标记</button
                >
                <div v-for="cue in manualCues" :key="cue.start"
                  >{{ drafts.narration.trim().slice(cue.start, cue.start + 10) }} ·
                  {{ narrationGestures[cue.group] }}
                  <button
                    type="button"
                    @click="manualCues = manualCues.filter((c) => c.start !== cue.start)"
                    >移除</button
                  >
                </div>
              </div>
              <div class="editor-footer">
                <small>{{ drafts[textMode].length }} / 400</small>
                <button
                  class="primary"
                  type="submit"
                  :disabled="state.busy || !drafts[textMode].trim()"
                >
                  {{ textMode === 'text' ? '提问' : '生成讲解' }}
                </button>
              </div>
            </form>
            <template v-else-if="state.mode === 'voice'">
              <GuideMicrophoneInput
                :model-value="state.microphoneId || ''"
                :disabled="!!(state.busy || state.recording)"
                :level="state.level || 0"
                :active-label="state.recording ? state.microphoneLabel || '' : ''"
                @update:model-value="(value) => emit('action', { type: 'microphone', value })"
              />
              <p v-if="state.transcript" ref="caption" class="live-caption" role="status">{{
                state.transcript
              }}</p>
            </template>
            <div v-else class="upload-area">
              <input
                ref="picker"
                hidden
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac,.webm"
                @change="chooseFile"
              />
              <button type="button" :disabled="state.busy" @click="picker?.click()">{{
                file ? '更换录音' : '选择录音文件'
              }}</button>
              <span v-if="file" class="filename">{{ file.name }}</span>
              <audio
                v-if="fileUrl"
                :src="fileUrl"
                controls
                preload="metadata"
                aria-label="原始录音"
                @loadedmetadata="readDuration"
              />
              <button
                v-if="file"
                type="button"
                class="primary"
                :disabled="state.busy"
                @click="emit('action', { type: 'upload', file, durationMs })"
                >提交录音提问</button
              >
            </div>
          </div>
        </section>

        <section class="visit-tools" aria-label="当前对话">
          <div class="session-heading"
            ><strong>当前对话</strong>
            <button type="button" :disabled="state.busy" @click="newVisit">新对话</button>
          </div>
          <div class="turn-tools">
            <select
              v-if="state.turns?.length"
              aria-label="本次调试记录"
              :value="state.turnId"
              :disabled="state.busy"
              @change="
                emit('action', {
                  type: 'select',
                  value: ($event.target as HTMLSelectElement).value
                })
              "
            >
              <option v-for="t in state.turns" :key="t.id" :value="t.id">{{ t.label }}</option>
            </select>
            <div class="turn-buttons">
              <button
                v-if="state.canReplay"
                type="button"
                :disabled="state.busy"
                @click="emit('action', { type: 'replay' })"
                >{{ state.replayLabel || '播放回答' }}</button
              >
              <button
                v-if="state.canRetry"
                type="button"
                :disabled="state.busy"
                @click="emit('action', { type: 'retry' })"
                >{{ state.retryLabel || '重试本轮' }}</button
              >
              <button
                v-if="state.canCancel || state.busy || state.recording"
                type="button"
                @click="emit('action', { type: 'cancel' })"
                >取消</button
              >
              <slot name="turn-actions" />
            </div>
          </div>
          <slot name="visitor" />
          <p v-if="state.status" class="status" role="status">{{ state.status }}</p>
          <p v-if="state.error" class="status" role="alert">{{ state.error }}</p>
          <slot />
        </section>
      </div>

      <div class="session-analysis">
        <slot name="turn-detail">
          <GuideTurnAnalysis
            :live="state.liveClock"
            :turn="state.analysisTurn"
            :pending="state.busy || state.recording"
          >
            <slot name="analysis-link" />
          </GuideTurnAnalysis>
        </slot>
      </div>
    </div>
  </details>
</template>

<style scoped>
  .mode-panel {
    --panel-text: var(--el-text-color-primary, #203046);
    --panel-muted: var(--el-text-color-secondary, #5e7085);
    --panel-line: var(--el-border-color-lighter, #dfe7ed);
    --panel-surface: var(--el-bg-color-overlay, #fff);
    --panel-fill: var(--el-fill-color-light, #f3f6f9);
    --panel-accent: var(--el-color-primary, #4168cb);
    --panel-accent-fill: var(--el-color-primary-light-9, #edf2ff);

    position: absolute;
    top: var(--panel-inset, 14px);
    right: var(--panel-inset, 14px);
    z-index: 4;
    box-sizing: border-box;
    width: max-content;
    max-width: calc(100% - 2 * var(--panel-inset, 14px));
    padding: 12px 16px;
    font:
      14px/1.45 system-ui,
      sans-serif;
    color: var(--panel-text);
    text-align: left;
    background: var(--panel-surface);
    border: 1px solid var(--panel-line);
    border-radius: 14px;
    box-shadow:
      0 12px 36px #23385022,
      0 2px 8px #2338500d;
    transform-origin: top right;
  }

  .mode-panel[open] {
    width: 480px;
    padding: 14px 18px;
  }

  .panel-title {
    display: flex;
    gap: 14px;
    align-items: center;
    justify-content: space-between;
    font-size: 16px;
    list-style: none;
    cursor: pointer;
  }

  .panel-title::-webkit-details-marker {
    display: none;
  }

  .panel-title::after {
    width: 7px;
    height: 7px;
    margin: -4px 3px 0;
    content: '';
    border-right: 1.6px solid var(--panel-muted);
    border-bottom: 1.6px solid var(--panel-muted);
    transform: rotate(45deg);
  }

  .mode-panel[open] > .panel-title::after {
    margin-block-start: 4px;
    transform: rotate(225deg);
  }

  .mode-panel[open] > .panel-title {
    padding-bottom: 11px;
    border-bottom: 1px solid var(--panel-line);
  }

  .settings-body,
  .question-settings,
  .session-analysis {
    display: grid;
    gap: 16px;
    align-content: start;
    min-width: 0;
  }

  .settings-body {
    padding-top: 12px;
  }

  .split-cards[open] {
    display: flex;
    flex-direction: column;
    width: 580px;
    height: var(--debug-height);
    background: var(--panel-fill);
    transform: scale(var(--debug-scale, 1));
  }

  .split-cards .question-settings,
  .split-cards .session-analysis {
    padding: 12px;
    background: var(--panel-surface);
    border: 1px solid var(--panel-line);
    border-radius: 10px;
  }

  .split-cards[open]::details-content {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }

  .split-cards .settings-body {
    flex: 1;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 10px;
    align-content: stretch;
    min-height: 0;
  }

  .split-cards .question-settings {
    box-sizing: border-box;
    gap: 14px;
    align-self: start;
    height: 416px;
    padding: 16px;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
  }

  .split-cards .reply-config {
    padding: 10px 12px;
    background: var(--panel-fill);
    border-radius: 8px;
  }

  .split-cards .languages {
    background: var(--panel-surface);
  }

  .split-cards .turn-buttons:empty {
    display: none;
  }

  .split-cards .session-analysis {
    grid-template-rows: minmax(0, 1fr);
    align-content: stretch;
    min-height: 0;
  }

  @container kiosk-stage (max-width: 840px) {
    .mode-panel.split-cards[open] {
      width: 840px;
      max-width: none;
    }

    .split-cards .settings-body {
      grid-template-rows: minmax(0, 1fr);
      grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
    }
  }

  .settings-body strong {
    font-weight: 600;
  }

  .reply-config {
    display: grid;
    gap: 8px;
  }

  .reply-row,
  .turn-tools,
  .editor-footer {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
  }

  .languages {
    display: inline-flex;
    gap: 2px;
    padding: 2px;
    background: var(--panel-fill);
    border-radius: 8px;
  }

  .languages label {
    position: relative;
    cursor: pointer;
  }

  .languages input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    cursor: inherit;
    opacity: 0;
  }

  .languages span {
    display: block;
    padding: 4px 9px;
    color: var(--panel-muted);
    border-radius: 6px;
  }

  .languages input:checked + span {
    color: var(--panel-accent);
    background: var(--panel-surface);
    box-shadow: 0 1px 3px #172b471c;
  }

  .languages input:disabled + span {
    cursor: default;
    opacity: 0.65;
  }

  .voice-name {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .voice-name .voice-symbol {
    width: 17px;
    height: 17px;
  }

  .heading {
    display: block;
    margin-bottom: 6px;
  }

  .mode-switch {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    padding: 3px;
    background: var(--panel-fill);
    border-radius: 9px;
  }

  .mode-panel button,
  .turn-tools select {
    box-sizing: border-box;
    min-height: 30px;
    padding: 3px 10px;
    font: inherit;
    color: inherit;
    cursor: pointer;
    background: var(--panel-surface);
    border: 1px solid var(--panel-line);
    border-radius: 7px;
  }

  .mode-panel button:hover:enabled {
    color: var(--panel-accent);
    border-color: var(--panel-accent);
  }

  .mode-panel button:disabled {
    cursor: default;
    opacity: 0.5;
  }

  .mode-switch button {
    padding: 5px 2px;
    color: var(--panel-muted);
    background: transparent;
    border: 0;
  }

  .mode-switch button[aria-pressed='true'] {
    font-weight: 600;
    color: var(--panel-accent);
    background: var(--panel-surface);
    box-shadow: 0 1px 4px #172b471f;
  }

  .mode-content {
    margin-top: 10px;
  }

  .mode-content form {
    display: grid;
    gap: 6px;
  }

  .editor {
    display: grid;
    gap: 5px;
    font-weight: 550;
  }

  .editor textarea {
    box-sizing: border-box;
    display: block;
    width: 100%;
    height: 142px;
    padding: 9px 11px;
    font-family: inherit;
    font-size: 14px;
    font-weight: 400;
    line-height: 1.5;
    color: var(--panel-text);
    resize: none;
    background: var(--panel-surface);
    border: 1px solid var(--panel-line);
    border-radius: 8px;
  }

  .editor textarea::placeholder {
    color: var(--panel-muted);
  }

  .editor-footer small,
  .filename {
    font-variant-numeric: tabular-nums;
    color: var(--panel-muted);
  }

  .mode-panel button.primary {
    color: white;
    background: var(--panel-accent);
    border-color: transparent;
  }

  .mode-panel button.primary:hover:enabled {
    color: white;
    filter: brightness(0.94);
  }

  .upload-area {
    display: grid;
    gap: 7px;
    align-content: center;
    justify-items: center;
    min-height: 70px;
    padding: 8px;
    border: 1px dashed var(--panel-line);
    border-radius: 8px;
  }

  .upload-area audio {
    width: min(100%, 265px);
    height: 32px;
  }

  .filename,
  .status,
  .live-caption {
    overflow-wrap: anywhere;
  }

  .live-caption {
    max-height: 4.5em;
    margin: 6px 0 0;
    overflow: hidden auto;
    white-space: pre-wrap;
    scrollbar-width: none;
  }

  .live-caption::-webkit-scrollbar {
    display: none;
  }

  .visit-tools {
    padding: 12px;
    border: 1px solid var(--panel-line);
    border-radius: 9px;
  }

  .settings-body :slotted(.visit-controls) {
    box-sizing: border-box;
    padding-top: 8px;
    margin-top: 10px;
    border-top: 1px solid var(--panel-line);
  }

  .turn-tools select {
    flex: 1;
    width: 0;
    min-width: 0;
    padding-inline: 8px;
    text-overflow: ellipsis;
  }

  .session-heading {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
  }

  .turn-tools:has(select),
  .turn-tools:has(button) {
    margin-top: 8px;
  }

  .session-heading button {
    flex-shrink: 0;
    color: var(--panel-accent);
    background: var(--panel-accent-fill);
    border-color: transparent;
  }

  .turn-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }

  .turn-buttons:empty {
    display: none;
  }

  .turn-buttons :slotted(a) {
    margin-inline-start: auto;
    font-size: 13px;
    color: var(--panel-accent);
    text-decoration: none;
  }

  .turn-buttons :slotted(a:hover) {
    text-decoration: underline;
  }

  .status {
    margin: 6px 0 0;
    font-size: 13px;
    color: var(--panel-muted);
  }

  .status[role='alert'] {
    color: var(--el-color-danger, #ad4038);
  }

  .mode-panel :is(button, select, summary, textarea):focus-visible,
  .languages input:focus-visible + span {
    outline: 2px solid var(--panel-accent);
    outline-offset: 2px;
  }

  /* Use the width of short landscape previews before scaling their text down. */
  @container kiosk-stage (max-width: 840px) {
    .mode-panel[open]:has(.turn-analysis[open] .timings) {
      width: 584px;
      max-width: none;
    }

    .mode-panel:has(.turn-analysis[open] .timings) .settings-body {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: start;
    }

    .mode-switch button {
      font-size: 13px;
    }

    .session-analysis :deep(.key-metrics > div) {
      grid-template-columns: 1fr;
      gap: 2px;
    }

    .session-analysis :deep(.key-metrics dd) {
      justify-self: start;
    }
  }
</style>
