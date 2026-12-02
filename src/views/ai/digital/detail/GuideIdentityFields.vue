<template>
  <ElForm class="identity-fields" label-position="top" @submit.prevent="save">
    <ElFormItem label="名称" required :error="nameError">
      <ElInput v-model="name" aria-label="名称" maxlength="40" @change="saveField('name')" />
    </ElFormItem>
    <ElFormItem label="性别">
      <ElRadioGroup v-model="gender" aria-label="性别">
        <ElRadio v-for="option in guideGenderOptions" :key="option" :value="option">{{
          option
        }}</ElRadio>
      </ElRadioGroup>
    </ElFormItem>
    <ElFormItem label="角色设定" required :error="roleError">
      <MarkdownEditor
        ref="roleEditor"
        class="role-editor"
        label="角色设定"
        placeholder="描述人物的性格、气质和说话方式"
        :model-value="role"
        @update:model-value="updateRole"
      />
    </ElFormItem>
    <fieldset class="photo-field">
      <legend>形象照片</legend>
      <div class="photo-grid">
        <figure v-for="slot in photoSlots" :key="slot.key">
          <div class="portrait-picker" :class="{ empty: !photos[slot.key] }">
            <img v-if="photos[slot.key]" :src="photos[slot.key]" :alt="slot.label" />
            <button
              class="photo-action view-photo"
              type="button"
              :aria-label="'查看' + slot.label"
              :disabled="!photos[slot.key]"
              @click="previewPhoto = photos[slot.key]"
            >
              <span v-if="photos[slot.key]"
                ><ElIcon><ZoomIn /></ElIcon>查看大图</span
              >
              <ElIcon v-else class="empty-photo-icon"><Picture /></ElIcon>
            </button>
            <label class="photo-action upload-photo">
              <span
                ><ElIcon><Upload /></ElIcon
                >{{
                  loadingSlot === slot.key
                    ? '正在读取…'
                    : photos[slot.key]
                      ? '更换照片'
                      : '上传照片'
                }}</span
              >
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                :aria-label="(photos[slot.key] ? '更换' : '上传') + slot.label"
                :disabled="!!loadingSlot"
                @change="selectPhoto(slot, $event)"
              />
            </label>
          </div>
          <figcaption>{{ slot.label }}</figcaption>
        </figure>
      </div>
      <p v-if="photoError" class="photo-error" role="alert">{{ photoError }}</p>
    </fieldset>
    <ElImageViewer
      v-if="previewPhoto"
      :url-list="[previewPhoto]"
      teleported
      hide-on-click-modal
      @close="previewPhoto = undefined"
    />
    <ElButton v-if="!guideId" type="primary" native-type="submit" :disabled="!!loadingSlot"
      >创建数字人</ElButton
    >
  </ElForm>
</template>

<script setup lang="ts">
  import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, ref } from 'vue'
  import { useRouter } from 'vue-router'
  import { ElMessage } from 'element-plus'
  import { Picture, Upload, ZoomIn } from '@element-plus/icons-vue'
  import defaultAvatar from '@/assets/images/avatar/avatar1.webp'
  import {
    sceneState,
    guideGender,
    guideGenderOptions,
    storageStatus,
    type GuideGender
  } from '../../shared/scene-store'

  const MarkdownEditor = defineAsyncComponent(
    () => import('../../knowledge/components/MarkdownEditor.vue')
  )
  const props = defineProps<{ guideId?: string }>()
  const router = useRouter()
  const guide = computed(() => sceneState.identities.find((item) => item.id === props.guideId))
  const name = ref(guide.value?.name ?? '')
  const role = ref(guide.value?.role ?? '')
  const roleEditor = ref<InstanceType<typeof MarkdownEditor>>()
  const draftGender = ref<GuideGender>('男')
  const gender = computed<GuideGender>({
    get: () => (guide.value ? guideGender(guide.value) : draftGender.value),
    set: (value) => {
      if (!guide.value) draftGender.value = value
      else if (guideGender(guide.value) !== value) void persistField('gender', value)
    }
  })
  const nameError = ref('')
  const roleError = ref('')
  const photoSlots = [
    { key: 'avatar', label: '全身照' },
    { key: 'threeView', label: '三视图' },
    { key: 'faceCloseup', label: '脸部特写' }
  ] as const
  type PhotoSlot = (typeof photoSlots)[number]
  type PhotoKey = PhotoSlot['key']
  const draftPhotos = ref<Partial<Record<PhotoKey, string>>>({})
  const photos = computed(() => guide.value ?? draftPhotos.value)
  const photoError = ref('')
  const previewPhoto = ref<string>()
  const loadingSlot = ref<PhotoKey>()
  let active = true
  let roleNoticeTimer: number | undefined
  onBeforeUnmount(() => {
    roleEditor.value?.flush()
    active = false
    if (roleNoticeTimer !== undefined) announceRoleSaved()
  })

  const fieldLabels = { name: '名称', gender: '性别', role: '角色设定' } as const
  type Identity = (typeof sceneState.identities)[number]

  function cancelRoleNotice() {
    window.clearTimeout(roleNoticeTimer)
    roleNoticeTimer = undefined
  }

  function announceRoleSaved() {
    cancelRoleNotice()
    ElMessage.success('角色设定已保存')
  }

  async function persistField<K extends keyof typeof fieldLabels>(key: K, value: Identity[K]) {
    const current = guide.value
    if (!current || current[key] === value) return
    const previous = current[key]
    current[key] = value
    // The scene store writes to localStorage in its Vue watcher.
    await nextTick()
    if (current[key] !== value) return
    if (storageStatus.failed) {
      if (previous === undefined) delete current[key]
      else current[key] = previous
      ElMessage.error({
        message: `${fieldLabels[key]}保存失败，请检查本地存储空间后重试`,
        grouping: true
      })
      return
    }
    if (key === 'role' && active) {
      cancelRoleNotice()
      roleNoticeTimer = window.setTimeout(announceRoleSaved, 1200)
    } else {
      ElMessage.success(`${fieldLabels[key]}已保存`)
    }
  }

  async function selectPhoto({ key, label }: PhotoSlot, event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file || loadingSlot.value) return
    photoError.value = ''
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      photoError.value = '请选择 PNG、JPG 或 WebP 图片'
      return
    }
    loadingSlot.value = key
    const url = URL.createObjectURL(file)
    try {
      const image = new Image()
      image.src = url
      await image.decode()
      if (!active) return
      const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas unavailable')
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      const src = canvas.toDataURL('image/webp', 0.88)
      if (guide.value) {
        const current = guide.value
        const previous = current[key]
        if (previous === src) return
        current[key] = src
        await nextTick()
        if (storageStatus.failed) {
          if (previous === undefined) delete current[key]
          else current[key] = previous
          photoError.value = '本地空间不足，请选择较小的图片'
        } else {
          ElMessage.success(`${label}已保存`)
        }
      } else {
        draftPhotos.value[key] = src
      }
    } catch {
      photoError.value = '无法读取这张图片，请重新选择'
    } finally {
      URL.revokeObjectURL(url)
      loadingSlot.value = undefined
    }
  }

  function saveField(field: 'name' | 'role') {
    if (field === 'name') {
      const value = name.value.trim()
      nameError.value = !value
        ? '请输入数字人名称'
        : sceneState.identities.some(
              (item) => item.id !== props.guideId && item.name.trim() === value
            )
          ? '数字人名称已存在'
          : ''
      if (!nameError.value) {
        name.value = value
        void persistField('name', value)
      }
    } else {
      roleError.value = role.value.trim() ? '' : '请输入角色设定'
      if (!roleError.value) void persistField('role', role.value)
    }
  }

  function updateRole(value: string) {
    cancelRoleNotice()
    role.value = value
    saveField('role')
  }

  async function save() {
    await nextTick()
    roleEditor.value?.flush()
    saveField('name')
    saveField('role')
    if (props.guideId || nameError.value || roleError.value || loadingSlot.value) return
    const id = crypto.randomUUID()
    sceneState.identities.push({
      id,
      name: name.value,
      gender: gender.value,
      role: role.value,
      enabled: true,
      ...draftPhotos.value,
      avatar: draftPhotos.value.avatar || defaultAvatar,
      voice: '温暖自然',
      rate: 1,
      full: '',
      half: '',
      sprite: ''
    })
    await nextTick()
    if (storageStatus.failed) {
      sceneState.identities = sceneState.identities.filter((item) => item.id !== id)
      photoError.value = '本地空间不足，无法保存数字人'
      return
    }
    ElMessage.success('数字人已创建')
    void router.replace({ name: 'AiDigitalDetail', params: { id } })
  }
</script>

<style scoped>
  .identity-fields {
    display: grid;
    gap: var(--guide-section-gap, 20px);
    margin-top: var(--guide-section-gap, 20px);
  }

  .identity-fields :deep(.el-form-item) {
    min-width: 0;
    margin: 0;
  }

  .identity-fields :deep(.el-form-item__label),
  .photo-field legend {
    margin-bottom: 8px;
    font-size: var(--guide-label-size, 14px);
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  .identity-fields > .el-button {
    justify-self: start;
  }

  .role-editor {
    --role-tool-size: 24px;

    width: 100%;
    min-width: 0;
    container: role-editor / inline-size;
    transition:
      border-color 0.15s,
      box-shadow 0.15s;
  }

  .role-editor:focus-within {
    border-color: var(--el-color-primary);
    box-shadow: 0 0 0 2px var(--el-color-primary-light-9);
  }

  .role-editor :deep(.milkdown) {
    --crepe-color-background: var(--el-bg-color);
    --crepe-color-on-background: var(--el-text-color-primary);
    --crepe-color-outline: var(--el-text-color-secondary);
    --crepe-font-default: inherit;
    --crepe-font-title: inherit;

    max-height: clamp(360px, 54vh, 580px);
    overflow: hidden auto;
  }

  .role-editor :deep(.ProseMirror) {
    min-height: calc(15 * 1.6em + 24px);

    /* Two tools, their 2px gap, Crepe's 16px block offset and an 8px inset. */
    padding: 16px calc(2 * var(--role-tool-size) + 26px);
    font-size: 14px;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }

  .role-editor :deep(.ProseMirror :is(h1, h2, h3, h4, h5, h6)) {
    margin-block: 1em 0.25em;
    font-size: 1.1em;
    font-weight: 600;
    line-height: 1.5;
  }

  .role-editor :deep(.ProseMirror h1) {
    font-size: 1.4em;
  }

  .role-editor :deep(.ProseMirror h2) {
    font-size: 1.2em;
  }

  .role-editor :deep(.ProseMirror > :first-child) {
    margin-top: 0;
  }

  .role-editor :deep(.ProseMirror p) {
    line-height: 1.7;
  }

  .role-editor :deep(.milkdown-block-handle) {
    transition: opacity 0.12s;
  }

  .role-editor :deep(.milkdown-block-handle .operation-item) {
    display: grid;
    place-items: center;
    width: var(--role-tool-size);
    height: var(--role-tool-size);
    padding: 0;
  }

  .role-editor :deep(.milkdown-block-handle svg) {
    display: block;
    width: 18px;
    height: 18px;
  }

  @container role-editor (max-width: 360px) {
    .role-editor :deep(.ProseMirror) {
      padding-inline: calc(var(--role-tool-size) + 24px);
    }

    .role-editor :deep(.milkdown-block-handle) {
      flex-direction: column;
    }
  }

  .photo-field {
    min-width: 0;
    padding: 0;
    margin: 0;
    border: 0;
  }

  .photo-field legend {
    padding: 0;
  }

  .photo-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr));
    gap: 12px;
  }

  .photo-grid figure {
    min-width: 0;
    margin: 0;
    overflow: hidden;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: var(--guide-card-radius, 12px);
  }

  .photo-grid figcaption {
    padding: 8px;
    font-size: 13px;
    font-weight: 500;
    color: var(--el-text-color-regular);
    text-align: center;
  }

  .photo-error {
    margin: 8px 0 0;
    font-size: 12px;
    color: var(--el-color-danger);
  }

  .portrait-picker {
    position: relative;
    display: grid;
    grid-template-rows: repeat(2, minmax(0, 1fr));
    width: 100%;
    aspect-ratio: 2 / 3;
    overflow: hidden;
    background: #f0f2f5;
  }

  .portrait-picker img {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .photo-action {
    position: relative;
    display: grid;
    place-items: center;
    padding: 0;
    font: inherit;
    cursor: pointer;
    background: transparent;
    border: 0;
    transition: background-color 0.15s;
  }

  .view-photo:enabled {
    cursor: zoom-in;
  }

  .view-photo:disabled {
    cursor: default;
  }

  .upload-photo input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    cursor: pointer;
    opacity: 0;
  }

  .photo-action:focus-visible,
  .upload-photo:focus-within {
    outline: 2px solid var(--el-color-primary);
    outline-offset: -2px;
  }

  .photo-action span {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    padding: 5px 10px;
    font-size: 13px;
    line-height: 20px;
    color: #fff;
    background: rgb(25 34 48 / 84%);
    border-radius: 20px;
    opacity: 0;
    transition: opacity 0.15s;
  }

  .empty-photo-icon {
    align-self: end;
    font-size: 28px;
    color: #8a96a7;
  }

  .empty .upload-photo span {
    align-self: start;
    margin-top: 8px;
    color: #344358;
    background: #fff;
  }

  .photo-action:is(:hover, :focus-within):not(:disabled) {
    background-color: rgb(25 34 48 / 10%);
  }

  .portrait-picker:is(:hover, :focus-within, .empty) span {
    opacity: 1;
  }

  @media (hover: none) {
    .photo-action span {
      opacity: 1;
    }
  }
</style>
