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
    <ElButton v-if="!guideId" type="primary" native-type="submit">创建数字人</ElButton>
  </ElForm>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import { useRouter } from 'vue-router'
  import defaultAvatar from '@/assets/images/avatar/avatar1.webp'
  import { sceneState } from '../../shared/scene-store'

  const props = defineProps<{ guideId?: string }>()
  const router = useRouter()
  const guide = computed(() => sceneState.identities.find((item) => item.id === props.guideId))
  const name = ref(guide.value?.name ?? '')
  const role = ref(guide.value?.role ?? '')
  const nameError = ref('')
  const roleError = ref('')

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

  function save() {
    saveField('name')
    saveField('role')
    if (props.guideId || nameError.value || roleError.value) return
    const id = crypto.randomUUID()
    sceneState.identities.push({
      id,
      name: name.value,
      role: role.value,
      enabled: true,
      avatar: defaultAvatar,
      voice: '温暖自然',
      rate: 1,
      full: '',
      half: '',
      sprite: ''
    })
    void router.replace({ name: 'AiDigitalDetail', params: { id } })
  }
</script>

<style scoped>
  .identity-fields {
    margin-top: 18px;
  }
</style>
