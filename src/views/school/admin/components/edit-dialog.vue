<template>
  <ElDialog
    v-model="visible"
    :title="row ? uiText('编辑学校管理员') : uiText('新增学校管理员')"
    width="min(560px, 94vw)"
    align-center
    destroy-on-close
    append-to-body
    :close-on-click-modal="false"
    :close-on-press-escape="!loading"
    :show-close="!loading"
    @closed="reset"
  >
    <ElForm
      ref="formRef"
      :model="form"
      :rules="rules"
      label-width="100px"
      :disabled="loading"
      class="max-h-[65vh] overflow-y-auto px-1"
    >
      <ElFormItem>
        <AvatarPicker v-model="form.avatar" v-model:busy="avatarBusy" :disabled="loading" />
      </ElFormItem>
      <ElFormItem :label="uiText('所属学校')" prop="schoolId">
        <ElSelect
          v-model="form.schoolId"
          filterable
          class="w-full"
          :placeholder="uiText('请选择所属学校')"
        >
          <ElOption
            v-for="school in schools"
            :key="school.id"
            :label="school.name + (school.status === 'disabled' ? uiText('（停用）') : '')"
            :value="school.id"
            :disabled="school.status === 'disabled' && school.id !== row?.schoolId"
          />
        </ElSelect>
      </ElFormItem>
      <ElFormItem :label="uiText('昵称')" prop="nickName">
        <ElInput v-model.trim="form.nickName" :maxlength="20" :placeholder="uiText('请输入昵称')" />
      </ElFormItem>
      <ElFormItem :label="uiText('邮箱')" prop="email">
        <ElInput
          v-model.trim="form.email"
          type="email"
          :maxlength="254"
          :placeholder="uiText('请输入邮箱')"
        />
      </ElFormItem>
      <ElFormItem :label="uiText('密码')" prop="password">
        <ElInput
          v-model="form.password"
          type="password"
          show-password
          autocomplete="new-password"
          :maxlength="128"
          :placeholder="
            row
              ? uiText('不修改请留空；填写新密码将使已有会话失效')
              : uiText('请输入登录密码（至少 8 位）')
          "
        />
      </ElFormItem>
      <ElFormItem :label="uiText('状态')" prop="status"
        ><ElRadioGroup v-model="form.status"
          ><ElRadio value="enabled">{{ uiText('启用') }}</ElRadio
          ><ElRadio value="disabled">{{ uiText('停用') }}</ElRadio></ElRadioGroup
        ></ElFormItem
      >
      <ElFormItem :label="uiText('备注')" prop="remark"
        ><ElInput
          v-model.trim="form.remark"
          type="textarea"
          :rows="3"
          :maxlength="300"
          show-word-limit
          :placeholder="uiText('请输入备注（选填）')"
      /></ElFormItem>
    </ElForm>
    <template #footer
      ><ElButton :disabled="loading" @click="visible = false">{{ uiText('取消') }}</ElButton
      ><ElButton type="primary" :loading="loading" :disabled="avatarBusy" @click="submit">{{
        uiText('保存')
      }}</ElButton></template
    >
  </ElDialog>
</template>
<script setup lang="ts">
  import AvatarPicker from '@/components/business/account/AvatarPicker.vue'
  import { uiText } from '@/locales/labels'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import {
    schools,
    loadSchoolOptions,
    schoolError,
    type SchoolAdmin,
    type AdminMutation
  } from '../../shared/school-data'
  const props = defineProps<{ row?: SchoolAdmin; defaultSchoolId?: string; loading?: boolean }>()
  const visible = defineModel<boolean>('visible', { required: true })
  type Payload = AdminMutation
  const emit = defineEmits<{ submit: [payload: Payload] }>()
  const formRef = ref<FormInstance>()
  const avatarBusy = ref(false)
  const emptyForm = (): Payload => ({
    schoolId: props.defaultSchoolId ?? '',
    nickName: '',
    avatar: null,
    password: '',
    email: '',
    status: 'enabled',
    remark: ''
  })
  const form = reactive<Payload>(emptyForm())
  const rules = computed<FormRules>(() => ({
    password: [
      { required: !props.row, message: uiText('请输入密码'), trigger: 'blur' },
      { min: 8, max: 128, message: uiText('密码长度为 8 到 128 个字符'), trigger: 'blur' }
    ],
    schoolId: [{ required: true, message: uiText('请选择所属学校'), trigger: 'change' }],
    nickName: [
      { required: true, whitespace: true, message: uiText('请输入昵称'), trigger: 'blur' }
    ],
    email: [
      { required: true, message: uiText('请输入邮箱'), trigger: 'blur' },
      { type: 'email', message: uiText('请输入正确的邮箱地址'), trigger: 'blur' }
    ]
  }))
  function reset() {
    Object.assign(form, emptyForm())
    formRef.value?.clearValidate()
  }
  watch(visible, (value) => {
    if (!value) return
    avatarBusy.value = false
    loadSchoolOptions().catch((error) =>
      ElMessage.error(schoolError(error, uiText('学校选项加载失败')))
    )
    Object.assign(form, emptyForm())
    if (props.row) {
      // 只复制可编辑字段，避免把列表字段一起提交。
      for (const key of Object.keys(form) as (keyof Payload)[]) {
        if (key !== 'password') Object.assign(form, { [key]: props.row[key] })
      }
    }
    nextTick(() => formRef.value?.clearValidate())
  })
  async function submit() {
    if (props.loading || avatarBusy.value) return
    if (!(await formRef.value?.validate().catch(() => false))) return
    const payload = { ...form }
    if (payload.avatar === (props.row?.avatar ?? null)) delete payload.avatar
    if (!payload.password) delete payload.password
    emit('submit', payload)
  }
</script>
