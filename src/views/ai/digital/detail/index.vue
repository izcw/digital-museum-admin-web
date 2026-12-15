<template>
  <div class="guide-detail" :class="{ 'debug-detail': guide && section.key === 'debug' }">
    <header class="guide-heading">
      <RouterLink :to="{ name: 'AiDigitalList' }">{{ uiText('返回数字人列表') }}</RouterLink>
      <strong v-if="guide">{{ guide.name }}</strong>
    </header>
    <template v-if="guide">
      <div class="workspace">
        <nav :aria-label="uiText('数字人详情菜单')">
          <RouterLink
            v-for="item in sections"
            :key="item.key"
            :to="{ query: { ...route.query, section: item.key } }"
            replace
            :class="{ selected: section.key === item.key }"
            :aria-current="section.key === item.key ? 'page' : undefined"
          >
            <span class="nav-icon"><GuideSectionIcon :kind="item.key" /></span>
            <span>{{ item.label }}</span>
          </RouterLink>
        </nav>
        <section v-if="section.key === 'debug'" class="debug-viewport" :aria-label="uiText('调试')">
          <GuideDebugPanel :key="guide.id" :guide-id="guide.id" :portrait="playerPortrait" />
        </section>
        <div v-else class="panel">
          <section class="info">
            <h2>{{ section.label }}</h2>
            <template v-if="section.key === 'appearance'">
              <GuideIdentityFields :key="guide.id" :guide-id="guide.id" />
              <GuideMouthTraining :key="guide.id" :guide-id="guide.id" />
            </template>
            <GuideVoicePreview
              v-else-if="section.key === 'voice'"
              :key="guide.id"
              :guide-id="guide.id"
              :rate="guide.rate"
              :name="guide.name"
              @change-rate="changeRate"
            />
            <GuideActionGroups
              v-else-if="section.key === 'actions'"
              :key="guide.id"
              :guide-id="guide.id"
              :avatar="guide.avatar || defaultAvatar"
              :active-video-id="playbackFailed ? undefined : activeAction?.id"
              :pending-video-id="pendingAction?.video.id"
              :player="player"
              :active-group-id="playingGroup?.id"
              v-model:loop="loopGroup"
              @stop="stopAction"
              @sequence="previewGroup"
              @refresh-sequence="refreshGroups"
            />
            <GuideConfigurationPanel
              v-else-if="section.key === 'brain'"
              :key="guide.id"
              :guide-id="guide.id"
            />
            <GuideUsageSettings v-else :key="guide.id" :guide-id="guide.id" />
          </section>
          <section class="stage-shell" :aria-label="uiText('数字人预览')">
            <div v-if="activeAction" class="stage video-stage">
              <img v-if="!player && playerPortrait" :src="playerPortrait" alt="" />
              <video
                v-for="slot in [0, 1]"
                :key="slot"
                :ref="
                  (el) => {
                    decoders[slot] = el as HTMLVideoElement | null
                  }
                "
                :class="{ visible: displayedSlot === slot }"
                :aria-label="activeAction.name"
                preload="auto"
                muted
                playsinline
                @loadeddata="commitFrame(slot)"
                @seeked="commitFrame(slot)"
                @ended="displayedSlot === slot && advanceSequence()"
                @error="decoderError(slot)"
              />
              <div class="stage-toolbar">
                <span :title="activeAction.name"
                  >{{
                    playingGroup ? clipIndex + 1 + ' / ' + playingGroup.videos.length + ' · ' : ''
                  }}{{ activeAction.name }}</span
                >
                <ElButton size="small" @click="stopAction">{{ uiText('返回形象') }}</ElButton>
              </div>
              <span v-if="playbackFailed" class="playback-error" role="status">{{
                uiText('当前浏览器无法播放此视频')
              }}</span>
            </div>
            <button
              v-else
              class="stage"
              type="button"
              :aria-label="uiText('放大查看') + guide.name + uiText('的全身形象')"
              @click="previewOpen = true"
            >
              <img :src="guide.avatar || defaultAvatar" :alt="guide.name + uiText('的全身形象')" />
              <span class="expand"
                ><ElIcon><ZoomIn /></ElIcon
              ></span>
            </button>
          </section>
        </div>
      </div>
      <ElImageViewer
        v-if="previewOpen"
        :url-list="[guide.avatar || defaultAvatar]"
        teleported
        hide-on-click-modal
        @close="previewOpen = false"
      />
    </template>
    <section v-else-if="route.params.id === 'new'" class="new-guide">
      <h2>{{ uiText('新增数字人') }}</h2>
      <GuideIdentityFields />
    </section>
    <ElEmpty v-else :description="uiText('此数字人不存在或已删除')" />
  </div>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { computed, nextTick, onBeforeUnmount, onDeactivated, ref, shallowRef, watch } from 'vue'
  import { useRoute } from 'vue-router'
  import { ZoomIn } from '@element-plus/icons-vue'
  import defaultAvatar from '@/assets/images/avatar/avatar1.webp'
  import { sceneState } from '../../shared/scene-store'
  import { readDraftMotionPhotos } from '../../shared/guide-runtime-publication'
  import GuideActionGroups from './GuideActionGroups.vue'
  import { actionVideoUrl, type ActionGroup, type ActionVideo } from './action-groups'
  import GuideVoicePreview from './GuideVoicePreview.vue'

  import GuideMouthTraining from './GuideMouthTraining.vue'
  import GuideIdentityFields from './GuideIdentityFields.vue'
  import GuideConfigurationPanel from './GuideConfigurationPanel.vue'
  import GuideSectionIcon from './GuideSectionIcon.vue'
  import GuideDebugPanel from './GuideDebugPanel.vue'
  import GuideUsageSettings from './GuideUsageSettings.vue'

  const route = useRoute()
  const sections = [
    { key: 'appearance', label: uiText('形象') },
    { key: 'voice', label: uiText('音色') },
    { key: 'brain', label: uiText('大脑') },
    { key: 'actions', label: uiText('动作') },
    { key: 'debug', label: uiText('调试') },
    { key: 'settings', label: uiText('配置') }
  ]
  const section = computed(() => {
    const requested = route.query.section
    const key =
      requested === 'configuration' || requested === 'knowledge'
        ? 'brain'
        : requested === 'publication'
          ? 'settings'
          : requested
    return sections.find((item) => item.key === key) || sections[0]
  })
  const guide = computed(() => sceneState.identities.find((item) => item.id === route.params.id))
  const playerPortrait = ref('')
  watch(
    [
      () => guide.value?.id,
      () => guide.value?.avatar,
      () => ['actions', 'debug'].includes(section.value.key)
    ],
    async ([id, avatar, playing], _, onCleanup) => {
      playerPortrait.value = avatar || ''
      if (!id || !playing) return
      let current = true
      onCleanup(() => {
        current = false
      })
      try {
        const photos = await readDraftMotionPhotos(id)
        if (current) playerPortrait.value = photos?.avatar || avatar || ''
      } catch {
        if (current) playerPortrait.value = avatar || ''
      }
    },
    { immediate: true }
  )
  function changeRate(value: number | undefined) {
    if (guide.value && typeof value === 'number' && Number.isFinite(value)) guide.value.rate = value
  }
  const previewOpen = ref(false)
  const activeAction = ref<{ id: string; name: string; url: string; revision?: string } | null>(
    null
  )
  const player = ref<HTMLVideoElement>()
  const decoders: (HTMLVideoElement | null)[] = []
  const displayedSlot = ref(-1)
  let requestedSlot = -1
  const clipUrls = new Map<File, string>()
  function sourceFor(video: ActionVideo) {
    if (typeof video.source === 'string') return actionVideoUrl(video)
    let url = clipUrls.get(video.source)
    if (!url) {
      url = actionVideoUrl(video)
      clipUrls.set(video.source, url)
    }
    return url
  }
  const playbackFailed = ref(false)
  const playingGroup = shallowRef<ActionGroup | null>(null)
  const clipIndex = computed(
    () => playingGroup.value?.videos.findIndex((video) => video.id === activeAction.value?.id) ?? -1
  )
  type PreviewRequest = { group: ActionGroup; video: ActionVideo; whole: boolean }
  const pendingAction = shallowRef<PreviewRequest>()
  function refreshGroups(groups: ActionGroup[]) {
    const pending = pendingAction.value
    if (pending) {
      const group = groups.find((item) => item.id === pending.group.id)
      const video = group?.videos.find((item) => item.id === pending.video.id)
      pendingAction.value = group && video ? { ...pending, group, video } : undefined
    }
    if (!playingGroup.value) return
    const group = groups.find((item) => item.id === playingGroup.value?.id)
    const current = group?.videos.find((item) => item.id === activeAction.value?.id)
    if (!group || !current) {
      if (pendingAction.value) startPreview(pendingAction.value)
      else stopAction()
      return
    }
    playingGroup.value = group
    if (activeAction.value) activeAction.value.name = current.name
    if (current.revision !== activeAction.value?.revision && !pendingAction.value) {
      const request = { group, video: current, whole: playWholeGroup.value }
      if (playbackFailed.value || player.value?.ended) startPreview(request)
      else pendingAction.value = request
    }
  }
  function onActionError() {
    playbackFailed.value = true
    if (pendingAction.value) startPreview(pendingAction.value)
  }
  function releaseClip() {
    player.value?.pause()
    requestedSlot = -1
    displayedSlot.value = -1
    player.value = undefined
    for (const url of clipUrls.values()) URL.revokeObjectURL(url)
    clipUrls.clear()
    activeAction.value = null
    playbackFailed.value = false
  }
  function stopAction() {
    pendingAction.value = undefined
    playingGroup.value = null
    releaseClip()
  }
  const loopGroup = ref(true)
  const playWholeGroup = ref(false)
  function previewGroup(group: ActionGroup, selected?: ActionVideo) {
    if (!group.videos.length) return
    const request = { group, video: selected ?? group.videos[0], whole: !selected }
    if (activeAction.value && !playbackFailed.value && !player.value?.ended) {
      if (
        activeAction.value.id === request.video.id &&
        activeAction.value.revision === request.video.revision
      ) {
        pendingAction.value = undefined
        playWholeGroup.value = request.whole
      } else pendingAction.value = request
      return
    }
    startPreview(request)
  }
  function startPreview(request: PreviewRequest) {
    pendingAction.value = undefined
    playingGroup.value = request.group
    playWholeGroup.value = request.whole
    void playAction(request.video)
  }
  function advanceSequence() {
    if (pendingAction.value) return startPreview(pendingAction.value)
    const group = playingGroup.value
    if (!group || clipIndex.value < 0) return
    if (playWholeGroup.value || loopGroup.value) {
      const next = group.videos[clipIndex.value + 1] ?? (loopGroup.value && group.videos[0])
      if (next) {
        void playAction(next)
        return
      }
    }
    stopAction()
  }
  const followingVideo = computed(() => {
    if (pendingAction.value) return pendingAction.value.video
    const group = playingGroup.value
    if (!group || clipIndex.value < 0 || !(playWholeGroup.value || loopGroup.value)) return
    return group.videos[clipIndex.value + 1] ?? (loopGroup.value ? group.videos[0] : undefined)
  })
  function prepare(slot: number, url: string) {
    const el = decoders[slot]
    if (!el) return
    if (el.getAttribute('src') !== url || el.error) {
      el.src = url
      el.load()
    } else if (el.currentTime > 0) el.currentTime = 0
  }
  function preloadFollowing() {
    const next = followingVideo.value
    if (!player.value || requestedSlot !== -1) return
    player.value.loop =
      !!next &&
      next.id === activeAction.value?.id &&
      next.revision === activeAction.value?.revision &&
      !pendingAction.value
    if (next && !player.value.loop) prepare(1 - displayedSlot.value, sourceFor(next))
  }
  watch(followingVideo, preloadFollowing, { flush: 'post' })
  function decoderError(slot: number) {
    if (slot === requestedSlot || (requestedSlot < 0 && slot === displayedSlot.value)) {
      requestedSlot = -1
      onActionError()
    }
  }
  function commitFrame(slot: number) {
    const el = decoders[slot]
    if (
      slot !== requestedSlot ||
      !el ||
      el.seeking ||
      el.readyState < 2 ||
      el.getAttribute('src') !== activeAction.value?.url
    )
      return
    requestedSlot = -1
    player.value?.pause()
    displayedSlot.value = slot
    player.value = el
    preloadFollowing()
    void el.play().catch(() => {
      if (player.value === el && el.error) onActionError()
    })
  }
  async function playAction(video: ActionVideo) {
    const url = sourceFor(video)
    playbackFailed.value = false
    const slot = displayedSlot.value === 0 ? 1 : 0
    requestedSlot = slot
    activeAction.value = { id: video.id, name: video.name, revision: video.revision, url }
    await nextTick()
    if (slot !== requestedSlot || url !== activeAction.value?.url) return
    prepare(slot, url)
    commitFrame(slot)
  }
  watch([() => guide.value?.id, () => section.value.key], stopAction, {
    flush: 'sync'
  })
  onDeactivated(stopAction)
  onBeforeUnmount(stopAction)
</script>

<style scoped lang="scss">
  .guide-heading {
    display: flex;
    gap: 16px;
    align-items: center;
    margin-bottom: 12px;
  }

  .guide-heading a {
    color: var(--el-color-primary);
  }

  .guide-detail {
    --guide-section-gap: 20px;
    --guide-card-radius: 12px;
    --guide-label-size: 14px;

    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    min-height: var(--art-full-height, 100dvh);
    container-type: inline-size;
    color: var(--el-text-color-primary);
  }

  h2 {
    padding-bottom: 18px;
    margin: 0;
    font-size: 20px;
    font-weight: 650;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  .workspace {
    display: grid;
    flex: 1;
    grid-template-columns: 80px minmax(0, 1fr);
    padding: 8px;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-light);
    border-radius: 18px;
    box-shadow: 0 3px 16px rgb(38 64 94 / 4%);
  }

  nav {
    display: grid;
    gap: 12px;
    align-content: start;
    padding: 12px 4px;
    border-inline-end: 1px solid var(--el-border-color-lighter);
  }

  nav a {
    display: flex;
    flex-direction: column;
    gap: 5px;
    align-items: center;
    padding: 3px;
    font-size: 13px;
    line-height: 20px;
    color: var(--el-text-color-regular);
    text-decoration: none;
    border-radius: 7px;
  }

  .nav-icon {
    display: grid;
    place-items: center;
    width: 46px;
    height: 46px;
    border-radius: 14px;
  }

  .nav-icon svg {
    width: 23px;
    height: 23px;
  }

  nav a:hover .nav-icon,
  nav a.selected .nav-icon {
    background: var(--el-fill-color-light);
  }

  nav a.selected {
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  nav a:focus-visible {
    outline: 2px solid var(--el-color-primary);
    outline-offset: -2px;
  }

  .panel {
    display: grid;
    grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
    overflow: hidden;
  }

  .debug-detail {
    height: var(--art-full-height, 100dvh);
    min-height: 0;
    container: guide-debug / size;
  }

  .debug-detail .workspace {
    min-height: 0;
  }

  .debug-viewport {
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    place-items: center;
    min-width: 0;
    min-height: 0;
    overflow: clip;
    container-type: size;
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
    padding: 18px;
    overflow: auto;
    contain: size;
  }

  .stage-shell {
    display: grid;
    grid-template-rows: minmax(240px, 1fr);
    min-width: 0;
    overflow: hidden;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-light);
    border-radius: var(--guide-card-radius);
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

  .video-stage video.visible {
    opacity: 1;
  }

  .video-stage video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
    opacity: 0;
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
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 0;
      padding: 2px 0 8px;
      border-inline-end: 0;
      border-bottom: 1px solid var(--el-border-color-lighter);
    }

    nav a {
      justify-content: center;
    }

    .nav-icon {
      width: 36px;
      height: 36px;
      border-radius: 10px;
    }
  }

  @container guide-debug (min-width: 701px) and (max-height: 560px) {
    nav {
      grid-template-rows: repeat(6, minmax(0, 1fr));
      gap: 0;
      padding-block: 0;
    }

    nav a {
      gap: 0;
      justify-content: center;
      padding-block: 0;
    }

    .nav-icon {
      height: min(36px, max(0px, calc(100% - 20px)));
    }
  }

  @container (max-width: 620px) {
    .info {
      overflow: visible;
      contain: none;
    }

    .panel {
      grid-template-rows: clamp(240px, 72cqw, 350px) auto;
      grid-template-columns: minmax(0, 1fr);
    }

    .stage-shell {
      grid-row: 1;
    }
  }
</style>
