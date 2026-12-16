<template>
  <ArtSearchBar
    ref="searchBarRef"
    v-model="formData"
    :items="formItems"
    :rules="rules"
    @reset="handleReset"
    @search="handleSearch"
  >
  </ArtSearchBar>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { roleTitle } from '../accounts'
  interface Props {
    modelValue: Api.SystemManage.UserSearchParams
    options?: Api.SystemManage.UserOptions
  }
  interface Emits {
    (e: 'update:modelValue', value: Api.SystemManage.UserSearchParams): void
    (e: 'search', params: Api.SystemManage.UserSearchParams): void
    (e: 'reset'): void
  }
  const props = withDefaults(defineProps<Props>(), { options: () => ({ roles: [], schools: [] }) })
  const emit = defineEmits<Emits>()

  // 表单数据双向绑定
  const searchBarRef = ref()
  const formData = computed({
    get: () => props.modelValue,
    set: (val) => emit('update:modelValue', val)
  })

  // 校验规则
  const rules = {
    // userName: [{ required: true, message: '请输入用户名', trigger: 'blur' }]
  }

  const statusOptions = [
    { label: uiText('启用'), value: 'enabled' },
    { label: uiText('停用'), value: 'disabled' }
  ]
  // 表单配置
  const formItems = computed(() => [
    {
      label: uiText('用户名'),
      key: 'userName',
      type: 'input',
      placeholder: uiText('请输入用户名'),
      clearable: true
    },
    {
      label: uiText('角色'),
      key: 'roleCode',
      type: 'select',
      props: {
        placeholder: uiText('请选择角色'),
        clearable: true,
        filterable: true,
        options: props.options.roles.map((role) => ({
          label: roleTitle(role.code, role.name),
          value: role.code
        }))
      }
    },
    {
      label: uiText('所属学校'),
      key: 'schoolId',
      type: 'select',
      props: {
        placeholder: uiText('请选择所属学校'),
        clearable: true,
        filterable: true,
        options: props.options.schools.map((school) => ({ label: school.name, value: school.id }))
      }
    },
    {
      label: uiText('手机号'),
      key: 'userPhone',
      type: 'input',
      props: { placeholder: uiText('请输入手机号'), maxlength: '25' }
    },
    {
      label: uiText('邮箱'),
      key: 'userEmail',
      type: 'input',
      props: { placeholder: uiText('请输入邮箱') }
    },
    {
      label: uiText('状态'),
      key: 'status',
      type: 'select',
      props: {
        placeholder: uiText('请选择状态'),
        options: statusOptions
      }
    },
    {
      label: uiText('性别'),
      key: 'userGender',
      type: 'radiogroup',
      props: {
        options: [
          { label: uiText('未知'), value: 'unknown' },
          { label: uiText('男'), value: 'male' },
          { label: uiText('女'), value: 'female' }
        ]
      }
    }
  ])

  // 事件
  function handleReset() {
    emit('reset')
  }

  async function handleSearch(params: Api.SystemManage.UserSearchParams) {
    await searchBarRef.value.validate()
    emit('search', params)
  }
</script>
