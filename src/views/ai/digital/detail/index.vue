<template>
  <div class="guide-detail">
    <template v-if="guide">
      <div class="workspace">
        <nav aria-label="数字人详情菜单">
          <RouterLink
            v-for="item in sections"
            :key="item.key"
            :to="{ query: { ...route.query, section: item.key } }"
            replace
            :class="{ selected: section.key === item.key }"
            :aria-current="section.key === item.key ? 'page' : undefined"
          >
            <ElIcon><component :is="item.icon" /></ElIcon>{{ item.label }}
          </RouterLink>
        </nav>
        <section
          v-if="section.key === 'configuration' || section.key === 'publication'"
          class="management-panel"
        >
          <h2
            ><ElIcon><component :is="section.icon" /></ElIcon>{{ section.label }}</h2
          >
          <GuideConfigurationPanel
            v-if="section.key === 'configuration'"
            :key="guide.id"
            :guide-id="guide.id"
          />
          <GuidePublishing v-else :key="guide.id" :guide-id="guide.id" />
        </section>
        <div v-else class="panel">
          <section class="info">
            <h2
              ><ElIcon><component :is="section.icon" /></ElIcon>{{ section.label }}</h2
            >
            <div
              v-if="section.key === 'appearance'"
              class="appearance-switch"
              role="group"
              aria-label="形象编辑内容"
            >
              <button
                type="button"
                :aria-pressed="appearanceTab === 'profile'"
                @click="appearanceTab = 'profile'"
                >形象资料</button
              >
              <button
                type="button"
                :aria-pressed="appearanceTab === 'actions'"
                @click="appearanceTab = 'actions'"
                >动作编排</button
              >
            </div>
            <GuideIdentityFields v-if="showProfile" :key="guide.id" :guide-id="guide.id" />
            <dl v-if="showProfile">
              <dt>使用范围</dt
              ><dd
                ><ElButton class="scope-control" :icon="Monitor" @click="openScope"
                  >{{ deviceCode ? '指定机器 · ' + deviceCode : '公共可选' }}
                  <ElIcon><ArrowRight /></ElIcon></ElButton
              ></dd>
              <dt>应用场景</dt
              ><dd class="tags"
                ><span v-for="scene in scenes" :key="scene.id">{{ scene.name }}</span></dd
              >
              <template v-if="publication?.version">
                <dt>发布版本</dt
                ><dd
                  >V{{ publication.version }} · {{ publication.scope }}<br />{{
                    publication.publishedAt
                  }}<span v-if="publication.dirty"> · 草稿有更新</span></dd
                >
              </template>
            </dl>
            <GuideVoicePreview
              v-else-if="section.key === 'voice'"
              :key="guide.id"
              :rate="guide.rate"
              :voice="guide.voice"
              @change-rate="changeRate"
            />
            <dl v-else-if="section.key === 'knowledge'">
              <template v-for="scene in scenes" :key="scene.id">
                <dt>{{ scene.name }}</dt>
                <dd class="tags">
                  <span v-for="id in scene.knowledgeIds" :key="id">{{
                    knowledgeNames.get(id) || '知识库已移除'
                  }}</span>
                  <template v-if="!scene.knowledgeIds.length">暂未关联知识库</template>
                </dd>
              </template>
            </dl>
            <GuideActionGroups
              v-if="section.key === 'appearance' && appearanceTab === 'actions'"
              :key="guide.id"
              :guide-id="guide.id"
              :avatar="guide.avatar || defaultAvatar"
              :active-video-id="activeAction?.id"
              :active-group-id="playingGroup?.id"
              @preview="previewClip"
              @sequence="previewGroup"
              @refresh-sequence="playingGroup = $event"
            />
          </section>
          <section class="stage-shell" aria-label="数字人预览">
            <header class="preview-heading">
              <div
                ><ElIcon><Monitor /></ElIcon
                ><strong>{{ activeAction ? '动作预览' : '形象预览' }}</strong></div
              >
              <span>{{ guide.name }}</span>
            </header>
            <div v-if="activeAction" class="stage video-stage">
              <video
                :key="activeAction.url"
                ref="player"
                :src="activeAction.url"
                :aria-label="activeAction.name"
                controls
                playsinline
                @error="playbackFailed = true"
                @ended="advanceSequence"
              />
              <div class="stage-toolbar">
                <span :title="activeAction.name"
                  >{{
                    playingGroup ? clipIndex + 1 + ' / ' + playingGroup.videos.length + ' · ' : ''
                  }}{{ activeAction.name }}</span
                >
                <ElButton size="small" @click="stopAction">返回形象</ElButton>
              </div>
              <span v-if="playbackFailed" class="playback-error" role="status"
                >当前浏览器无法播放此视频</span
              >
            </div>
            <button
              v-else
              class="stage"
              type="button"
              :aria-label="'放大查看' + guide.name + '的全身形象'"
              @click="previewOpen = true"
            >
              <img :src="guide.avatar || defaultAvatar" :alt="guide.name + '的全身形象'" />
              <span class="expand"
                ><ElIcon><ZoomIn /></ElIcon
              ></span>
            </button>
          </section>
        </div>
      </div>
      <ElDialog v-model="scopeOpen" :title="guide.name + ' · 使用范围'" width="min(420px, 92vw)">
        <ElForm label-position="top">
          <ElFormItem label="可选择此形象的机器">
            <ElRadioGroup v-model="scopeMode">
              <ElRadioButton value="public">公共可选</ElRadioButton>
              <ElRadioButton value="device">指定机器</ElRadioButton>
            </ElRadioGroup>
          </ElFormItem>
          <ElFormItem v-if="scopeMode === 'device'" label="设备编号">
            <ElSelect
              v-model="selectedDeviceCode"
              filterable
              allow-create
              default-first-option
              placeholder="选择演示机器，或输入设备编号后回车"
            >
              <ElOption
                v-for="machine in demoMachines"
                :key="machine.code"
                :label="machine.name + ' · ' + machine.code"
                :value="machine.code"
              />
            </ElSelect>
          </ElFormItem>
        </ElForm>
        <template #footer>
          <ElButton @click="scopeOpen = false">取消</ElButton>
          <ElButton
            type="primary"
            :disabled="scopeMode === 'device' && !selectedDeviceCode.trim()"
            @click="saveScope"
            >保存</ElButton
          >
        </template>
      </ElDialog>
      <ElImageViewer
        v-if="previewOpen"
        :url-list="[guide.avatar || defaultAvatar]"
        teleported
        hide-on-click-modal
        @close="previewOpen = false"
      />
    </template>
    <section v-else-if="route.params.id === 'new'" class="new-guide">
      <h2>新增数字人</h2>
      <GuideIdentityFields />
    </section>
    <ElEmpty v-else description="此数字人不存在或已删除" />
  </div>
</template>

<script setup lang="ts">
  import { computed, nextTick, onBeforeUnmount, onDeactivated, ref, shallowRef, watch } from 'vue'
  import { useRoute } from 'vue-router'
  import {
    ArrowRight,
    Collection,
    Microphone,
    Monitor,
    Picture,
    Setting,
    Promotion,
    ZoomIn
  } from '@element-plus/icons-vue'
  import defaultAvatar from '@/assets/images/avatar/avatar1.webp'
  import { sceneState, guideConfiguration } from '../../shared/scene-store'
  import { aiState } from '../../shared/ai-store'
  import GuideActionGroups from './GuideActionGroups.vue'
  import { actionVideoUrl, type ActionGroup, type ActionVideo } from './action-groups'
  import GuideVoicePreview from './GuideVoicePreview.vue'

  import GuideIdentityFields from './GuideIdentityFields.vue'
  import GuideConfigurationPanel from './GuideConfigurationPanel.vue'
  import GuidePublishing from '../../shared/GuidePublishing.vue'

  const route = useRoute()
  defineProps<{
    publication?: {
      scope: string
      version?: number
      publishedAt?: string
      dirty: boolean
    }
  }>()
  const sections = [
    { key: 'appearance', label: '形象', icon: Picture },
    { key: 'voice', label: '声音', icon: Microphone },
    { key: 'knowledge', label: '知识库', icon: Collection },
    { key: 'configuration', label: '独立配置', icon: Setting },
    { key: 'publication', label: '发布与版本', icon: Promotion }
  ]
  const section = computed(
    () => sections.find((item) => item.key === route.query.section) || sections[0]
  )
  const guide = computed(() => sceneState.identities.find((item) => item.id === route.params.id))
  const appearanceTab = ref<'profile' | 'actions'>('profile')
  const showProfile = computed(
    () => section.value.key === 'appearance' && appearanceTab.value === 'profile'
  )
  function changeRate(value: number | undefined) {
    if (guide.value && typeof value === 'number' && Number.isFinite(value)) guide.value.rate = value
  }
  const deviceCode = computed(() => guide.value && sceneState.guideDeviceCodes[guide.value.id])
  const scenes = computed(() => (guide.value ? guideConfiguration(guide.value.id).scenes : []))
  const knowledgeNames = computed(
    () => new Map(aiState.knowledge.map((base) => [base.id, base.name]))
  )
  const previewOpen = ref(false)
  const activeAction = ref<{ id: string; name: string; url: string } | null>(null)
  const player = ref<HTMLVideoElement>()
  const playbackFailed = ref(false)
  const playingGroup = shallowRef<ActionGroup | null>(null)
  const clipIndex = computed(
    () => playingGroup.value?.videos.findIndex((video) => video.id === activeAction.value?.id) ?? -1
  )
  function releaseClip() {
    player.value?.pause()
    const url = activeAction.value?.url
    if (url?.startsWith('blob:')) URL.revokeObjectURL(url)
    activeAction.value = null
    playbackFailed.value = false
  }
  function stopAction() {
    playingGroup.value = null
    releaseClip()
  }
  function previewClip(video: ActionVideo | null) {
    playingGroup.value = null
    void playAction(video)
  }
  function previewGroup(group: ActionGroup) {
    if (!group.videos.length) return
    playingGroup.value = group
    void playAction(group.videos[0])
  }
  function advanceSequence() {
    if (!playingGroup.value || clipIndex.value < 0) return
    const next = playingGroup.value.videos[clipIndex.value + 1]
    if (next) void playAction(next)
    else playingGroup.value = null
  }
  async function playAction(video: ActionVideo | null) {
    if (!video) return stopAction()
    if (activeAction.value?.id !== video.id || playbackFailed.value) {
      releaseClip()
      activeAction.value = { id: video.id, name: video.name, url: actionVideoUrl(video) }
    }
    await nextTick()
    const element = player.value
    if (!element || activeAction.value?.id !== video.id) return
    if (element.readyState > 0) element.currentTime = 0
    const bounds = element.getBoundingClientRect()
    if (bounds.bottom <= 0 || bounds.top >= window.innerHeight)
      element.scrollIntoView({ block: 'nearest' })
    try {
      await element.play()
    } catch {
      // Native controls allow a manual start if autoplay is restricted.
      if (player.value === element && element.error) playbackFailed.value = true
    }
  }
  watch(
    () => guide.value?.id,
    () => {
      appearanceTab.value = 'profile'
    }
  )
  watch([() => guide.value?.id, () => section.value.key, appearanceTab], stopAction, {
    flush: 'sync'
  })
  onDeactivated(stopAction)
  onBeforeUnmount(stopAction)
  const demoMachines = [
    { code: 'DEMO-01', name: '展厅导览机' },
    { code: 'DEMO-02', name: '教室互动机' }
  ]
  const scopeOpen = ref(false)
  const scopeMode = ref<'public' | 'device'>('public')
  const selectedDeviceCode = ref('')
  function openScope() {
    selectedDeviceCode.value = deviceCode.value || ''
    scopeMode.value = deviceCode.value ? 'device' : 'public'
    scopeOpen.value = true
  }
  function saveScope() {
    if (!guide.value) return
    if (scopeMode.value === 'device')
      sceneState.guideDeviceCodes[guide.value.id] = selectedDeviceCode.value.trim()
    else delete sceneState.guideDeviceCodes[guide.value.id]
    scopeOpen.value = false
  }
</script>

<style scoped lang="scss">
  .guide-detail {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    min-height: var(--art-full-height, 100dvh);
    container-type: inline-size;
    color: var(--el-text-color-primary);
  }

  .scope-control {
    max-width: 100%;
    height: auto;
    min-height: 32px;
    white-space: normal;
    border-radius: 8px;
  }

  .scope-control .el-icon:last-child {
    margin-left: 6px;
  }

  h2 {
    display: flex;
    gap: 10px;
    align-items: center;
    padding-bottom: 18px;
    margin: 0;
    font-size: 20px;
    font-weight: 650;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  h2 .el-icon {
    box-sizing: content-box;
    padding: 8px;
    font-size: 17px;
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border-radius: 9px;
  }

  .workspace {
    display: grid;
    flex: 1;
    grid-template-columns: clamp(125px, 16%, 205px) minmax(0, 1fr);
    padding: 8px;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-light);
    border-radius: 18px;
    box-shadow: 0 3px 16px rgb(38 64 94 / 4%);
  }

  nav {
    display: grid;
    gap: 5px;
    align-content: start;
    padding: 12px 8px;
    background: var(--el-fill-color-extra-light);
    border-radius: 11px;
  }

  nav a {
    display: inline-flex;
    gap: 8px;
    align-items: center;
    padding: 12px;
    font-size: 14px;
    color: var(--el-text-color-regular);
    text-decoration: none;
    border-radius: 7px;
  }

  nav a:hover {
    background: var(--el-fill-color-light);
  }

  nav a.selected {
    font-weight: 600;
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    box-shadow: inset 3px 0 var(--el-color-primary);
  }

  .panel {
    display: grid;
    grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
    overflow: hidden;
  }

  .management-panel {
    min-width: 0;
    padding: clamp(14px, 2cqw, 28px);
    overflow: auto;
    contain: size;
  }

  .management-panel h2 {
    margin-bottom: 18px;
  }

  .appearance-switch {
    display: flex;
    gap: 4px;
    padding: 4px;
    margin: 18px 0;
    background: var(--el-fill-color-light);
    border-radius: 10px;
  }

  .appearance-switch button {
    flex: 1;
    padding: 7px 4px;
    font: inherit;
    font-size: 13px;
    color: var(--el-text-color-regular);
    cursor: pointer;
    background: transparent;
    border: 0;
    border-radius: 7px;
  }

  .appearance-switch button[aria-pressed='true'] {
    font-weight: 600;
    color: var(--el-color-primary);
    background: var(--el-bg-color);
    box-shadow: 0 1px 4px rgb(36 65 93 / 12%);
  }

  .new-guide {
    box-sizing: border-box;
    width: min(100%, 560px);
    padding: 24px;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-light);
    border-radius: 14px;
  }

  .info {
    min-width: 0;
    padding: clamp(18px, 2.8cqw, 36px);
    overflow: auto;
    contain: size;
  }

  dl {
    margin: 24px 0 0;
  }

  dt {
    margin: 20px 0 7px;
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  dd {
    margin: 0;
    font-size: 14px;
    line-height: 1.7;
    overflow-wrap: anywhere;
  }

  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .tags span {
    padding: 2px 8px;
    font-size: 12px;
    background: var(--el-fill-color-light);
    border-radius: 5px;
  }

  .stage-shell {
    display: grid;
    grid-template-rows: auto minmax(240px, 1fr);
    min-width: 0;
    overflow: hidden;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-light);
    border-radius: 12px;
  }

  .preview-heading,
  .preview-heading div {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .preview-heading {
    justify-content: space-between;
    padding: 12px 16px;
    font-size: 13px;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  .preview-heading div {
    flex-shrink: 0;
  }

  .preview-heading .el-icon {
    color: var(--el-color-primary);
  }

  .preview-heading span {
    overflow: hidden;
    color: var(--el-text-color-regular);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .stage {
    position: relative;
    display: grid;
    place-items: center;
    min-width: 0;
    min-height: 240px;
    padding: 16px;
    cursor: zoom-in;
    background: #e8f0f6 url('@/assets/images/digital-human/hologram-cabin.webp') center / 100% 100%
      no-repeat;
    border: 0;
  }

  .stage img {
    position: absolute;
    inset: 5% 4% 2%;
    box-sizing: border-box;
    display: block;
    width: 92%;
    height: 93%;
    object-fit: contain;
    object-position: center bottom;
  }

  .video-stage {
    padding: 0;
    overflow: hidden;
    cursor: default;
  }

  .video-stage video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .stage-toolbar {
    position: absolute;
    inset: 12px 12px auto;
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    pointer-events: none;
  }

  .stage-toolbar span,
  .playback-error {
    padding: 4px 9px;
    font-size: 13px;
    color: #31475e;
    background: rgb(255 255 255 / 92%);
    border-radius: 6px;
  }

  .stage-toolbar span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .stage-toolbar .el-button {
    pointer-events: auto;
  }

  .playback-error {
    z-index: 1;
  }

  .expand {
    position: absolute;
    right: 14px;
    bottom: 14px;
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    color: #42576e;
    background: white;
    border-radius: 50%;
    box-shadow: 0 2px 8px rgb(34 63 98 / 12%);
  }

  @container (max-width: 700px) {
    .workspace {
      grid-template-rows: auto 1fr;
      grid-template-columns: minmax(0, 1fr);
    }

    nav {
      display: flex;
      flex-wrap: wrap;
    }

    nav a {
      justify-content: center;
    }

    nav a.selected {
      box-shadow: inset 0 -2px var(--el-color-primary);
    }
  }

  @container (max-width: 460px) {
    .info {
      overflow: visible;
      contain: none;
    }

    .panel {
      grid-template-rows: minmax(270px, 1fr) auto;
      grid-template-columns: minmax(0, 1fr);
    }

    .stage-shell {
      grid-row: 1;
    }
  }
</style>
