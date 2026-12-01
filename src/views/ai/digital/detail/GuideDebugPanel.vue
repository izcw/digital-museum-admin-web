<template>
  <section class="debug-panel">
    <iframe ref="frame" class="client-screen" :src="previewUrl" title="一体机数字人交互预览" />
    <p class="preview-note">点击或长按画面中的语音键，体验客户端示例问答。</p>
    <details class="diagnostics">
      <summary>模型连接与音色试听</summary>
      <ElForm label-position="top" @submit.prevent>
        <ElFormItem label="调试场景">
          <ElSelect v-model="sceneId" aria-label="调试场景">
            <ElOption
              v-for="scene in config.scenes"
              :key="scene.id"
              :label="scene.name"
              :value="scene.id"
            />
          </ElSelect>
        </ElFormItem>
      </ElForm>
      <div v-for="item in targets" :key="item.label" class="model-row">
        <div>
          <strong>{{ item.label }}</strong>
          <span>{{ item.model?.name || '未配置' }}</span>
        </div>
        <span v-if="item.model?.status === 'disabled'">已停用</span>
        <template v-else-if="item.model">
          <ElButton size="small" :loading="pending.has(item.model.id)" @click="probe(item.model)"
            >测试连接</ElButton
          >
          <span v-if="results[item.model.id]" role="status">
            {{ connectionLabel(results[item.model.id]) }}
            {{ results[item.model.id].ok ? '' : results[item.model.id].message }}
          </span>
        </template>
      </div>
      <GuideVoicePreview
        v-if="
          guide && tts?.status === 'enabled' && config.speech?.voiceId && config.speech.language
        "
        audition-only
        :guide-id="guideId"
        :voice="guide.voice"
        :rate="guide.rate"
      />
      <p v-else>在「音色」中选好语音合成模型、音色和语种后，即可试听。</p>
    </details>
  </section>
</template>

<script setup lang="ts">
  import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
  import { connectionLabel, testModelConnection, type ConnectionResult } from '@/api/ai-models'
  import type { LlmModel } from '../../llm/types'
  import { aiState } from '../../shared/ai-store'
  import { guideConfiguration, sceneState } from '../../shared/scene-store'
  import GuideVoicePreview from './GuideVoicePreview.vue'
  import { accessActionGroups, actionVideoUrl } from './action-groups'

  const props = defineProps<{ guideId: string }>()
  const guide = computed(() => sceneState.identities.find((item) => item.id === props.guideId))
  const frame = ref<HTMLIFrameElement>()
  const previewUrl = import.meta.env.BASE_URL + 'client-preview/index.html'
  const videoUrl = ref('')
  let disposed = false
  function syncPreview() {
    if (!guide.value) return
    frame.value?.contentWindow?.postMessage(
      {
        type: 'museum-guide-preview',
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
    )
      syncPreview()
  }
  watch([() => guide.value?.name, () => guide.value?.avatar, videoUrl], syncPreview)
  onMounted(async () => {
    window.addEventListener('message', previewReady)
    const groups = await accessActionGroups(props.guideId).catch(() => [])
    const idle = groups.find((group) => group.id === 'idle')?.videos[0]
    if (idle && !disposed) videoUrl.value = new URL(actionVideoUrl(idle), document.baseURI).href
  })
  onBeforeUnmount(() => {
    disposed = true
    window.removeEventListener('message', previewReady)
    if (videoUrl.value.startsWith('blob:')) URL.revokeObjectURL(videoUrl.value)
  })
  const config = computed(() => guideConfiguration(props.guideId))
  const sceneId = ref(config.value.scenes[0]?.id)
  const scene = computed(() => config.value.scenes.find((s) => s.id === sceneId.value))
  const tts = computed(() =>
    aiState.models.find((m) => m.purpose === 'tts' && m.id === config.value.speech?.modelId)
  )
  const targets = computed(() => [
    {
      label: '理解模型',
      model: aiState.models.find((m) => m.purpose === 'chat' && m.id === scene.value?.modelId)
    },
    { label: '语音合成模型', model: tts.value }
  ])
  const pending = reactive(new Set<number>())
  const results = reactive<Record<number, ConnectionResult>>({})
  async function probe(model: LlmModel) {
    if (pending.has(model.id)) return
    pending.add(model.id)
    delete results[model.id]
    try {
      results[model.id] = await testModelConnection(model)
    } finally {
      pending.delete(model.id)
    }
  }
</script>

<style scoped>
  .client-screen {
    display: block;
    width: 100%;
    aspect-ratio: 16 / 9;
    background: #fff url('@/assets/images/digital-human/hologram-cabin.webp') center / cover
      no-repeat;
    border: 0;
    border-radius: 10px;
  }

  .preview-note {
    margin: 8px 0 16px;
    font-size: 13px;
  }

  .diagnostics {
    max-width: 760px;
  }

  summary {
    padding-block: 10px;
    cursor: pointer;
  }

  .el-select {
    max-width: 320px;
  }

  .model-row {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    padding: 14px 0;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  .model-row > div {
    display: grid;
    gap: 4px;
    min-width: min(220px, 100%);
  }

  .model-row span,
  p {
    color: var(--el-text-color-regular);
  }
</style>
