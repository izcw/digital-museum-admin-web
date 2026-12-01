<template>
  <ElForm class="identity-fields" label-position="top" @submit.prevent="save">
    <ElFormItem label="名称" required :error="nameError">
      <ElInput v-model="name" aria-label="名称" maxlength="40" @change="saveField('name')" />
    </ElFormItem>
    <ElFormItem label="角色设定" required :error="roleError">
      <ElInput
        v-model="role"
        aria-label="角色设定"
        type="textarea"
        :rows="3"
        @change="saveField('role')"
      />
    </ElFormItem>
    <ElFormItem label="性别">
      <ElRadioGroup v-model="gender" aria-label="性别">
        <ElRadioButton v-for="option in guideGenderOptions" :key="option" :value="option">{{
          option
        }}</ElRadioButton>
      </ElRadioGroup>
    </ElFormItem>
    <ElFormItem label="全身照" :error="portraitError">
      <button
        class="portrait-picker"
        type="button"
        :class="{ empty: !portrait }"
        :aria-label="portrait ? '更换全身照' : '上传全身照'"
        :disabled="loadingPortrait"
        @click="fileInput?.click()"
      >
        <img v-if="portrait" :src="portrait" alt="数字人卡片全身照预览" />
        <span>{{ loadingPortrait ? '正在读取…' : portrait ? '更换全身照' : '上传全身照' }}</span>
      </button>
      <input
        ref="fileInput"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        @change="selectPortrait"
      />
    </ElFormItem>
    <ElButton v-if="!guideId" type="primary" native-type="submit" :disabled="loadingPortrait"
      >创建数字人</ElButton
    >
  </ElForm>
</template>

<script setup lang="ts">
  import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
  import { useRouter } from 'vue-router'
  import defaultAvatar from '@/assets/images/avatar/avatar1.webp'
  import {
    sceneState,
    guideGender,
    guideGenderOptions,
    storageStatus,
    type GuideGender
  } from '../../shared/scene-store'

  const props = defineProps<{ guideId?: string }>()
  const router = useRouter()
  const guide = computed(() => sceneState.identities.find((item) => item.id === props.guideId))
  const name = ref(guide.value?.name ?? '')
  const role = ref(guide.value?.role ?? '')
  const draftGender = ref<GuideGender>('男')
  const gender = computed<GuideGender>({
    get: () => (guide.value ? guideGender(guide.value) : draftGender.value),
    set: (value) => {
      if (guide.value) guide.value.gender = value
      else draftGender.value = value
    }
  })
  const nameError = ref('')
  const roleError = ref('')
  const fileInput = ref<HTMLInputElement>()
  const draftPortrait = ref('')
  const portrait = computed(() => guide.value?.avatar || draftPortrait.value)
  const portraitError = ref('')
  const loadingPortrait = ref(false)
  let active = true
  onBeforeUnmount(() => {
    active = false
  })

  async function selectPortrait(event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file || loadingPortrait.value) return
    portraitError.value = ''
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      portraitError.value = '请选择 PNG、JPG 或 WebP 图片'
      return
    }
    loadingPortrait.value = true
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
        const previous = current.avatar
        current.avatar = src
        await nextTick()
        if (storageStatus.failed) {
          current.avatar = previous
          portraitError.value = '本地空间不足，请选择较小的全身照'
        }
      } else {
        draftPortrait.value = src
      }
    } catch {
      portraitError.value = '无法读取这张图片，请重新选择'
    } finally {
      URL.revokeObjectURL(url)
      loadingPortrait.value = false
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
        if (guide.value) guide.value.name = value
      }
    } else {
      const value = role.value.trim()
      roleError.value = value ? '' : '请输入角色设定'
      if (value) {
        role.value = value
        if (guide.value) guide.value.role = value
      }
    }
  }

  async function save() {
    saveField('name')
    saveField('role')
    if (props.guideId || nameError.value || roleError.value || loadingPortrait.value) return
    const id = crypto.randomUUID()
    sceneState.identities.push({
      id,
      name: name.value,
      gender: gender.value,
      role: role.value,
      enabled: true,
      avatar: draftPortrait.value || defaultAvatar,
      voice: '温暖自然',
      rate: 1,
      full: '',
      half: '',
      sprite: ''
    })
    await nextTick()
    if (storageStatus.failed) {
      sceneState.identities = sceneState.identities.filter((item) => item.id !== id)
      portraitError.value = '本地空间不足，无法保存数字人'
      return
    }
    void router.replace({ name: 'AiDigitalDetail', params: { id } })
  }
</script>

<style scoped>
  .identity-fields {
    margin-top: 18px;
  }

  .portrait-picker {
    position: relative;
    width: min(210px, 100%);
    aspect-ratio: 2 / 3;
    padding: 0;
    overflow: hidden;
    color: var(--el-text-color-regular);
    cursor: pointer;
    background: #f0f2f5;
    border: 0;
    border-radius: 12px;
  }

  .portrait-picker img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .portrait-picker span {
    position: absolute;
    inset: auto 0 0;
    padding: 9px;
    color: white;
    background: rgb(23 33 46 / 72%);
    opacity: 0;
    transition: opacity 0.15s;
  }

  .portrait-picker.empty span {
    inset: 0;
    display: grid;
    place-items: center;
    color: var(--el-color-primary);
    background: transparent;
  }

  .portrait-picker:is(:hover, :focus-visible, :disabled, .empty) span {
    opacity: 1;
  }

  @media (hover: none) {
    .portrait-picker span {
      opacity: 1;
    }
  }
</style>
