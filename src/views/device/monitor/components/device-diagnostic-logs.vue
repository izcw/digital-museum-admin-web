<template>
  <ElCard shadow="never">
    <template #header>{{ uiText('设备诊断日志') }}</template>
    <ElAlert v-if="error" :title="error" type="warning" :closable="false" />
    <ArtListTable
      @refresh="retry++"
      :data="rows"
      max-height="420"
      :empty-text="uiText('暂无设备日志')"
    >
      <ElTableColumn :label="uiText('记录时间')" :width="TABLE_TIME_WIDTH">
        <template #default="{ row }">{{ formatDateTime(row.time) }}</template>
      </ElTableColumn>
      <ElTableColumn :label="uiText('来源')" width="95">
        <template #default="{ row }">{{
          row.source === 'upgrade' ? uiText('升级程序') : uiText('客户端')
        }}</template>
      </ElTableColumn>
      <ElTableColumn prop="event" :label="uiText('事件')" min-width="140" />
      <ElTableColumn prop="detail" :label="uiText('详情')" min-width="230" />
    </ArtListTable>
  </ElCard>
</template>
<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { ref, watch } from 'vue'
  import { apiServerRequest } from '@/api/auth'
  import { formatDateTime } from '@/utils/date'
  import { TABLE_TIME_WIDTH } from '@/utils/table/columnLayout'
  const retry = ref(0)
  const props = defineProps<{ deviceId: number }>()
  const rows = ref<{ time: string; source: string; event: string; detail: string }[]>([])
  const error = ref('')
  watch(
    [() => props.deviceId, retry],
    ([id], old, cleanup) => {
      if (id !== old[0]) rows.value = []
      error.value = ''
      const controller = new AbortController()
      let timer: ReturnType<typeof setTimeout>
      const refresh = async () => {
        try {
          if (!document.hidden) {
            const response = await apiServerRequest.get<typeof rows.value>(
              `/devices/${id}/telemetry/diagnostics`,
              { signal: controller.signal, timeout: 8000 }
            )
            if (!controller.signal.aborted) {
              rows.value = response.data
              error.value = ''
            }
          }
        } catch {
          if (!controller.signal.aborted) error.value = uiText('设备日志读取失败，稍后自动重试')
        }
        if (!controller.signal.aborted) timer = setTimeout(refresh, 5000)
      }
      cleanup(() => {
        controller.abort()
        clearTimeout(timer)
      })
      void refresh()
    },
    { immediate: true }
  )
</script>
