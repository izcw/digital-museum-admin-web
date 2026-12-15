<template>
  <ElForm class="identity-fields" label-position="top" @submit.prevent="save">
    <ElFormItem :label="uiText('名称')" required :error="nameError">
      <ElInput
        v-model="name"
        :aria-label="uiText('名称')"
        maxlength="40"
        @change="saveField('name')"
      />
    </ElFormItem>
    <ElFormItem :label="uiText('性别')">
      <ElRadioGroup v-model="gender" :aria-label="uiText('性别')">
        <ElRadio v-for="option in guideGenderOptions" :key="option" :value="option">{{
          uiText(option)
        }}</ElRadio>
      </ElRadioGroup>
    </ElFormItem>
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
        @click="
          updateRole(
            '身份与受众：博物馆导览员，面向初次参观的观众。\n讲解风格：用短句说明展品细节，比较时分述，指引前核对展品方位。\n全身表现：平视观众，手势集中在腰胸之间，短答保持自然站姿。'
          )
        "
        >{{ uiText('使用导览角色模板') }}</ElButton
      >
    </ElFormItem>
    <fieldset class="photo-field">
      <legend>{{ uiText('形象照片') }}</legend>
      <div class="photo-grid">
        <GuidePhotoCard
          v-for="slot in photoSlots"
          :key="slot.key"
          :label="slot.label"
          :src="photos[slot.key]"
          :disabled="!!loadingSlot || syncingMaterials"
          :loading="loadingSlot === slot.key"
          @select="selectPhoto(slot, $event)"
        />
      </div>
      <p v-if="photoError" class="photo-error" role="alert">{{ photoError }}</p>
    </fieldset>
    <ElButton
      v-if="!guideId"
      type="primary"
      native-type="submit"
      :loading="syncingMaterials"
      :disabled="!!loadingSlot"
      >{{ uiText('创建数字人') }}</ElButton
    >
  </ElForm>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { createGuideId } from './guide-uuid'
  import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
  import { useRouter } from 'vue-router'
  import { ElMessage } from 'element-plus'
  import GuidePhotoCard from './GuidePhotoCard.vue'
  import {
    ensureMotionMaterials,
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
    { key: 'avatar', label: uiText('全身照') },
    { key: 'threeView', label: uiText('三视图') },
    { key: 'faceCloseup', label: uiText('脸部特写') }
  ] as const
  type PhotoSlot = (typeof photoSlots)[number]
  type PhotoKey = PhotoSlot['key']
  const draftPhotos = ref<Partial<Record<PhotoKey, string>>>({})
  const draftFiles: Partial<Record<PhotoKey, File>> = {}
  const photos = computed(() => guide.value ?? draftPhotos.value)
  const photoError = ref('')
  const loadingSlot = ref<PhotoKey>()
  const syncingMaterials = ref(false)
  onMounted(async () => {
    if (!guide.value || syncingMaterials.value) return
    syncingMaterials.value = true
    try {
      const current = guide.value
      const saved = await ensureMotionMaterials({ ...current })
      Object.assign(current, {
        avatar: saved.avatar || current.avatar,
        threeView: saved.threeView,
        faceCloseup: saved.faceCloseup
      })
    } catch {
      photoError.value = uiText('照片尚未同步，请检查网络和登录状态后重新打开形象页')
    } finally {
      syncingMaterials.value = false
    }
  })
  let active = true
  let roleNoticeTimer: number | undefined
  onBeforeUnmount(() => {
    roleEditor.value?.flush()
    active = false
    if (roleNoticeTimer !== undefined) announceRoleSaved()
  })

  const fieldLabels = {
    name: uiText('名称'),
    gender: uiText('性别'),
    role: uiText('角色设定')
  } as const
  type Identity = (typeof sceneState.identities)[number]

  function cancelRoleNotice() {
    window.clearTimeout(roleNoticeTimer)
    roleNoticeTimer = undefined
  }

  function announceRoleSaved() {
    cancelRoleNotice()
    ElMessage.success(uiText('角色设定已保存'))
  }

  async function persistField<K extends keyof typeof fieldLabels>(key: K, value: Identity[K]) {
    const current = guide.value
    if (!current || current[key] === value) return
    const previous = current[key]
    current[key] = value
    await waitForGuideSave()
    if (current[key] !== value) return
    if (storageStatus.failed) {
      if (previous === undefined) delete current[key]
      else current[key] = previous
      ElMessage.error({
        message: uiText('{0}保存失败，请检查服务端连接后重试', fieldLabels[key]),
        grouping: true
      })
      return
    }
    if (key === 'role' && active) {
      cancelRoleNotice()
      roleNoticeTimer = window.setTimeout(announceRoleSaved, 1200)
    } else {
      ElMessage.success(uiText('{0}已保存', fieldLabels[key]))
    }
  }

  async function selectPhoto({ key, label }: PhotoSlot, event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file || loadingSlot.value) return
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
      if (guide.value) {
        const current = guide.value
        const previous = current[key]
        const saved = await syncMotionMaterials({ ...current, [key]: src }, { [key]: file })
        current[key] = saved[key] || src
        await waitForGuideSave()
        if (storageStatus.failed) {
          if (previous === undefined) delete current[key]
          else current[key] = previous
          photoError.value = uiText('照片未保存到服务端')
        } else {
          ElMessage.success(uiText('{0}已保存', label))
        }
      } else {
        draftFiles[key] = file
        draftPhotos.value[key] = src
      }
    } catch {
      photoError.value = uiText('照片未保存，请检查图片、网络和登录状态后重试')
    } finally {
      URL.revokeObjectURL(url)
      loadingSlot.value = undefined
    }
  }

  function saveField(field: 'name' | 'role') {
    if (field === 'name') {
      const value = name.value.trim()
      nameError.value = !value
        ? uiText('请输入数字人名称')
        : sceneState.identities.some(
              (item) => item.id !== props.guideId && item.name.trim() === value
            )
          ? uiText('数字人名称已存在')
          : ''
      if (!nameError.value) {
        name.value = value
        void persistField('name', value)
      }
    } else {
      roleError.value = role.value.trim() ? '' : uiText('请输入角色设定')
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
    if (
      props.guideId ||
      nameError.value ||
      roleError.value ||
      loadingSlot.value ||
      syncingMaterials.value
    )
      return
    const id = createGuideId()
    syncingMaterials.value = true
    try {
      const saved = await syncMotionMaterials(
        {
          ...draftPhotos.value,
          id,
          name: name.value,
          avatar: draftPhotos.value.avatar || defaultAvatar
        },
        draftFiles
      )
      draftPhotos.value = {
        avatar: saved.avatar,
        threeView: saved.threeView,
        faceCloseup: saved.faceCloseup
      }
    } catch {
      photoError.value = uiText('照片未保存，请检查网络和登录状态后重试')
      return
    } finally {
      syncingMaterials.value = false
    }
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
    await waitForGuideSave()
    if (storageStatus.failed) {
      sceneState.identities = sceneState.identities.filter((item) => item.id !== id)
      photoError.value = uiText('数字人未保存到服务端')
      return
    }
    ElMessage.success(uiText('数字人已创建'))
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

  .photo-error {
    margin: 8px 0 0;
    font-size: 12px;
    color: var(--el-color-danger);
  }
</style>
