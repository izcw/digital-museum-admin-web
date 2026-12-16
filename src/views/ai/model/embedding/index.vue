<template>
  <div class="art-full-height">
    <ArtSearchBar
      v-model="filters"
      :items="searchItems"
      @search="applyFilters"
      @reset="resetFilters"
    />
    <ElCard class="art-table-card">
      <ArtTableHeader v-model:columns="columnChecks" :loading="loading" @refresh="refresh">
        <template #left>
          <ElButton v-ripple :disabled="!record || busy" @click="edit">{{
            configured ? uiText('编辑模型') : uiText('配置模型')
          }}</ElButton>
          <ElButton
            :disabled="!configured || busy"
            :loading="pending === 'row'"
            @click="test(false)"
            >{{ uiText('测试全部模型') }}</ElButton
          >
        </template>
      </ArtTableHeader>
      <ElAlert v-if="error" type="error" :title="error" :closable="false" />
      <ArtTable :loading="loading" :data="rows" :columns="columns">
        <template #configured>
          <ElTag :type="configured ? 'success' : 'info'" effect="light">{{
            configured ? uiText('已配置') : uiText('待配置')
          }}</ElTag>
        </template>
        <template #index="{ row }">
          <ElTooltip :disabled="!row.error" :content="row.error">
            <ElTag :type="row.error ? 'danger' : row.ready < row.total ? 'warning' : 'info'">
              {{
                row.error ? uiText('索引失败') : uiText('{0} / {1} 已就绪', row.ready, row.total)
              }}
            </ElTag>
          </ElTooltip>
        </template>
        <template #operation>
          <ArtButtonTable type="edit" :disabled="busy" @click="edit" />
          <ArtButtonTable
            type="test"
            :loading="pending === 'row'"
            :disabled="!configured || busy"
            @click="test(false)"
          />
          <ArtButtonTable
            type="retry"
            :label="uiText('重试索引')"
            :disabled="!configured || busy"
            @click="retry"
          />
        </template>
      </ArtTable>
    </ElCard>
    <ElDialog
      v-model="visible"
      :title="configured ? uiText('编辑向量模型') : uiText('配置向量模型')"
      width="min(860px, 94vw)"
      align-center
      :close-on-click-modal="false"
      @closed="draft.apiKey = ''"
    >
      <ElForm :model="draft" label-width="140px" @submit.prevent>
        <ElFormItem :label="uiText('模型标识')" required
          ><ElInput v-model.trim="draft.model" maxlength="120"
        /></ElFormItem>
        <ElFormItem :label="uiText('百炼服务地域')">
          <ElSelect v-model="draft.endpoint">
            <ElOption :label="uiText('中国内地（北京）')" :value="domestic" />
            <ElOption :label="uiText('国际（新加坡）')" :value="international" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem :label="uiText('接口地址')"
          ><ElInput :model-value="draft.endpoint" readonly
        /></ElFormItem>
        <ElFormItem :label="uiText('向量维度')">1024</ElFormItem>
        <ElFormItem label="API Key" required
          ><ElInput
            v-model="draft.apiKey"
            type="password"
            show-password
            autocomplete="new-password"
            :placeholder="
              (draft.endpoint === record?.endpoint && record.maskedKey) ||
              uiText('输入百炼 API Key')
            "
        /></ElFormItem>
        <ElFormItem :label="uiText('连接测试')"
          ><ElButton
            :loading="pending === 'draft'"
            :disabled="busy || !canSubmit"
            @click="test(true)"
            >{{ uiText('测试连接') }}</ElButton
          ></ElFormItem
        >
        <ElFormItem v-if="feedback" :label="uiText('测试结果')"
          ><span role="status">{{ feedback }}</span></ElFormItem
        >
      </ElForm>
      <template #footer>
        <ElButton :disabled="busy" @click="visible = false">{{ uiText('取消') }}</ElButton>
        <ElButton
          type="primary"
          :loading="pending === 'save'"
          :disabled="busy || !canSubmit"
          @click="save"
          >{{ uiText('保存并建立索引') }}</ElButton
        >
      </template>
    </ElDialog>
  </div>
</template>
<script setup lang="ts">
  import { actionColumnWidth } from '@/utils/table/columnLayout'
  import { uiText } from '@/locales/labels'
  import { isAxiosError } from 'axios'
  import { ElMessage } from 'element-plus'
  import type { ConnectionResult } from '@/api/ai-models'
  import { apiServerRequest } from '@/api/auth'
  import { useTableColumns } from '@/hooks/core/useTableColumns'
  import { modelColumns, type ModelTableRow } from '../../shared/model-columns'
  import { connectionLabel } from '../../shared/model-connection'
  defineOptions({ name: 'AiEmbeddingModel' })
  interface ModelRecord {
    endpoint: string
    model: string
    maskedKey: string
    createdAt: string | null
    updatedAt: string | null
    active: boolean
    knowledgeCount: number
    collectionCount: number
    total: number
    ready: number
    error: string
  }
  type EmbeddingRow = ModelRecord & ModelTableRow
  interface EmbeddingTest {
    latencyMs: number
    dimensions: number
    similarity: number
  }
  const domestic = 'https://dashscope.aliyuncs.com/compatible-mode/v1/embeddings'
  const international = domestic.replace('dashscope.', 'dashscope-intl.')
  const record = ref<ModelRecord>()
  const loading = ref(false),
    visible = ref(false),
    error = ref(''),
    feedback = ref('')
  const lastTest = ref<ConnectionResult>()
  const pending = ref<'' | 'row' | 'draft' | 'save' | 'retry'>('')
  const busy = computed(() => Boolean(pending.value))
  const draft = reactive({ endpoint: domestic, model: 'text-embedding-v4', apiKey: '' })
  const configured = computed(() => Boolean(record.value?.maskedKey))
  const canSubmit = computed(() =>
    Boolean(
      draft.model &&
        (draft.apiKey || (draft.endpoint === record.value?.endpoint && configured.value))
    )
  )
  const filters = ref({ model: '', status: '' }),
    applied = ref({ ...filters.value })
  const searchItems = [
    {
      label: uiText('模型标识'),
      key: 'model',
      type: 'input',
      props: { placeholder: uiText('请输入模型标识'), clearable: true }
    },
    {
      label: uiText('状态'),
      key: 'status',
      type: 'select',
      props: {
        placeholder: uiText('请选择状态'),
        clearable: true,
        options: [
          { label: uiText('已配置'), value: 'ready' },
          { label: uiText('待配置'), value: 'new' }
        ]
      }
    }
  ]
  function applyFilters() {
    applied.value = { ...filters.value }
  }
  function resetFilters() {
    filters.value = { model: '', status: '' }
    applyFilters()
  }
  const rows = computed<EmbeddingRow[]>(() => {
    const item = record.value
    if (
      !item ||
      !item.model.toLowerCase().includes((applied.value.model || '').trim().toLowerCase())
    )
      return []
    if (applied.value.status && applied.value.status !== (configured.value ? 'ready' : 'new'))
      return []
    return [
      {
        ...item,
        name: uiText('百炼向量模型'),
        baseUrl: item.endpoint,
        inputCapabilities: ['文本'],
        outputCapabilities: ['向量'],
        languages: [],
        isDefault: item.active,
        status: item.active ? 'enabled' : configured.value ? 'pending' : 'unconfigured'
      }
    ]
  })
  const { columns, columnChecks } = useTableColumns<EmbeddingRow>(() => [
    ...modelColumns<EmbeddingRow>({
      compact: true,
      references: ({ knowledgeCount, collectionCount }) => ({
        count: knowledgeCount + collectionCount,
        description: uiText(
          '已建立向量索引的知识库 {0} 个、藏品 {1} 件',
          knowledgeCount,
          collectionCount
        )
      }),
      connection: () => (pending.value === 'row' ? 'pending' : lastTest.value),
      extra: [
        {
          prop: 'endpoint',
          label: uiText('服务地域'),
          minWidth: 120,
          formatter: (r) =>
            r.endpoint === international ? uiText('百炼 · 新加坡') : uiText('百炼 · 北京')
        },
        { prop: 'dimensions', label: uiText('向量维度'), width: 90, formatter: () => 1024 },
        { prop: 'configured', label: uiText('配置状态'), width: 90, useSlot: true },
        { prop: 'index', label: uiText('服务端索引'), minWidth: 160, useSlot: true }
      ]
    }),
    {
      prop: 'operation',
      label: uiText('操作'),
      width: actionColumnWidth(3),
      fixed: 'right',
      useSlot: true
    }
  ])
  function errorText(e: unknown) {
    if (isAxiosError(e) && typeof e.response?.data?.message === 'string')
      return e.response.data.message
    return e instanceof Error ? e.message : uiText('请求失败')
  }
  async function refresh() {
    loading.value = true
    try {
      const { data } = await apiServerRequest.get<ModelRecord>('/content-vectors/model')
      if (
        typeof data?.model !== 'string' ||
        typeof data.endpoint !== 'string' ||
        typeof data.maskedKey !== 'string' ||
        !Number.isFinite(data.ready) ||
        !Number.isFinite(data.total)
      ) {
        throw new Error(uiText('未能读取向量模型配置，请检查管理端与 API 服务的连接。'))
      }
      record.value = data
      error.value = ''
    } catch (e) {
      error.value = errorText(e)
    } finally {
      loading.value = false
    }
  }
  function edit() {
    if (!record.value) return
    Object.assign(draft, { endpoint: record.value.endpoint, model: record.value.model, apiKey: '' })
    feedback.value = ''
    visible.value = true
  }
  function payload() {
    return { endpoint: draft.endpoint, model: draft.model, apiKey: draft.apiKey || undefined }
  }
  function embeddingResult(data: EmbeddingTest): ConnectionResult {
    return {
      ok: true,
      latencyMs: data.latencyMs,
      message: uiText('{0} 维 · 示例相似度 {1}', data.dimensions, data.similarity.toFixed(3))
    }
  }
  async function test(editing: boolean) {
    if (!record.value || busy.value) return
    pending.value = editing ? 'draft' : 'row'
    try {
      const body = editing
        ? payload()
        : { endpoint: record.value.endpoint, model: record.value.model }
      const { data } = await apiServerRequest.post<EmbeddingTest>(
        '/content-vectors/model/test',
        body,
        { timeout: 20000 }
      )
      const result = embeddingResult(data)
      if (editing) feedback.value = connectionLabel(result) + ' · ' + result.message
      else {
        lastTest.value = result
        ElMessage.success(connectionLabel(result))
      }
    } catch (e) {
      const message = errorText(e)
      if (editing) feedback.value = message
      else {
        lastTest.value = { ok: false, message }
        ElMessage.error(message)
      }
    } finally {
      pending.value = ''
    }
  }
  async function save() {
    if (busy.value || !canSubmit.value) return
    pending.value = 'save'
    try {
      const { data } = await apiServerRequest.post<EmbeddingTest>(
        '/content-vectors/model/save',
        payload(),
        { timeout: 20000 }
      )
      lastTest.value = embeddingResult(data)
      visible.value = false
      await refresh()
      ElMessage.success(uiText('模型已保存，服务端正在建立索引'))
    } catch (e) {
      ElMessage.error(errorText(e))
    } finally {
      pending.value = ''
    }
  }
  async function retry() {
    pending.value = 'retry'
    try {
      await apiServerRequest.post('/content-vectors/retry')
      await refresh()
      ElMessage.success(uiText('已提交索引重试'))
    } catch (e) {
      ElMessage.error(errorText(e))
    } finally {
      pending.value = ''
    }
  }
  onMounted(refresh)
</script>
