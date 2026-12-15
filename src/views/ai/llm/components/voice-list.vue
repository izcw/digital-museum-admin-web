<template>
  <ElDrawer
    :model-value="true"
    :title="model.name + uiText(' · 音色列表')"
    size="min(900px, 100vw)"
    header-class="voice-library-header"
    body-class="voice-library-body"
    footer-class="voice-library-footer"
    @close="emit('close')"
  >
    <template #header="{ titleId }">
      <div class="library-title">
        <span class="wave-mark" aria-hidden="true"><i /><i /><i /><i /><i /></span>
        <div
          ><h2 :id="titleId">{{ picker ? picker.label + uiText('音色') : uiText('音色列表') }}</h2
          ><span>{{ model.name }}</span></div
        >
      </div>
    </template>
    <section class="filter-panel" :aria-label="uiText('搜索与筛选')">
      <div class="voice-toolbar">
        <ElInput
          v-model="query"
          :prefix-icon="Search"
          :placeholder="uiText('搜索音色名称或 ID')"
          clearable
          :aria-label="uiText('搜索音色')"
        />
        <ElButton
          :class="{ 'filters-open': filtersOpen }"
          :icon="Filter"
          :aria-expanded="filtersOpen"
          @click="filtersOpen = !filtersOpen"
          >{{ uiText('筛选') }}</ElButton
        >
        <ElButton :icon="Refresh" :loading="state.loading" @click="emit('refresh')">{{
          uiText('刷新音色')
        }}</ElButton>
      </div>
      <div v-show="filtersOpen" class="voice-filters">
        <label
          >{{ uiText('语言') }}
          <ElSelect
            v-model="language"
            clearable
            :placeholder="uiText('全部语言')"
            :aria-label="uiText('语言')"
          >
            <ElOption v-for="item in languages" :key="item" :label="uiText(item)" :value="item" />
          </ElSelect>
        </label>
        <label
          >{{ uiText('口音') }}
          <ElSelect
            v-model="accent"
            clearable
            :placeholder="uiText('口音')"
            :no-data-text="uiText('无对应选项')"
            :aria-label="uiText('口音')"
          >
            <ElOption
              v-for="item in accents"
              :key="item.label"
              :label="uiText(item.label)"
              :value="item.label"
            />
          </ElSelect>
        </label>
        <div
          ><span>{{ uiText('性别') }}</span>
          <ElRadioGroup v-model="gender" :aria-label="uiText('性别')" size="small">
            <ElRadioButton v-for="item in ['', '男', '女']" :key="item" :value="item">{{
              uiText(item || '全部')
            }}</ElRadioButton>
          </ElRadioGroup>
        </div>
        <div
          ><span>{{ uiText('年龄') }}</span>
          <div class="age-options" role="group" :aria-label="uiText('年龄')">
            <ElCheckTag
              v-for="item in ageOptions"
              :key="item"
              :checked="ages.includes(item)"
              @change="toggleAge(item)"
              >{{ uiText(item) }}</ElCheckTag
            >
          </div>
        </div>
      </div>
    </section>
    <div v-if="state.catalog" class="list-info">
      <span class="result-count"
        ><strong>{{ rows.length }}</strong>
        {{
          rows.length === allVoices.length
            ? uiText('个音色')
            : ' / ' + allVoices.length + uiText(' 个音色')
        }}</span
      >
      <ElButton
        v-if="query || language || accent || gender || ages.length"
        link
        @click="clearFilters"
        >{{ uiText('清除筛选') }}</ElButton
      >
      <span class="sync-time"
        ><ElIcon aria-hidden="true"><Clock /></ElIcon
        >{{ uiText('上次同步 {0}', formatDateTime(state.catalog.syncedAt)) }}</span
      >
    </div>
    <ElAlert
      v-if="state.error"
      :title="state.error"
      type="warning"
      show-icon
      :closable="false"
      :description="state.catalog ? uiText('当前显示上次成功获取的列表。') : undefined"
    />
    <div v-if="rows.length" class="voice-grid" role="group" :aria-label="uiText('可选音色')">
      <VoiceCard
        v-for="voice in rows"
        :key="voice.id"
        :voice="voice"
        :selected="selectedId === voice.id"
        @select="selectVoice(voice.id)"
      />
    </div>
    <ElEmpty
      v-else-if="!state.error || state.catalog"
      :description="
        state.loading
          ? uiText('正在获取音色…')
          : allVoices.length
            ? uiText('没有匹配的音色')
            : uiText('暂无可用音色')
      "
    />
    <template #footer>
      <section class="preview" :aria-label="uiText('音色试听')">
        <div class="preview-heading">
          <div class="preview-title"
            ><ElIcon aria-hidden="true"><Headset /></ElIcon><h3>{{ uiText('音色试听') }}</h3>
            <span class="current-voice" :title="selected?.name">{{
              selected?.name || uiText('请先选择音色')
            }}</span>
          </div>
          <div class="preview-language">
            <label for="preview-language">{{ uiText('生成语种') }}</label>
            <ElSelect
              id="preview-language"
              v-model="previewLanguage"
              :aria-label="uiText('生成语种')"
            >
              <ElOption
                v-for="item in previewLanguages"
                :key="item.value"
                :label="uiText(item.label)"
                :value="item.value"
              />
            </ElSelect>
          </div>
        </div>
        <div class="preview-controls">
          <ElInput
            id="voice-preview-text"
            v-model="script"
            type="textarea"
            :rows="2"
            :maxlength="200"
            show-word-limit
            resize="none"
            :placeholder="uiText('输入要合成的文字')"
            :aria-label="uiText('试听文本')"
          />
          <ElButton
            type="primary"
            :icon="VideoPlay"
            :loading="generating"
            :disabled="!selected || !script.trim()"
            @click="generate"
            >{{ uiText('生成语音') }}</ElButton
          >
        </div>
        <span v-if="previewError" role="alert" class="preview-error">{{ previewError }}</span>
        <audio
          v-if="audioUrl"
          ref="player"
          :src="audioUrl"
          controls
          :aria-label="uiText('合成语音试听')"
        ></audio>
      </section>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { Clock, Filter, Headset, Refresh, Search, VideoPlay } from '@element-plus/icons-vue'
  import VoiceCard from './voice-card.vue'
  import { ElMessage } from 'element-plus'
  import { generateVoicePreview, type VoiceCatalog } from '@/api/ai-models'
  import { formatDateTime } from '@/utils/date'
  import { languageTags } from '../../shared/ai-store'
  import type { LlmModel } from '../types'

  const props = defineProps<{
    model: LlmModel
    state: { catalog?: VoiceCatalog; loading: boolean; error: string }
    picker?: {
      voiceId?: string
      language: string
      label: string
      text: string
      tuning: { rate: number; pitch: number; volume: number }
    }
  }>()
  const emit = defineEmits<{ close: []; refresh: []; select: [id: string] }>()
  const query = ref('')
  const filtersOpen = ref(true)
  const language = ref(props.picker?.label ?? '')
  const accent = ref('')
  const gender = ref('')
  const ageOptions = ['儿童', '青年', '中年', '老年']
  const ages = ref<string[]>([])
  const selectedId = ref(props.picker?.voiceId || '')
  const script = ref(props.picker?.text ?? '')
  const previewLanguage = ref(props.picker?.language || 'Chinese')
  const audioUrl = ref('')
  const player = ref<HTMLAudioElement>()
  const previewError = ref('')
  const generating = ref(false)
  let request: AbortController | undefined

  const allVoices = computed(() => props.state.catalog?.voices || [])
  const languages = computed(() => {
    const available = new Set(allVoices.value.flatMap((v) => v.languages || []))
    const preferred = languageTags.filter((tag) => available.has(tag))
    return [...preferred, ...[...available].filter((tag) => !languageTags.includes(tag))]
  })
  const accentsByLanguage: Record<string, { label: string; pattern: RegExp }[]> = {
    '中文（普通话）': [
      {
        label: '中国-南方',
        pattern: /中国-南方|南方(?:口音|普通话|小哥)|^南方$|southern mandarin/i
      },
      {
        label: '中国-北方',
        pattern: /中国-北方|北方(?:口音|普通话)|^北方$|northern mandarin/i
      }
    ],
    英语: [
      {
        label: '英语-美音',
        pattern: /^(?:英语-)?美音$|美式(?:口音|英语|发音)|\bamerican(?: accent| english|$)/i
      },
      {
        label: '英语-英音',
        pattern: /^(?:英语-)?英音$|英式(?:口音|英语|发音)|\bbritish(?: accent| english|$)/i
      },
      {
        label: '英语-澳洲口音',
        pattern: /(?:澳洲|澳大利亚)(?:口音|英语)|\baustralian(?: accent| english|$)/i
      },
      {
        label: '英语-印度口音',
        pattern: /印度(?:口音|英语)|\bindian(?: accent| english|$)/i
      }
    ]
  }
  const accents = computed(() => accentsByLanguage[language.value] ?? [])
  watch(language, () => {
    accent.value = ''
  })
  const selected = computed(() => allVoices.value.find((v) => v.id === selectedId.value))
  watch(
    () => props.state.catalog,
    (catalog) => {
      if (!props.picker && catalog?.defaultVoiceId && !selected.value) {
        selectedId.value = catalog.defaultVoiceId
        previewLanguage.value =
          catalog.voices.find((v) => v.id === catalog.defaultVoiceId)?.previewLanguages?.[0]
            ?.value ?? 'Chinese'
      }
    },
    { immediate: true }
  )
  const previewLanguages = computed(
    () =>
      selected.value?.previewLanguages ?? [
        { label: uiText('中文（普通话）'), value: 'Chinese' },
        { label: uiText('中文 (粤语)'), value: 'Chinese,Yue' },
        { label: uiText('英语'), value: 'English' }
      ]
  )
  watch(
    previewLanguages,
    (options) => {
      if (options.length && !options.some((item) => item.value === previewLanguage.value)) {
        previewLanguage.value = options[0].value
      }
    },
    { immediate: true }
  )
  const rows = computed(() => {
    const term = query.value.trim().toLowerCase()
    const accentPattern = accents.value.find((item) => item.label === accent.value)?.pattern
    return allVoices.value.filter(
      (v) =>
        (v.name.toLowerCase().includes(term) || v.id.toLowerCase().includes(term)) &&
        (!language.value || v.languages?.includes(language.value)) &&
        (!accentPattern ||
          [...(v.accents || []), ...(v.tags || []), v.name, v.description].some((text) =>
            accentPattern.test(text)
          )) &&
        (!gender.value || gender.value === v.gender) &&
        (!ages.value.length || ages.value.includes(v.age))
    )
  })
  async function selectVoice(id: string) {
    const picker = props.picker
    const supported = allVoices.value.find((v) => v.id === id)?.previewLanguages
    if (picker && supported && !supported.some((lang) => lang.value === picker.language)) {
      ElMessage.info(uiText('该音色不支持{0}，请选择其他音色。', uiText(picker.label)))
      return
    }
    selectedId.value = id
    if (props.picker) {
      emit('select', id)
      return
    }
    try {
      if (!navigator.clipboard) {
        // LAN HTTP pages can still copy during the card's click or keyboard activation.
        let written = false
        const writeId = (event: ClipboardEvent) => {
          if (!event.clipboardData) return
          event.clipboardData.setData('text/plain', id)
          event.preventDefault()
          written = true
        }
        document.addEventListener('copy', writeId)
        try {
          if (!document.execCommand('copy') || !written) throw new Error('copy')
        } finally {
          document.removeEventListener('copy', writeId)
        }
      } else {
        await navigator.clipboard.writeText(id)
      }
      ElMessage.success({ message: uiText('已复制音色 ID'), grouping: true })
    } catch {
      ElMessage.warning({ message: uiText('音色已选中，浏览器未允许复制 ID。'), grouping: true })
    }
  }

  function toggleAge(value: string) {
    ages.value = ages.value.includes(value)
      ? ages.value.filter((v) => v !== value)
      : [...ages.value, value]
  }
  function clearFilters() {
    query.value = language.value = accent.value = gender.value = ''
    ages.value = []
  }
  function clearPreview() {
    request?.abort()
    request = undefined
    generating.value = false
    previewError.value = ''
    player.value?.pause()
    if (audioUrl.value) URL.revokeObjectURL(audioUrl.value)
    audioUrl.value = ''
  }
  watch([() => selected.value?.id, script, previewLanguage], clearPreview, { flush: 'sync' })
  onBeforeUnmount(clearPreview)
  async function generate() {
    if (generating.value || !selected.value || !script.value.trim()) return
    clearPreview()
    const active = new AbortController()
    request = active
    generating.value = true
    try {
      const audio = await generateVoicePreview(
        props.model,
        selected.value.id,
        script.value.trim(),
        previewLanguage.value,
        active.signal,
        props.picker?.tuning
      )
      if (active.signal.aborted) return
      const url = URL.createObjectURL(audio)
      audioUrl.value = url
      await nextTick()
      if (audioUrl.value === url) {
        void player.value?.play().catch(() => {
          if (audioUrl.value === url) ElMessage.info(uiText('语音已生成，点击播放器即可试听。'))
        })
      }
    } catch (error) {
      if (!active.signal.aborted)
        previewError.value =
          error instanceof Error ? error.message : uiText('语音合成失败，请重试。')
    } finally {
      if (request === active) {
        request = undefined
        generating.value = false
      }
    }
  }
</script>

<style scoped>
  :global(.voice-library-header) {
    padding: 16px 22px;
    margin: 0;
    background: var(--el-bg-color);
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  :global(.voice-library-body) {
    padding: 16px 20px;
    background: var(--el-fill-color-lighter);
    scrollbar-width: thin;
  }

  :global(.voice-library-footer) {
    padding: 12px 20px 16px;
    background: var(--el-bg-color);
    border-top: 1px solid var(--el-border-color-light);
  }

  .library-title,
  .wave-mark,
  .voice-toolbar,
  .voice-filters > *,
  .age-options,
  .list-info,
  .sync-time,
  .preview-heading,
  .preview-title,
  .preview-language,
  .preview-controls {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .library-title {
    gap: 12px;
    min-width: 0;
  }

  .library-title > div {
    min-width: 0;
  }

  .library-title h2,
  .preview h3 {
    margin: 0;
    font-weight: 650;
    color: var(--el-text-color-primary);
  }

  .library-title h2 {
    font-size: 20px;
    line-height: 1.35;
  }

  .library-title > div > span {
    display: block;
    font-size: 12px;
    color: var(--el-text-color-regular);
    overflow-wrap: anywhere;
  }

  .wave-mark {
    flex: none;
    gap: 3px;
    justify-content: center;
    width: 42px;
    height: 42px;
    color: white;
    background: var(--el-color-primary);
    border-radius: 12px;
  }

  .wave-mark i {
    width: 3px;
    height: 8px;
    background: currentcolor;
    border-radius: 3px;
  }

  .wave-mark i:nth-child(2) {
    height: 16px;
  }

  .wave-mark i:nth-child(3) {
    height: 24px;
  }

  .wave-mark i:nth-child(4) {
    height: 13px;
  }

  .filter-panel {
    padding: 12px 14px;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-light);
    border-radius: 12px;
  }

  .voice-toolbar .el-input {
    flex: 1;
    min-width: 0;
  }

  .voice-toolbar .el-button {
    margin: 0;
  }

  .voice-toolbar .filters-open {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border-color: var(--el-color-primary-light-7);
  }

  .voice-filters {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 22px;
    padding-top: 12px;
    margin-top: 12px;
    border-top: 1px solid var(--el-border-color-lighter);
  }

  .voice-filters > *,
  .preview-language {
    min-width: 0;
    font-size: 12px;
    color: var(--el-text-color-regular);
    white-space: nowrap;
  }

  .age-options {
    flex-wrap: wrap;
    gap: 4px;
  }

  .age-options :deep(.el-check-tag) {
    padding: 5px 9px;
    font-size: 12px;
    font-weight: 500;
    border-radius: 6px;
  }

  .list-info {
    flex-wrap: wrap;
    min-height: 28px;
    margin: 12px 2px 8px;
    font-size: 12px;
    color: var(--el-text-color-regular);
  }

  .result-count strong {
    font-size: 16px;
    font-variant-numeric: tabular-nums;
    color: var(--el-text-color-primary);
  }

  .sync-time {
    gap: 5px;
    margin-left: auto;
    color: var(--el-text-color-secondary);
  }

  .voice-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 205px), 1fr));
    gap: 8px;
  }

  .el-alert + .voice-grid {
    margin-top: 8px;
  }

  .preview {
    display: grid;
    gap: 8px;
    text-align: start;
  }

  .preview-heading {
    flex-wrap: wrap;
    justify-content: space-between;
  }

  .preview-title {
    min-width: 0;
  }

  .preview-title .el-icon {
    font-size: 18px;
    color: var(--el-color-primary);
  }

  .preview-title h3 {
    font-size: 15px;
    white-space: nowrap;
  }

  .current-voice {
    max-width: min(240px, 42vw);
    padding-left: 9px;
    overflow: hidden;
    font-size: 12px;
    color: var(--el-text-color-regular);
    text-overflow: ellipsis;
    white-space: nowrap;
    border-left: 1px solid var(--el-border-color);
  }

  .preview-language .el-select {
    width: 126px;
  }

  .preview-controls .el-textarea {
    flex: 1;
    min-width: 0;
  }

  .preview-controls :deep(textarea) {
    max-height: 18vh;
  }

  .preview-controls .el-button {
    border-radius: 8px;
  }

  .preview audio {
    width: 100%;
    height: 36px;
  }

  .preview-error {
    font-size: 13px;
    color: var(--el-color-danger);
  }

  @media (width <= 600px) {
    :global(.voice-library-header),
    :global(.voice-library-footer),
    :global(.voice-library-body) {
      padding: 12px;
    }

    .voice-filters {
      gap: 10px;
    }

    .voice-filters > div {
      grid-column: 1 / -1;
    }

    .voice-toolbar {
      flex-wrap: wrap;
    }

    .voice-toolbar .el-input {
      flex-basis: 100%;
    }

    .sync-time {
      font-size: 11px;
    }

    .filter-panel {
      padding: 10px;
    }

    .preview-language .el-select {
      width: 114px;
    }
  }
</style>
