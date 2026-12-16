<template>
  <ArtEditorDialog
    v-model="visible"
    :title="guideId ? uiText('编辑数字人') : uiText('新增数字人')"
    :saving="saving"
    :disabled="loading || !!loadingSlot || unavailable"
    :save-text="guideId ? uiText('保存') : uiText('创建数字人')"
    :is-dirty="isDirty"
    @save="save"
    @closed="emit('closed')"
  >
    <ElForm class="identity-fields" label-width="104px" @submit.prevent="save">
      <ElRow :gutter="18">
        <ElCol :xs="24" :sm="12">
          <ElFormItem :label="uiText('名称')" required :error="nameError">
            <ElInput
              v-model="name"
              :aria-label="uiText('名称')"
              :placeholder="uiText('请输入数字人名称')"
              maxlength="40"
              @input="nameError = ''"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :xs="24" :sm="12">
          <ElFormItem :label="uiText('性别')">
            <ElRadioGroup v-model="gender" :aria-label="uiText('性别')">
              <ElRadio v-for="option in guideGenderOptions" :key="option" :value="option">{{
                uiText(option)
              }}</ElRadio>
            </ElRadioGroup>
          </ElFormItem>
        </ElCol>
      </ElRow>
      <ElFormItem :label="uiText('角色设定')" required :error="roleError">
        <MarkdownEditor
          ref="roleEditor"
          class="role-editor"
          :label="uiText('角色设定')"
          :placeholder="uiText('描述人物的性格、气质和说话方式')"
          :model-value="role"
          @update:model-value="updateRole"
        />
        <ElButton
          v-if="!role.trim()"
          link
          type="primary"
          class="template-button"
          @click="
            updateRole(
              '身份与受众：博物馆导览员，面向初次参观的观众。\n讲解风格：用短句说明展品细节，比较时分述，指引前核对展品方位。\n全身表现：平视观众，手势集中在腰胸之间，短答保持自然站姿。'
            )
          "
          >{{ uiText('使用导览角色模板') }}</ElButton
        >
      </ElFormItem>
      <ElFormItem class="photo-field" :label="uiText('形象照片')">
        <div v-loading="loading" class="photo-grid">
          <GuidePhotoCard
            v-for="slot in photoSlots"
            :key="slot.key"
            :label="slot.label"
            :src="photos[slot.key]"
            :disabled="!!loadingSlot || loading || saving || unavailable"
            :loading="loadingSlot === slot.key"
            @select="selectPhoto(slot.key, $event)"
          />
        </div>
        <p v-if="photoError" class="photo-error" role="alert">{{ photoError }}</p>
      </ElFormItem>
    </ElForm>
  </ArtEditorDialog>
</template>

<script setup lang="ts">
  import { defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
  import { ElMessage } from 'element-plus'
  import ArtEditorDialog from '@/components/business/ArtEditorDialog.vue'
  import { uiText } from '@/locales/labels'
  import { createGuideId } from './guide-uuid'
  import GuidePhotoCard from './GuidePhotoCard.vue'
  import {
    readDraftMotionPhotos,
    syncMotionMaterials
  } from '../../shared/guide-runtime-publication'
  import defaultAvatar from '@/assets/images/avatar/avatar1.webp'
  import {
    sceneState,
    guideGender,
    guideGenderOptions,
    storageStatus,
    waitForGuideSave,
    type GuideGender
  } from '../../shared/scene-store'

  const MarkdownEditor = defineAsyncComponent(
    () => import('../../knowledge/components/MarkdownEditor.vue')
  )
  const props = defineProps<{ guideId?: string }>()
  const emit = defineEmits<{ created: [id: string]; closed: [] }>()
  const visible = ref(true)
  const guide = sceneState.identities.find((item) => item.id === props.guideId)
  const id = props.guideId || createGuideId()
  const initial = {
    name: guide?.name ?? '',
    role: guide?.role ?? '',
    gender: guide ? guideGender(guide) : ('男' as GuideGender)
  }
  const name = ref(initial.name)
  const role = ref(initial.role)
  const gender = ref<GuideGender>(initial.gender)
  const roleEditor = ref<InstanceType<typeof MarkdownEditor>>()
  const nameError = ref('')
  const roleError = ref('')
  const photoSlots = [
    { key: 'avatar', label: uiText('全身照') },
    { key: 'threeView', label: uiText('三视图') },
    { key: 'faceCloseup', label: uiText('脸部特写') }
  ] as const
  type PhotoKey = (typeof photoSlots)[number]['key']
  const photos = ref<Partial<Record<PhotoKey, string>>>({
    avatar: guide?.avatar,
    threeView: guide?.threeView,
    faceCloseup: guide?.faceCloseup
  })
  const files: Partial<Record<PhotoKey, File>> = {}
  const photoError = ref('')
  const loadingSlot = ref<PhotoKey>()
  const loading = ref(!!props.guideId)
  const saving = ref(false)
  const unavailable = ref(false)
  let active = true
  onBeforeUnmount(() => {
    active = false
  })

  onMounted(async () => {
    if (!props.guideId) return
    try {
      if (!guide) {
        unavailable.value = true
        photoError.value = uiText('此数字人不存在或已删除')
        return
      }
      const saved = await readDraftMotionPhotos(id)
      if (saved && active) {
        photos.value = {
          avatar: saved.avatar || guide.avatar,
          threeView: saved.threeView,
          faceCloseup: saved.faceCloseup
        }
      }
    } catch {
      unavailable.value = true
      photoError.value = uiText('照片尚未同步，请检查网络和登录状态后重新打开形象页')
    } finally {
      loading.value = false
    }
  })

  function isDirty() {
    roleEditor.value?.flush()
    return (
      name.value !== initial.name ||
      role.value !== initial.role ||
      gender.value !== initial.gender ||
      !!loadingSlot.value ||
      Object.keys(files).length > 0
    )
  }

  async function selectPhoto(key: PhotoKey, event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file || loadingSlot.value || saving.value || loading.value) return
    photoError.value = ''
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      photoError.value = uiText('请选择 PNG、JPG 或 WebP 图片')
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
      files[key] = file
      photos.value[key] = src
    } catch {
      photoError.value = uiText('照片未保存，请检查图片、网络和登录状态后重试')
    } finally {
      URL.revokeObjectURL(url)
      loadingSlot.value = undefined
    }
  }

  function updateRole(value: string) {
    role.value = value
    if (value.trim()) roleError.value = ''
  }

  async function save() {
    if (saving.value || loading.value || loadingSlot.value || unavailable.value || !visible.value)
      return
    roleEditor.value?.flush()
    name.value = name.value.trim()
    nameError.value = !name.value
      ? uiText('请输入数字人名称')
      : sceneState.identities.some((item) => item.id !== id && item.name.trim() === name.value)
        ? uiText('数字人名称已存在')
        : ''
    roleError.value = role.value.trim() ? '' : uiText('请输入角色设定')
    if (nameError.value || roleError.value) return
    if (guide && !isDirty()) {
      visible.value = false
      return
    }

    saving.value = true
    photoError.value = ''
    try {
      if (!guide || name.value !== initial.name || Object.keys(files).length > 0) {
        const saved = await syncMotionMaterials(
          {
            ...photos.value,
            id,
            name: name.value,
            avatar: photos.value.avatar || defaultAvatar
          },
          files
        )
        photos.value = {
          avatar: saved.avatar || photos.value.avatar,
          threeView: saved.threeView,
          faceCloseup: saved.faceCloseup
        }
      }
      if (!active) return
      const fields = {
        ...photos.value,
        avatar: photos.value.avatar || defaultAvatar,
        name: name.value,
        role: role.value,
        gender: gender.value
      }
      const previous = guide && { ...guide }
      if (guide) {
        Object.assign(guide, fields)
      } else {
        sceneState.identities.push({
          ...fields,
          id,
          enabled: true,
          voice: '温暖自然',
          rate: 1,
          full: '',
          half: '',
          sprite: ''
        })
      }
      await waitForGuideSave()
      if (storageStatus.failed) {
        if (guide) Object.assign(guide, previous)
        else sceneState.identities = sceneState.identities.filter((item) => item.id !== id)
        photoError.value = uiText('数字人未保存到服务端')
        return
      }
      if (!active) return
      ElMessage.success(guide ? uiText('{0}已更新', uiText('数字人')) : uiText('数字人已创建'))
      visible.value = false
      if (!guide) emit('created', id)
    } catch {
      photoError.value = uiText('照片未保存，请检查网络和登录状态后重试')
    } finally {
      saving.value = false
    }
  }
</script>

<style scoped>
  .template-button {
    margin-top: 8px;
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
  }

  .role-editor :deep(.ProseMirror) {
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
    margin-bottom: 0;
  }

  .photo-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    width: 100%;
    line-height: 1.5;
  }

  .photo-grid :deep(.portrait-picker) {
    height: clamp(128px, 20vh, 192px);
    aspect-ratio: auto;
    background: var(--el-fill-color-light);
  }

  @media (width <= 500px) {
    .photo-grid {
      grid-template-columns: 1fr;
    }
  }

  .photo-error {
    margin: 8px 0 0;
    font-size: 12px;
    color: var(--el-color-danger);
  }
</style>
