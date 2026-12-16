<template>
  <ElDialog
    v-model="dialogVisible"
    :title="type === 'add' ? uiText('新增用户') : uiText('编辑用户')"
    width="min(680px, 94vw)"
    destroy-on-close
    :show-close="!loading"
    :close-on-press-escape="!loading"
    align-center
    :close-on-click-modal="false"
  >
    <ElForm
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-position="top"
      :disabled="loading"
      class="grid grid-cols-1 sm:grid-cols-2 gap-x-5 max-h-[65vh] overflow-y-auto px-1"
    >
      <ElFormItem class="sm:col-span-2">
        <AvatarPicker v-model="formData.avatar" v-model:busy="avatarBusy" :disabled="loading" />
      </ElFormItem>
      <ElFormItem :label="uiText('用户名')" prop="userName">
        <ElInput v-model="formData.userName" maxlength="32" :placeholder="uiText('请输入用户名')" />
      </ElFormItem>
      <ElFormItem :label="uiText('角色')" prop="userRoles">
        <ElSelect
          v-model="formData.userRoles"
          multiple
          clearable
          filterable
          collapse-tags
          collapse-tags-tooltip
          :disabled="isSelf || optionsLoading"
          class="w-full"
          :loading="optionsLoading"
          :placeholder="uiText('请选择角色')"
        >
          <ElOption
            v-for="role in options.roles"
            :key="role.code"
            :value="role.code"
            :label="roleTitle(role.code, role.name)"
            :disabled="roleUnavailable(formData.userRoles, role.code, role.status === 'enabled')"
          />
        </ElSelect>
      </ElFormItem>
      <ElFormItem
        v-if="schoolAccount"
        :label="uiText('所属学校')"
        prop="schoolId"
        class="sm:col-span-2"
      >
        <ElSelect
          v-model="formData.schoolId"
          filterable
          :placeholder="uiText('请选择所属学校')"
          :loading="optionsLoading"
          class="w-full"
        >
          <ElOption
            v-for="school in options.schools"
            :key="school.id"
            :value="school.id"
            :label="school.name"
            :disabled="school.status !== 'enabled' && school.id !== userData?.schoolId"
          >
            {{ school.name }} · {{ school.code }}
          </ElOption>
        </ElSelect>
      </ElFormItem>
      <ElFormItem :label="uiText('邮箱')" prop="userEmail">
        <ElInput v-model="formData.userEmail" maxlength="254" :placeholder="uiText('请输入邮箱')" />
      </ElFormItem>
      <ElFormItem :label="uiText('密码')" prop="password">
        <ElInput
          v-model="formData.password"
          type="password"
          show-password
          maxlength="128"
          autocomplete="new-password"
          :placeholder="type === 'add' ? uiText('至少 8 位') : uiText('不修改请留空')"
        />
      </ElFormItem>
      <ElFormItem :label="uiText('姓名')" prop="realName">
        <ElInput
          v-model.trim="formData.realName"
          maxlength="50"
          :placeholder="uiText('请输入姓名')"
        />
      </ElFormItem>
      <ElFormItem :label="uiText('昵称')" prop="nickName">
        <ElInput v-model="formData.nickName" maxlength="20" :placeholder="uiText('请输入昵称')" />
      </ElFormItem>
      <ElFormItem :label="schoolAccount ? uiText('联系电话') : uiText('手机号')" prop="userPhone">
        <ElInput
          v-model="formData.userPhone"
          :maxlength="schoolAccount ? 25 : 11"
          :placeholder="schoolAccount ? uiText('请输入联系电话') : uiText('请输入 11 位手机号')"
        />
      </ElFormItem>
      <ElFormItem :label="uiText('性别')" prop="userGender">
        <ElSelect v-model="formData.userGender" class="w-full">
          <ElOption :label="uiText('未知')" value="unknown" />
          <ElOption :label="uiText('男')" value="male" />
          <ElOption :label="uiText('女')" value="female" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem :label="uiText('状态')" prop="status">
        <ElRadioGroup v-model="formData.status" :disabled="isSelf">
          <ElRadio value="enabled">{{ uiText('启用') }}</ElRadio>
          <ElRadio value="disabled">{{ uiText('停用') }}</ElRadio>
        </ElRadioGroup>
      </ElFormItem>
    </ElForm>

    <template #footer>
      <ElButton :disabled="loading" @click="dialogVisible = false">{{ uiText('取消') }}</ElButton>
      <ElButton
        type="primary"
        :loading="loading"
        :disabled="avatarBusy || optionsLoading || !options.roles.length"
        @click="handleSubmit"
        >{{ uiText('保存') }}</ElButton
      >
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import type { FormInstance, FormRules } from 'element-plus'
  import { useUserStore } from '@/store/modules/user'
  import AvatarPicker from './avatar-picker.vue'
  import { needsSchool, roleTitle, roleUnavailable } from '../accounts'

  interface Props {
    visible: boolean
    type: 'add' | 'edit'
    userData?: Partial<Api.SystemManage.UserListItem>
    loading?: boolean
    options: Api.SystemManage.UserOptions
    optionsLoading: boolean
  }

  const props = withDefaults(defineProps<Props>(), { loading: false })
  const emit = defineEmits<{
    (e: 'update:visible', value: boolean): void
    (e: 'submit', payload: Api.SystemManage.UserMutation): void
  }>()

  const dialogVisible = computed({
    get: () => props.visible,
    set: (value) => emit('update:visible', value)
  })

  const formRef = ref<FormInstance>()
  const avatarBusy = ref(false)
  const userStore = useUserStore()
  const isSelf = computed(
    () => props.type === 'edit' && props.userData?.id === userStore.info.userId
  )
  const formData = reactive<Api.SystemManage.UserMutation>({
    userName: '',
    userEmail: '',
    password: '',
    nickName: '',
    userPhone: '',
    userGender: 'unknown',
    status: 'enabled',
    userRoles: []
  })

  const schoolAccount = computed(() => needsSchool(formData.userRoles))
  const schoolAdmin = computed(() => formData.userRoles.includes('school_admin'))
  watch(schoolAccount, (required) => {
    if (!required) formData.schoolId = null
    formRef.value?.clearValidate(['schoolId', 'userPhone', 'realName'])
  })

  const rules = computed<FormRules>(() => ({
    userRoles: [
      { required: true, type: 'array', min: 1, message: uiText('请选择角色'), trigger: 'change' }
    ],
    schoolId: [
      { required: schoolAccount.value, message: uiText('请选择所属学校'), trigger: 'change' }
    ],
    realName: [{ required: schoolAdmin.value, message: uiText('请输入姓名'), trigger: 'blur' }],
    userName: [
      { required: true, message: uiText('请输入用户名'), trigger: 'blur' },
      { min: 2, max: 32, message: uiText('用户名长度为 2 到 32 个字符'), trigger: 'blur' }
    ],
    userEmail: [
      { required: true, message: uiText('请输入邮箱'), trigger: 'blur' },
      { type: 'email', message: uiText('请输入正确的邮箱地址'), trigger: 'blur' }
    ],
    password:
      props.type === 'add'
        ? [
            { required: true, message: uiText('请输入密码'), trigger: 'blur' },
            { min: 8, max: 128, message: uiText('密码长度为 8 到 128 个字符'), trigger: 'blur' }
          ]
        : [{ min: 8, max: 128, message: uiText('密码长度为 8 到 128 个字符'), trigger: 'blur' }],
    userPhone: [
      { required: schoolAdmin.value, message: uiText('请输入联系电话'), trigger: 'blur' },
      ...(schoolAccount.value
        ? [
            {
              pattern: /^$|^\+?(?=(?:\D*\d){8,15}\D*$)[\d\s()-]{8,25}$/,
              message: uiText('请输入正确的联系电话'),
              trigger: 'blur'
            }
          ]
        : [{ pattern: /^$|^[0-9]{11}$/, message: uiText('请输入 11 位手机号'), trigger: 'blur' }])
    ]
  }))

  const initFormData = () => {
    const row = props.type === 'edit' ? props.userData : undefined
    Object.assign(formData, {
      avatar: row?.avatar ?? null,
      realName: row?.realName ?? '',
      schoolId: row?.schoolId ?? null,
      userName: row?.userName ?? '',
      userEmail: row?.userEmail ?? '',
      password: '',
      nickName: row?.nickName ?? '',
      userPhone: row?.userPhone ?? '',
      userGender: (row?.userGender as Api.SystemManage.UserMutation['userGender']) ?? 'unknown',
      status: (row?.status as Api.SystemManage.UserMutation['status']) ?? 'enabled',
      userRoles: [...(row?.userRoles ?? [])]
    })
  }

  watch(
    () => [props.visible, props.type, props.userData] as const,
    ([visible]) => {
      if (!visible) return
      initFormData()
      avatarBusy.value = false
      nextTick(() => formRef.value?.clearValidate())
    }
  )

  const handleSubmit = async () => {
    if (
      !formRef.value ||
      avatarBusy.value ||
      props.loading ||
      !(await formRef.value.validate().catch(() => false))
    )
      return
    const payload = { ...formData, userRoles: [...formData.userRoles] }
    if (!schoolAccount.value) payload.schoolId = null
    if (payload.avatar === (props.userData?.avatar ?? null)) delete payload.avatar
    if (!payload.password) delete payload.password
    emit('submit', payload)
  }
</script>
