<template>
  <ElButton @click="open">{{ uiText('向量化进度') }}</ElButton>
  <ElDialog v-model="visible" :title="uiText('向量化进度')" width="min(660px, 94vw)" append-to-body>
    <p class="progress-help">{{
      uiText('资料按片段处理。完成数 / 总数表示这份资料已有多少片段生成了检索向量。')
    }}</p>
    <p v-if="message" role="status">{{ message }}</p>
    <ElTable :data="rows" v-loading="busy" :empty-text="uiText('暂无已同步片段')">
      <ElTableColumn prop="label" :label="uiText('来源')" />
      <ElTableColumn prop="title" :label="uiText('名称')" />
      <ElTableColumn :label="uiText('完成数 / 总数')"
        ><template #default="{ row }">{{ row.ready }} / {{ row.total }}</template></ElTableColumn
      >
    </ElTable>
    <template #footer
      ><ElButton @click="open" :loading="busy">{{ uiText('刷新') }}</ElButton></template
    >
  </ElDialog>
</template>
<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { apiServerRequest } from '@/api/auth'
  const props = defineProps<{ kind: 'collections' | 'knowledge' }>()
  const visible = ref(false),
    busy = ref(false),
    message = ref('')
  const rows = ref<{ label: string; title: string; ready: number; total: number }[]>([])
  async function open() {
    visible.value = true
    busy.value = true
    try {
      const { data } = await apiServerRequest.get('/content-vectors/progress/' + props.kind)
      rows.value = data.rows
      message.value =
        data.error || (!data.configured ? uiText('请先在 AI 模型管理中保存向量模型。') : '')
    } catch {
      message.value = uiText('读取向量化进度失败，请刷新重试。')
    } finally {
      busy.value = false
    }
  }
</script>

<style scoped>
  .progress-help {
    margin: 0 0 14px;
    line-height: 1.6;
    color: var(--el-text-color-regular);
  }
</style>
