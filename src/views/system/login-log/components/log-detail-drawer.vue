<template>
  <ElDrawer v-model="visible" :title="uiText('登录日志详情')" size="760px">
    <ElSkeleton v-if="loading" :rows="7" animated />
    <ElDescriptions v-else-if="data" :column="2" border>
      <ElDescriptionsItem :label="uiText('访问编号')">{{ data.logCode }}</ElDescriptionsItem>
      <ElDescriptionsItem :label="uiText('访问事件')">{{
        data.event === 'LOGIN' ? uiText('登录') : uiText('退出')
      }}</ElDescriptionsItem>
      <ElDescriptionsItem :label="uiText('用户 ID')">{{ data.userId ?? '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem :label="uiText('登录账号')">{{ data.username }}</ElDescriptionsItem>
      <ElDescriptionsItem :label="uiText('设备类型')">{{ data.deviceType }}</ElDescriptionsItem>
      <ElDescriptionsItem :label="uiText('访问地址')">{{ data.ipAddress }}</ElDescriptionsItem>
      <ElDescriptionsItem :label="uiText('登录地点')">{{ data.location }}</ElDescriptionsItem>
      <ElDescriptionsItem :label="uiText('操作系统')">{{
        data.operatingSystem
      }}</ElDescriptionsItem>
      <ElDescriptionsItem :label="uiText('浏览器')">{{ data.browser }}</ElDescriptionsItem>
      <ElDescriptionsItem :label="uiText('状态')"
        ><ElTag :type="data.status === 'success' ? 'success' : 'danger'">{{
          data.status === 'success' ? uiText('成功') : uiText('失败')
        }}</ElTag></ElDescriptionsItem
      >
      <ElDescriptionsItem :label="uiText('访问时间')">{{
        formatDateTime(data.loginTime)
      }}</ElDescriptionsItem>
      <ElDescriptionsItem :label="uiText('描述')">{{ data.description || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="User Agent" :span="2">{{
        data.userAgent || '-'
      }}</ElDescriptionsItem>
    </ElDescriptions>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { formatDateTime } from '@/utils/date'
  const props = defineProps<{
    modelValue: boolean
    data?: Api.SystemManage.LoginLogItem
    loading?: boolean
  }>()
  const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()
  const visible = computed({
    get: () => props.modelValue,
    set: (value) => emit('update:modelValue', value)
  })
</script>
