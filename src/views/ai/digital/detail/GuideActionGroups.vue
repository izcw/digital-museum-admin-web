<template>
  <section class="action-library" :aria-label="uiText('动作组')">
    <div class="library-heading">
      <h3>{{ uiText('动作组') }}</h3>
      <ElSwitch
        v-model="loop"
        :active-text="uiText('循环当前组')"
        :aria-label="uiText('循环当前组')"
      />
      <ElButton
        type="primary"
        plain
        :icon="Plus"
        :disabled="loading || busy || loadFailed"
        @click="editGroup()"
        >{{ uiText('新增专属动作组') }}</ElButton
      >
    </div>
    <p v-if="loadFailed" class="library-state" role="alert"
      >{{ uiText('动作组读取失败') }}
      <ElButton link type="primary" @click="load">{{ uiText('重试') }}</ElButton></p
    >
    <p v-else-if="loading" class="library-state" role="status">{{ uiText('正在读取动作组…') }}</p>
    <p v-else-if="!groups.length" class="library-state">{{ uiText('暂无动作组') }}</p>
    <p v-else-if="groups.some((group) => group.videos.length)" class="hint">{{
      uiText('拖动组内视频可调整顺序，首个视频为默认动作。')
    }}</p>
    <article v-for="group in groups" :key="group.id" class="action-group">
      <div class="group-heading">
        <h4
          >{{ group.name }} <small>{{ uiText('{0} 段', group.videos.length) }}</small></h4
        >
        <ElButton
          v-if="group.videos.length"
          class="group-play"
          size="small"
          text
          type="primary"
          :icon="activeGroupId === group.id ? VideoPause : VideoPlay"
          @click="activeGroupId === group.id ? emit('stop') : emit('sequence', group)"
          >{{ activeGroupId === group.id ? uiText('停止连播') : uiText('按序连播') }}</ElButton
        >
        <ElDropdown trigger="click" :disabled="busy">
          <ElButton
            text
            circle
            size="small"
            :icon="MoreFilled"
            :aria-label="group.name + uiText('的更多操作')"
          />
          <template #dropdown
            ><ElDropdownMenu>
              <ElDropdownItem @click="editGroup(group)">{{ uiText('编辑动作组') }}</ElDropdownItem>
              <ElDropdownItem @click="copyForSkill(group)">{{
                uiText('复制给技能')
              }}</ElDropdownItem>
              <ElDropdownItem v-if="!group.builtin" divided @click="removeGroup(group)">{{
                uiText('删除组')
              }}</ElDropdownItem>
            </ElDropdownMenu></template
          >
        </ElDropdown>
      </div>
      <p v-if="group.description" class="description">{{ group.description }}</p>
      <VueDraggable
        :model-value="group.videos"
        draggable=".action-card"
        handle=".drag-handle"
        :force-fallback="true"
        :animation="150"
        :disabled="busy"
        class="action-grid"
        @update:model-value="reorder(group, $event)"
      >
        <div
          v-for="(video, index) in group.videos"
          :key="video.id"
          class="action-card"
          :class="{ selected: activeVideoId === video.id }"
        >
          <button
            type="button"
            class="drag-handle"
            :aria-label="uiText('调整') + video.name + uiText('的顺序，使用上下方向键')"
            :title="uiText('拖动排序，也可使用上下方向键')"
            @keydown.up.prevent="move(group, index, -1)"
            @keydown.down.prevent="move(group, index, 1)"
            @keydown.left.prevent="move(group, index, -1)"
            @keydown.right.prevent="move(group, index, 1)"
          ></button>
          <button
            type="button"
            class="play"
            :title="uiText('预览：') + video.name"
            :aria-pressed="activeVideoId === video.id"
            @click="emit('sequence', group, video)"
          >
            <ActionThumbnail :key="video.revision || video.id" :video="video" :fallback="avatar">
              <template v-if="activeVideoId === video.id && player" #default>
                <ActionProgress :player="player" :name="video.name" />
              </template> </ActionThumbnail
            ><span class="clip-name">{{ video.name }}</span>
          </button>
          <p v-if="video.description?.trim()" class="clip-description" :title="video.description">{{
            video.description
          }}</p>
          <ElTag v-if="index === 0" type="primary" size="small" effect="light">{{
            uiText('默认')
          }}</ElTag>
          <small
            v-if="typeof video.source === 'string' && mouthStatus[video.source]"
            class="mouth-status"
          >
            {{ uiText(mouthStatus[video.source]) }}
          </small>
          <ElDropdown class="action-menu" trigger="click" :disabled="busy">
            <ElButton
              circle
              size="small"
              :icon="MoreFilled"
              :aria-label="video.name + uiText('的动作菜单')"
            />
            <template #dropdown
              ><ElDropdownMenu>
                <ElDropdownItem @click="editVideo(group, video)">{{
                  uiText('编辑')
                }}</ElDropdownItem>
                <ElDropdownItem
                  v-if="mouthPath(video.source)"
                  :disabled="mouthStatus[String(video.source)] === '口型识别中'"
                  @click="recognize(String(video.source), true)"
                  >{{ uiText('一键识别口型') }}</ElDropdownItem
                >
                <ElDropdownItem @click="copyForSkill(group, video)">{{
                  uiText('复制给技能')
                }}</ElDropdownItem>
                <ElDropdownItem @click="downloadVideo(video)">{{ uiText('下载') }}</ElDropdownItem>
                <ElDropdownItem divided @click="removeVideo(group, video)">{{
                  uiText('删除')
                }}</ElDropdownItem>
              </ElDropdownMenu></template
            >
          </ElDropdown>
          <span v-if="pendingVideoId === video.id && activeVideoId !== video.id" class="queued">{{
            uiText('下一段')
          }}</span>
        </div>
        <label class="upload">
          <span class="upload-caption"
            ><ElIcon><Upload /></ElIcon>{{ uiText('添加视频') }}</span
          >
          <input
            type="file"
            multiple
            accept=".webm"
            :disabled="busy"
            :aria-label="uiText('为') + group.name + uiText('添加视频')"
            @change="addVideos(group.id, $event)"
          />
        </label>
      </VueDraggable>
    </article>
    <ElDialog
      v-model="videoEditorOpen"
      class="action-editor"
      :title="uiText('编辑动作')"
      width="min(460px, 92vw)"
      append-to-body
      destroy-on-close
    >
      <ElForm class="video-form" label-position="top" @submit.prevent="saveVideo">
        <div v-if="editorVideo" class="editor-media">
          <ActionThumbnail
            :key="previewKey"
            class="editor-thumb"
            :video="editorVideo"
            :fallback="avatar"
          >
            <span></span>
          </ActionThumbnail>
          <div class="editor-file">
            <strong>{{ replacement ? uiText('待替换视频') : uiText('当前视频') }}</strong>
            <span :title="videoFilename">{{ videoFilename }}</span>
          </div>
          <label class="replace-file">
            <ElIcon><Upload /></ElIcon>{{ uiText('替换视频') }}
            <input
              type="file"
              accept=".webm"
              :aria-label="uiText('替换视频')"
              @change="chooseReplacement"
            />
          </label>
        </div>
        <ElFormItem
          v-if="groups.find((g) => g.id === editGroupId)?.phase === 'pointing'"
          :label="uiText('指引方向（观众视角）')"
        >
          <ElRadioGroup v-model="editDirection"
            ><ElRadioButton value="">{{ uiText('无方向') }}</ElRadioButton
            ><ElRadioButton value="left">{{ uiText('观众左侧') }}</ElRadioButton
            ><ElRadioButton value="right">{{ uiText('观众右侧') }}</ElRadioButton></ElRadioGroup
          >
        </ElFormItem>
        <ElFormItem :label="uiText('手势到位时间')">
          <video
            v-if="editorUrl"
            ref="timingVideo"
            :src="editorUrl"
            controls
            muted
            playsinline
            preload="metadata"
            style="width: 100%; height: 160px"
          />
          <ElButton @click="markPeak">{{ uiText('标记当前帧') }}</ElButton>
          <span>{{
            editPeak == null ? uiText('未标记') : editPeak.toFixed(2) + uiText(' 秒')
          }}</span>
          <ElButton v-if="editPeak != null" link @click="editPeak = undefined">{{
            uiText('清除')
          }}</ElButton>
        </ElFormItem>
        <ElFormItem :label="uiText('动作名称')" required
          ><ElInput v-model="videoName"
        /></ElFormItem>
        <ElFormItem :label="uiText('动作说明')">
          <ElInput
            v-model="videoDescription"
            type="textarea"
            :rows="3"
            :placeholder="uiText('描述动作姿态和适用场景')"
          />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="videoEditorOpen = false">{{ uiText('取消') }}</ElButton>
        <ElButton type="primary" :disabled="!videoName.trim()" :loading="busy" @click="saveVideo">{{
          uiText('保存')
        }}</ElButton>
      </template>
    </ElDialog>
    <ElDialog
      v-model="editorOpen"
      :title="editingId ? uiText('编辑动作组') : uiText('新增专属动作组')"
      class="action-group-editor"
      width="min(560px, 94vw)"
      align-center
      append-to-body
    >
      <ElForm class="group-form" label-position="top" @submit.prevent="saveGroup">
        <ElFormItem :label="uiText('动作组名称')" required
          ><ElInput v-model="name" :placeholder="uiText('例如：执笔题诗')"
        /></ElFormItem>
        <ElFormItem :label="uiText('用途描述')"
          ><ElInput
            v-model="description"
            type="textarea"
            :rows="3"
            :placeholder="uiText('说明什么时候使用这组动作')"
        /></ElFormItem>
      </ElForm>
      <template #footer
        ><ElButton @click="editorOpen = false">{{ uiText('取消') }}</ElButton>
        <ElButton type="primary" :loading="busy" :disabled="!name.trim()" @click="saveGroup">{{
          uiText('保存')
        }}</ElButton></template
      >
    </ElDialog>
  </section>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { createGuideId } from './guide-uuid'
  import { computed, onMounted, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
  import { MoreFilled, Plus, Upload, VideoPause, VideoPlay } from '@element-plus/icons-vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { VueDraggable } from 'vue-draggable-plus'
  import { useClipboard } from '@vueuse/core'
  import { apiServerRequest } from '@/api/auth'
  import {
    accessActionGroups,
    actionVideoUrl,
    type ActionGroup,
    type ActionVideo
  } from './action-groups'
  import ActionProgress from './ActionProgress.vue'
  import ActionThumbnail from './ActionThumbnail.vue'

  const props = defineProps<{
    guideId: string
    avatar: string
    player?: HTMLVideoElement
    pendingVideoId?: string
    activeVideoId?: string
    activeGroupId?: string
  }>()
  const loop = defineModel<boolean>('loop', { required: true })
  const emit = defineEmits<{
    stop: []
    sequence: [group: ActionGroup, video?: ActionVideo]
    refreshSequence: [groups: ActionGroup[]]
  }>()
  const groups = shallowRef<ActionGroup[]>([])
  const mouthStatus = ref<Record<string, string>>({})
  const timers = new Set<ReturnType<typeof setTimeout>>()
  let disposed = false
  function mouthPath(source: File | string) {
    return typeof source === 'string' && /^\/guide-runtime\/assets\/[a-f0-9]{64}$/.test(source)
      ? source + '/mouth-track'
      : ''
  }
  async function recognize(source: string, retry = false) {
    if (disposed || !mouthPath(source)) return
    mouthStatus.value[source] = '口型识别中'
    try {
      const { data } = await apiServerRequest.post<{ status: string }>(mouthPath(source), null, {
        params: {
          ...(props.guideId === 'zhi-jin' && { openlipsync: 1 }),
          ...(retry && { retry: 1 })
        }
      })
      if (disposed) return
      if (data.status === 'processing') {
        const timer = setTimeout(() => {
          timers.delete(timer)
          void recognize(source)
        }, 1500)
        timers.add(timer)
      } else mouthStatus.value[source] = data.status === 'ready' ? '口型已识别' : '口型识别失败'
    } catch {
      mouthStatus.value[source] = '口型识别失败'
    }
  }
  watch(groups, (current) => {
    for (const { videos } of current)
      for (const { source } of videos)
        if (typeof source === 'string' && mouthPath(source) && !mouthStatus.value[source])
          void recognize(source)
  })
  onBeforeUnmount(() => {
    disposed = true
    timers.forEach(clearTimeout)
  })
  const guideUuid = ref('')
  const { copy } = useClipboard({ legacy: true })
  async function copyForSkill(group: ActionGroup, video?: ActionVideo) {
    if (!guideUuid.value) {
      ElMessage.error(uiText('未取得数字人唯一标识，请刷新后重试'))
      return
    }
    const url = new URL(
      apiServerRequest.getUri({
        url: '/guide-runtime/guides/' + encodeURIComponent(guideUuid.value) + '/action-materials',
        params: { groupId: group.id, videoId: video?.id }
      }),
      document.baseURI
    )
    const lines = [
      video
        ? `使用 skill-avatar-motion-studio 制作修改计划，修改「${group.name}」中现有的「${video.name}」。`
        : `使用 skill-avatar-motion-studio 制作新增计划，为「${group.name}」增加一条动作。`,
      '素材 API：GET ' + url.href,
      '数字人 ID：' + guideUuid.value,
      '动作组：' + group.name + '（' + (group.builtin ? '基础组' : '专属组') + '）',
      '当前状态：' +
        (group.videos.length ? '已有 ' + group.videos.length + ' 条视频' : '待制作第一条视频'),
      '组说明：' + group.description,
      ...(video
        ? [
            '待修改动作 ID：' + video.id,
            '当前动作说明：' + (video.description || '沿用组说明'),
            '以所选动作的原视频为修改基准，按我补充的要求调整。若尚未指定改动，先询问要改哪里。'
          ]
        : [
            group.videos.length
              ? '查看组内已有视频，设计一条用途相符、与现有动作有区别的新动作。'
              : '根据组说明设计本组的第一条动作。'
          ]),
      '读取接口最新的照片、描述和状态，用全身照作为首尾帧，参考三视图与脸部特写。固定全身镜头，轻合嘴唇、放松下颌，留给实时语音驱动。按组说明安排一个主动作，注明有手势时的峰值时刻，肩肘与手掌一起平稳回位。'
    ]
    try {
      await copy(lines.join('\n'))
      ElMessage.success(
        video ? uiText('已复制修改当前动作的提示词') : uiText('已复制组内新增动作的提示词')
      )
    } catch {
      ElMessage.error(uiText('复制失败，请检查浏览器剪贴板权限'))
    }
  }
  const loading = ref(true),
    loadFailed = ref(false),
    busy = ref(false)
  const editorOpen = ref(false),
    editingId = ref(''),
    name = ref(''),
    description = ref('')
  watch(groups, (current) => emit('refreshSequence', current))
  const videoEditorOpen = ref(false)
  const videoName = ref(''),
    videoDescription = ref('')
  const replacement = shallowRef<File>()
  const originalVideo = shallowRef<ActionVideo>()
  const previewKey = ref(0)
  const editorVideo = computed(
    () =>
      originalVideo.value && {
        ...originalVideo.value,
        source: replacement.value ?? originalVideo.value.source
      }
  )
  const timingVideo = ref<HTMLVideoElement>()
  const editDirection = ref<'' | 'left' | 'right'>('')
  const editPeak = ref<number>()
  const editorUrl = ref('')
  watch([editorVideo, videoEditorOpen], ([item, open], _, cleanup) => {
    editorUrl.value = open && item ? actionVideoUrl(item) : ''
    const url = editorUrl.value
    if (url.startsWith('blob:')) cleanup(() => URL.revokeObjectURL(url))
  })
  function markPeak() {
    const player = timingVideo.value
    if (player && player.readyState >= 1) {
      player.pause()
      editPeak.value = Math.round(player.currentTime * 1000) / 1000
    }
  }
  const videoFilename = computed(() => {
    const source = editorVideo.value?.source
    return typeof source === 'string' ? source.split('/').pop() : source?.name
  })
  let editGroupId = '',
    editVideoId = ''
  function editVideo(group: ActionGroup, video: ActionVideo) {
    originalVideo.value = video
    previewKey.value++
    editGroupId = group.id
    editVideoId = video.id
    editDirection.value = video.direction ?? ''
    editPeak.value = video.peakSeconds
    videoName.value = video.name
    videoDescription.value = video.description ?? ''
    replacement.value = undefined
    videoEditorOpen.value = true
  }
  function isVideo(file: File) {
    return /\.webm$/i.test(file.name)
  }
  function chooseReplacement(event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    if (!file) return
    if (!isVideo(file)) {
      input.value = ''
      ElMessage.warning(uiText('动作视频仅支持 .webm 格式'))
      return
    }
    editPeak.value = undefined
    replacement.value = file
    previewKey.value++
  }
  async function saveVideo() {
    const name = videoName.value.trim()
    if (!name) return
    const saved = await save((current) => {
      const video = findGroup(current, editGroupId).videos.find((item) => item.id === editVideoId)
      if (!video) throw new Error(uiText('动作已删除，请重新选择'))
      video.direction = editDirection.value || undefined
      video.peakSeconds = editPeak.value
      video.name = name
      video.description = videoDescription.value.trim()
      if (replacement.value) {
        video.source = replacement.value
        video.revision = createGuideId()
      }
    })
    if (saved) videoEditorOpen.value = false
  }
  async function load() {
    loading.value = true
    loadFailed.value = false
    try {
      groups.value = await accessActionGroups(props.guideId, undefined, (uuid) => {
        guideUuid.value = uuid
      })
      const first = groups.value.find((group) => group.videos.length)
      if (loop.value && first && !props.activeVideoId) emit('sequence', first)
    } catch {
      loadFailed.value = true
    } finally {
      loading.value = false
    }
  }
  onMounted(load)

  function downloadVideo(video: ActionVideo) {
    const link = document.createElement('a')
    const url = actionVideoUrl(video)
    link.href = url
    const filename =
      typeof video.source === 'string' ? video.fileName || video.source : video.source.name
    const extension = filename.match(/\.[a-z0-9]+$/i)?.[0] ?? ''
    link.download = video.name.toLowerCase().endsWith(extension.toLowerCase())
      ? video.name
      : video.name + extension
    link.click()
    if (url.startsWith('blob:')) window.setTimeout(() => URL.revokeObjectURL(url), 60000)
  }
  function findGroup(current: ActionGroup[], id: string) {
    const group = current.find((item) => item.id === id)
    if (!group) throw new Error(uiText('动作组已删除，请重新选择'))
    return group
  }
  async function save(change: (current: ActionGroup[]) => void) {
    if (busy.value) return false
    busy.value = true
    try {
      groups.value = await accessActionGroups(props.guideId, change)
      return true
    } catch (error) {
      ElMessage.error(
        error instanceof Error && !(error instanceof DOMException)
          ? error.message
          : uiText('保存失败，请检查服务端连接后重试')
      )
      await load()
      return false
    } finally {
      busy.value = false
    }
  }
  function editGroup(group?: ActionGroup) {
    editingId.value = group?.id || ''
    name.value = group?.name || ''
    description.value = group?.description || ''
    editorOpen.value = true
  }
  async function saveGroup() {
    const fields = {
      name: name.value.trim(),
      description: description.value.trim()
    }
    if (!fields.name) return
    const id = editingId.value
    if (
      await save((current) => {
        if (id) Object.assign(findGroup(current, id), fields)
        else current.push({ id: createGuideId(), ...fields, builtin: false, videos: [] })
      })
    )
      editorOpen.value = false
  }
  async function removeGroup(group: ActionGroup) {
    if (
      !(await ElMessageBox.confirm(
        uiText('删除「{0}」及组内的视频动作？', group.name),
        uiText('删除动作组')
      ).then(
        () => true,
        () => false
      ))
    )
      return
    await save((current) => {
      current.splice(current.indexOf(findGroup(current, group.id)), 1)
    })
  }
  async function addVideos(id: string, event: Event) {
    const input = event.target as HTMLInputElement
    const files = Array.from(input.files || [])
    input.value = ''
    const videos = files.filter(isVideo)
    if (videos.length !== files.length) ElMessage.warning(uiText('动作视频仅支持 .webm 格式'))
    if (videos.length)
      await save((current) => {
        findGroup(current, id).videos.push(
          ...videos.map((file) => ({
            id: createGuideId(),
            name: file.name,
            source: file
          }))
        )
      })
  }
  async function removeVideo(group: ActionGroup, video: ActionVideo) {
    if (
      !(await ElMessageBox.confirm(
        uiText('从「{0}」移除「{1}」？', group.name, video.name),
        uiText('移除视频动作')
      ).then(
        () => true,
        () => false
      ))
    )
      return
    await save((current) => {
      const target = findGroup(current, group.id)
      target.videos = target.videos.filter((item) => item.id !== video.id)
    })
  }
  function reorder(group: ActionGroup, ordered: ActionVideo[]) {
    return save((current) => {
      const target = findGroup(current, group.id)
      if (
        target.videos.length !== group.videos.length ||
        target.videos.some((video, index) => video.id !== group.videos[index].id)
      )
        throw new Error(uiText('组内视频已更新，请重新排序'))
      const byId = new Map(target.videos.map((video) => [video.id, video]))
      target.videos = ordered.map((video) => byId.get(video.id)!)
    })
  }
  function move(group: ActionGroup, index: number, offset: number) {
    const next = index + offset
    if (next < 0 || next >= group.videos.length) return
    const ordered = group.videos.slice()
    ordered.splice(next, 0, ordered.splice(index, 1)[0])
    void reorder(group, ordered)
  }
</script>

<style scoped lang="scss">
  :global(.el-dialog.action-group-editor) {
    display: flex;
    flex-direction: column;
    max-height: calc(100dvh - 32px);
  }

  :global(.action-group-editor .el-dialog__body) {
    min-height: 0;
    overflow-y: auto;
  }

  :global(.action-group-editor .el-dialog__header),
  :global(.action-group-editor .el-dialog__footer) {
    flex: none;
  }

  .action-library {
    display: grid;
    gap: 12px;
    min-width: 0;
    margin-top: var(--guide-section-gap, 20px);
  }

  .library-heading,
  .group-heading,
  .upload {
    display: flex;
    gap: 6px;
    align-items: center;
  }

  .library-heading,
  .group-heading {
    flex-wrap: wrap;
    justify-content: space-between;
  }

  h3,
  h4,
  .group-form :deep(.el-form-item__label) {
    margin: 0;
    font-size: var(--guide-label-size, 14px);
    font-weight: 600;
    color: var(--el-text-color-primary);
    overflow-wrap: anywhere;
  }

  .group-form :deep(.el-form-item__label) {
    margin-bottom: 8px;
  }

  h4 {
    flex: 1 1 8em;
  }

  h4 small {
    display: inline-block;
    margin-left: 3px;
    font-size: 12px;
    font-weight: 400;
    color: var(--el-text-color-secondary);
  }

  .group-play {
    flex-shrink: 0;
  }

  .description,
  .hint,
  .library-state {
    margin: 0;
    font-size: 13px;
    line-height: 1.6;
    color: var(--el-text-color-secondary);
    overflow-wrap: anywhere;
    white-space: pre-line;
  }

  .library-state {
    padding: 20px 12px;
    text-align: center;
    border: 1px dashed var(--el-border-color);
    border-radius: var(--guide-card-radius, 12px);
  }

  .action-group {
    display: grid;
    gap: 12px;
    min-width: 0;
    padding: 16px;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-light);
    border-radius: var(--guide-card-radius, 12px);
  }

  .action-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(140px, 100%), 1fr));
    grid-auto-rows: 1fr;
    gap: 12px;
  }

  .action-card {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    min-width: 0;
    overflow: hidden;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-light);
    border-radius: var(--guide-card-radius, 12px);
  }

  .action-card:hover,
  .action-card:focus-within,
  .action-card.selected {
    border-color: var(--el-color-primary);
  }

  .action-card > .el-tag {
    position: absolute;
    top: 8px;
    left: 8px;
    font-size: 11px;
    pointer-events: none;
    background: var(--el-bg-color);
    border: 0;
  }

  .library-heading h3 {
    margin-right: auto;
  }

  .action-menu {
    position: absolute;
    top: 8px;
    right: 8px;
  }

  .action-menu :deep(.el-button) {
    width: 26px;
    height: 26px;
    color: var(--el-text-color-regular);
    background: var(--el-bg-color);
    border: 0;
    box-shadow: 0 1px 4px #26364b20;
  }

  .queued {
    position: absolute;
    top: 34px;
    left: 8px;
    padding: 2px 6px;
    font-size: 11px;
    color: var(--el-color-primary);
    background: var(--el-bg-color);
    border-radius: 4px;
  }

  .action-card.selected {
    border-color: var(--el-color-primary-light-5);
    box-shadow: 0 2px 8px #536d9920;
  }

  .video-form {
    display: grid;
    gap: 18px;
  }

  .video-form :deep(.el-form-item) {
    margin: 0;
  }

  .video-form :deep(.el-form-item__label) {
    margin-bottom: 6px;
    font-weight: 550;
  }

  .editor-media {
    display: flex;
    gap: 12px;
    align-items: center;
    padding: 10px;
    background: var(--el-fill-color-extra-light);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 10px;
  }

  .editor-thumb {
    width: 58px;
    height: 66px;
    border-radius: 6px;
  }

  .editor-file {
    display: grid;
    flex: 1;
    gap: 3px;
    min-width: 0;
  }

  .editor-file strong {
    font-size: 13px;
    color: var(--el-text-color-primary);
  }

  .editor-file span {
    overflow: hidden;
    font-size: 12px;
    color: var(--el-text-color-secondary);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .replace-file {
    position: relative;
    display: inline-flex;
    gap: 5px;
    align-items: center;
    padding: 5px 8px;
    font-size: 12px;
    color: var(--el-color-primary);
    white-space: nowrap;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color);
    border-radius: 6px;
  }

  .replace-file input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    cursor: pointer;
    opacity: 0;
  }

  .replace-file:focus-within {
    outline: 2px solid var(--el-color-primary);
  }

  :global(.el-dialog.action-editor) {
    padding: 20px;
    border-radius: 14px;
  }

  :global(.action-editor .el-dialog__header) {
    padding-bottom: 16px;
    margin: 0;
  }

  :global(.action-editor .el-dialog__footer) {
    padding-top: 14px;
    margin-top: 18px;
    border-top: 1px solid var(--el-border-color-lighter);
  }

  .play,
  .drag-handle {
    color: var(--el-text-color-regular);
    background: transparent;
    border: 0;
  }

  .drag-handle {
    z-index: 1;
    display: grid;
    grid-area: 1 / 1;
    place-items: center;
    place-self: end end;
    width: 32px;
    height: 32px;
    padding: 0;
    margin: 0 4px 4px 0;
    color: var(--el-text-color-secondary);
    touch-action: none;
    cursor: grab;
    border-radius: 6px;

    &::before {
      width: 10px;
      height: 15px;
      content: '';
      background: radial-gradient(circle, currentcolor 1.3px, transparent 1.5px) 0 0 / 5px 5px;
    }

    &:hover,
    &:focus-visible {
      background: var(--el-fill-color-light);
    }

    &:active {
      cursor: grabbing;
    }
  }

  .play {
    display: block;
    grid-area: 1 / 1;
    width: 100%;
    padding: 0;
    font-family: inherit;
    font-size: 13px;
    text-align: left;
    cursor: pointer;
  }

  .clip-description {
    display: -webkit-box;
    grid-row: 2;
    margin: -4px 10px 10px;
    overflow: hidden;
    font-size: 12px;
    line-height: 18px;
    color: var(--el-text-color-secondary);
    overflow-wrap: anywhere;
    white-space: pre-line;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  .mouth-status {
    margin: 0 10px 8px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .clip-name {
    display: block;
    padding: 11px 40px 11px 10px;
    overflow: hidden;
    line-height: 18px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .play[aria-pressed='true'] .clip-name {
    font-weight: 600;
    color: var(--el-color-primary);
  }

  .upload {
    position: relative;
    justify-content: center;
    font-size: 13px;
    color: var(--el-text-color-regular);
    background: var(--el-fill-color-extra-light);
    border: 1px dashed var(--el-border-color);
    border-radius: var(--guide-card-radius, 12px);
  }

  .upload::before {
    width: 100%;
    aspect-ratio: var(--action-thumbnail-ratio, 1.22);
    margin-bottom: 82px; /* Title and two lines of description. */
    content: '';
  }

  .upload-caption {
    position: absolute;
    display: grid;
    gap: 6px;
    place-items: center;
  }

  .upload-caption > .el-icon {
    font-size: 22px;
  }

  .upload:hover,
  .upload:focus-within {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border-color: var(--el-color-primary);
  }

  .upload input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    cursor: pointer;
    opacity: 0;
  }
</style>
