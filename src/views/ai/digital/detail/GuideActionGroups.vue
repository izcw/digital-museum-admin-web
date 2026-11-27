<template>
  <section class="action-library" aria-label="动作组">
    <div class="library-heading">
      <h3>动作组</h3>
      <ElButton
        size="small"
        :icon="Plus"
        :disabled="loading || busy || loadFailed"
        @click="editGroup()"
        >新增组</ElButton
      >
    </div>
    <p class="hint">拖动组内视频可调整顺序，首个视频为默认动作。</p>
    <p v-if="loadFailed"
      >动作组读取失败 <ElButton link type="primary" @click="load">重试</ElButton></p
    >
    <p v-else-if="loading" class="hint">正在读取动作组…</p>
    <p v-else-if="!groups.length" class="hint">暂无动作组</p>
    <article v-for="group in groups" :key="group.id" class="action-group">
      <div class="group-heading">
        <h4
          >{{ group.name }} <small>{{ group.videos.length }} 段</small></h4
        >
        <ElButton
          v-if="group.videos.length"
          class="group-play"
          size="small"
          text
          type="primary"
          :icon="activeGroupId === group.id ? VideoPause : VideoPlay"
          @click="activeGroupId === group.id ? emit('preview', null) : emit('sequence', group)"
          >{{ activeGroupId === group.id ? '停止连播' : '按序连播' }}</ElButton
        >
        <ElDropdown trigger="click" :disabled="busy">
          <ElButton
            text
            circle
            size="small"
            :icon="MoreFilled"
            :aria-label="group.name + '的更多操作'"
          />
          <template #dropdown
            ><ElDropdownMenu>
              <ElDropdownItem @click="editGroup(group)">编辑组名和描述</ElDropdownItem>
              <ElDropdownItem divided @click="removeGroup(group)">删除组</ElDropdownItem>
            </ElDropdownMenu></template
          >
        </ElDropdown>
      </div>
      <p v-if="group.description" class="description">{{ group.description }}</p>
      <VueDraggable
        v-if="group.videos.length"
        :model-value="group.videos"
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
            :aria-label="'调整' + video.name + '的顺序，使用上下方向键'"
            title="拖动排序，也可使用上下方向键"
            @keydown.up.prevent="move(group, index, -1)"
            @keydown.down.prevent="move(group, index, 1)"
            @keydown.left.prevent="move(group, index, -1)"
            @keydown.right.prevent="move(group, index, 1)"
          >
            <ElIcon><Rank /></ElIcon>
          </button>
          <button
            type="button"
            class="play"
            :title="'预览：' + video.name"
            :aria-pressed="activeVideoId === video.id"
            @click="emit('preview', video)"
          >
            <ActionThumbnail :video="video" :fallback="avatar" /><span class="clip-name">{{
              video.name
            }}</span>
          </button>
          <ElTag v-if="index === 0" type="primary" size="small" effect="light">默认</ElTag>
          <ElButton
            class="remove-action"
            text
            circle
            size="small"
            :icon="Close"
            :disabled="busy"
            :aria-label="'移除' + video.name"
            @click="removeVideo(group, video)"
          />
        </div>
      </VueDraggable>
      <label class="upload"
        ><ElIcon><Plus /></ElIcon>添加视频
        <input
          type="file"
          multiple
          accept="video/*,.mp4,.webm,.mov,.m4v"
          :disabled="busy"
          :aria-label="'为' + group.name + '添加视频'"
          @change="addVideos(group.id, $event)"
        />
      </label>
    </article>
    <ElDialog
      v-model="editorOpen"
      :title="editingId ? '编辑动作组' : '新增动作组'"
      width="min(430px, 92vw)"
      append-to-body
    >
      <ElForm label-position="top" @submit.prevent="saveGroup">
        <ElFormItem label="组名" required
          ><ElInput v-model="name" placeholder="例如：呼吸待机组"
        /></ElFormItem>
        <ElFormItem label="用途描述"
          ><ElInput
            v-model="description"
            type="textarea"
            :rows="3"
            placeholder="说明什么时候使用这组动作"
        /></ElFormItem>
      </ElForm>
      <template #footer
        ><ElButton @click="editorOpen = false">取消</ElButton>
        <ElButton type="primary" :loading="busy" :disabled="!name.trim()" @click="saveGroup"
          >保存</ElButton
        ></template
      >
    </ElDialog>
  </section>
</template>

<script setup lang="ts">
  import { onMounted, ref, shallowRef, watch } from 'vue'
  import { Close, MoreFilled, Plus, Rank, VideoPause, VideoPlay } from '@element-plus/icons-vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { VueDraggable } from 'vue-draggable-plus'
  import { accessActionGroups, type ActionGroup, type ActionVideo } from './action-groups'
  import ActionThumbnail from './ActionThumbnail.vue'

  const props = defineProps<{
    guideId: string
    avatar: string
    activeVideoId?: string
    activeGroupId?: string
  }>()
  const emit = defineEmits<{
    preview: [video: ActionVideo | null]
    sequence: [group: ActionGroup]
    refreshSequence: [group: ActionGroup]
  }>()
  const groups = shallowRef<ActionGroup[]>([])
  const loading = ref(true),
    loadFailed = ref(false),
    busy = ref(false)
  const editorOpen = ref(false),
    editingId = ref(''),
    name = ref(''),
    description = ref('')
  watch(groups, (current) => {
    if (
      props.activeVideoId &&
      !current.some((group) => group.videos.some((video) => video.id === props.activeVideoId))
    ) {
      emit('preview', null)
    } else if (props.activeGroupId) {
      const group = current.find((item) => item.id === props.activeGroupId)
      if (group) emit('refreshSequence', group)
    }
  })
  async function load() {
    loading.value = true
    loadFailed.value = false
    try {
      groups.value = await accessActionGroups(props.guideId)
    } catch {
      loadFailed.value = true
    } finally {
      loading.value = false
    }
  }
  onMounted(load)

  function findGroup(current: ActionGroup[], id: string) {
    const group = current.find((item) => item.id === id)
    if (!group) throw new Error('动作组已删除，请重新选择')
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
          : '保存失败，请检查浏览器本地存储空间后重试'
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
    const fields = { name: name.value.trim(), description: description.value.trim() }
    if (!fields.name) return
    const id = editingId.value
    if (
      await save((current) => {
        if (id) Object.assign(findGroup(current, id), fields)
        else current.push({ id: crypto.randomUUID(), ...fields, videos: [] })
      })
    )
      editorOpen.value = false
  }
  async function removeGroup(group: ActionGroup) {
    if (
      !(await ElMessageBox.confirm(`删除「${group.name}」及组内的视频动作？`, '删除动作组').then(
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
    const videos = files.filter(
      (file) =>
        file.type.startsWith('video/') || (!file.type && /\.(mp4|webm|mov|m4v)$/i.test(file.name))
    )
    if (videos.length !== files.length) ElMessage.warning('已跳过非视频文件')
    if (videos.length)
      await save((current) => {
        findGroup(current, id).videos.push(
          ...videos.map((file) => ({
            id: crypto.randomUUID(),
            name: file.name,
            source: file
          }))
        )
      })
  }
  async function removeVideo(group: ActionGroup, video: ActionVideo) {
    if (
      !(await ElMessageBox.confirm(
        `从「${group.name}」移除「${video.name}」？`,
        '移除视频动作'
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
        throw new Error('组内视频已更新，请重新排序')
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
  .action-library {
    margin-top: 20px;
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
    justify-content: space-between;
  }

  h3,
  h4 {
    margin: 0;
    overflow-wrap: anywhere;
  }

  h3 {
    font-size: 16px;
  }

  h4 {
    flex: 1;
    font-size: 14px;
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
  .hint {
    margin: 7px 0;
    font-size: 12px;
    line-height: 1.6;
    color: var(--el-text-color-regular);
    overflow-wrap: anywhere;
    white-space: pre-line;
  }

  .action-group {
    padding: 14px;
    margin-top: 12px;
    background: var(--el-fill-color-extra-light);
    border: 1px solid var(--el-border-color-light);
    border-radius: 12px;
  }

  .action-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(128px, 100%), 1fr));
    gap: 10px;
    margin: 8px 0;
  }

  .action-card {
    position: relative;
    min-width: 0;
    overflow: hidden;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-light);
    border-radius: 9px;
  }

  .action-card:hover,
  .action-card:focus-within,
  .action-card.selected {
    border-color: var(--el-color-primary);
  }

  .action-card > .el-tag {
    position: absolute;
    top: 6px;
    left: 6px;
    pointer-events: none;
  }

  .remove-action {
    position: absolute;
    right: 4px;
    bottom: 5px;
  }

  .play,
  .drag-handle {
    color: var(--el-text-color-regular);
    background: transparent;
    border: 0;
  }

  .drag-handle {
    position: absolute;
    top: 5px;
    right: 5px;
    z-index: 1;
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    color: #44566b;
    touch-action: none;
    cursor: grab;
    background: rgb(255 255 255 / 90%);
    border-radius: 6px;
  }

  .play {
    display: block;
    width: 100%;
    padding: 0;
    font-size: 13px;
    text-align: left;
    cursor: pointer;
  }

  .clip-name {
    display: block;
    padding: 8px 30px 8px 9px;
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
    padding: 10px;
    margin-top: 8px;
    font-size: 12px;
    color: var(--el-color-primary);
    background: var(--el-bg-color);
    border: 1px dashed var(--el-border-color);
    border-radius: 8px;
  }

  .upload:hover,
  .upload:focus-within {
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
