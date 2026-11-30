<!-- 大模型管理页面 -->
<template>
  <div class="llm-page art-full-height">
    <LlmSearch v-model="searchForm" @search="handleSearch" @reset="handleReset" />

    <ElCard class="art-table-card">
      <ArtTableHeader v-model:columns="columnChecks" :loading="loading" @refresh="refreshData">
        <template #left>
          <ElButton v-ripple @click="showDialog('add')">新增模型</ElButton>
          <ElButton
            :loading="batchRunning"
            :disabled="!categoryModels.length || singleTestPending"
            title="测试当前分类的全部模型，包含其他分页和筛选隐藏的模型"
            @click="testAllModels"
            >{{ batchRunning ? `测试中 ${batchDone}/${batchTotal}` : '测试全部模型' }}</ElButton
          >
        </template>
      </ArtTableHeader>

      <ArtTable
        :loading="loading"
        :data="pagedModels"
        :columns="columns"
        :pagination="pagination"
        @pagination:size-change="handleSizeChange"
        @pagination:current-change="handleCurrentChange"
      />
    </ElCard>

    <LlmDialog
      v-model:visible="dialogVisible"
      :type="dialogType"
      :model-data="currentModel"
      :tts="tts"
      :loading="saving"
      @submit="handleDialogSubmit"
    />
    <VoiceList
      v-if="voiceModel"
      :key="voiceModel.id"
      :model="voiceModel"
      :state="voiceState(voiceModel)"
      @close="voiceModel = undefined"
      @refresh="syncVoices(voiceModel)"
    />
  </div>
</template>

<script setup lang="ts">
  import '../shared/scene-store'
  import { ElMessage, ElMessageBox, ElTag, ElButton } from 'element-plus'
  import { aiState, modelEndpoints, references } from '../shared/ai-store'
  import { useTableColumns } from '@/hooks/core/useTableColumns'
  import {
    saveModelCredential,
    testModelConnection,
    connectionLabel,
    fetchModelVoices,
    type VoiceCatalog,
    type ConnectionResult
  } from '@/api/ai-models'
  import { formatDateTime } from '@/utils/date'
  import LlmDialog from './components/llm-dialog.vue'
  import LlmSearch from './components/llm-search.vue'
  import VoiceList from './components/voice-list.vue'
  import {
    capabilityGroups,
    capabilityIcons,
    orderedCapabilities,
    connectionProtocol
  } from './types'
  import type { LlmModel, LlmModelMutation, LlmSearchParams } from './types'

  defineOptions({ name: 'AiLlm' })

  const props = defineProps<{ tts?: boolean }>()
  const modelList = computed<LlmModel[]>({
    get: () => aiState.models,
    set: (value) => {
      aiState.models = value as typeof aiState.models
    }
  })
  const searchForm = ref<LlmSearchParams>({})
  const appliedSearch = ref<LlmSearchParams>({})
  const loading = ref(false)
  const saving = ref(false)
  const dialogVisible = ref(false)
  const dialogType = ref<'add' | 'edit'>('add')
  const currentModel = ref<Partial<LlmModel>>({})
  const probes = reactive(new Map<number, ConnectionResult | 'pending'>())
  const voiceModel = shallowRef<LlmModel>()
  const catalogs = new WeakMap<
    LlmModel,
    { catalog?: VoiceCatalog; loading: boolean; error: string }
  >()

  function voiceState(row: LlmModel) {
    let state = catalogs.get(row)
    if (!state) {
      state = reactive({ loading: false, error: '' })
      catalogs.set(row, state)
    }
    return state
  }

  async function syncVoices(row: LlmModel) {
    const state = voiceState(row)
    if (state.loading) return
    state.loading = true
    state.error = ''
    try {
      state.catalog = await fetchModelVoices(row)
    } catch (error) {
      state.error = error instanceof Error ? error.message : '获取音色失败，请重试。'
    } finally {
      state.loading = false
    }
  }

  function openVoices(row: LlmModel) {
    voiceModel.value = row
    if (!voiceState(row).catalog) void syncVoices(row)
  }
  const batchRunning = ref(false)
  const batchDone = ref(0)
  const batchTotal = ref(0)
  const singleTestPending = computed(
    () => !batchRunning.value && [...probes.values()].includes('pending')
  )
  const categoryModels = computed(() =>
    modelList.value.filter((item) => item.purpose === (props.tts ? 'tts' : 'chat'))
  )
  let disposed = false
  onBeforeUnmount(() => {
    disposed = true
  })

  async function testRow(row: LlmModel, notify = true) {
    if (probes.get(row.id) === 'pending') return
    probes.set(row.id, 'pending')
    const result = await testModelConnection(row)
    if (disposed || !categoryModels.value.includes(row)) return
    probes.set(row.id, result)
    if (notify && !result.ok) ElMessage.warning(result.message)
    return result
  }

  async function testAllModels() {
    if (batchRunning.value || singleTestPending.value || !categoryModels.value.length) return
    const rows = [...categoryModels.value]
    batchRunning.value = true
    batchDone.value = 0
    batchTotal.value = rows.length
    let passed = 0
    let failed = 0
    try {
      for (const row of rows) {
        if (disposed) return
        if (categoryModels.value.includes(row)) {
          const result = await testRow(row, false)
          if (result?.ok) passed++
          else if (result) failed++
        }
        batchDone.value++
      }
      if (disposed) return
      const skipped = rows.length - passed - failed
      const summary =
        `连接测试完成，成功 ${passed} 个，失败 ${failed} 个` +
        (skipped ? `，跳过 ${skipped} 个` : '')
      ElMessage({ type: failed || skipped ? 'warning' : 'success', message: summary })
    } finally {
      batchRunning.value = false
    }
  }
  const pagination = reactive({ current: 1, size: 20, total: 0 })

  const filteredModels = computed(() => {
    const { model, status } = appliedSearch.value
    const modelQuery = model?.trim().toLowerCase()
    return categoryModels.value.filter(
      (item) =>
        (!modelQuery || item.model.toLowerCase().includes(modelQuery)) &&
        (!status || item.status === status)
    )
  })

  const pagedModels = computed(() => {
    const start = (pagination.current - 1) * pagination.size
    return filteredModels.value.slice(start, start + pagination.size)
  })

  watch(
    filteredModels,
    (rows) => {
      pagination.total = rows.length
      const maxPage = Math.max(1, Math.ceil(rows.length / pagination.size))
      if (pagination.current > maxPage) pagination.current = maxPage
    },
    { immediate: true }
  )

  function renderTags(tags: string[], withIcons = false) {
    return tags?.length
      ? h(
          'div',
          { class: 'model-tags' },
          tags.map((tag) => {
            const icon = withIcons && capabilityIcons[tag as keyof typeof capabilityIcons]
            return h(ElTag, { key: tag, size: 'small' }, () =>
              icon
                ? h('span', { class: 'capability-tag' }, [
                    h(icon, { width: 14, height: 14, 'aria-hidden': true }),
                    tag
                  ])
                : tag
            )
          })
        )
      : '—'
  }

  const { columns, columnChecks } = useTableColumns<LlmModel>(() => [
    { prop: 'name', label: '配置名称', minWidth: 180, fixed: 'left' },
    { prop: 'model', label: '模型标识', minWidth: 190 },
    ...capabilityGroups.map(({ key, label }) => ({
      prop: key,
      label,
      minWidth: 155,
      formatter: (row: LlmModel) => renderTags(orderedCapabilities(row[key]), true)
    })),
    {
      prop: 'languages',
      label: '语言标签',
      minWidth: 170,
      formatter: (r) => renderTags(r.languages)
    },
    {
      prop: 'provider',
      label: '连接协议',
      minWidth: 155,
      formatter: (r) => connectionProtocol(r.baseUrl) || '—'
    },
    {
      prop: 'apiKeyConfigured',
      label: '凭据',
      minWidth: 145,
      formatter: (r) =>
        r.maskedKey || (r.apiKey ? '已填写' : r.apiKeyConfigured ? '需重新填写' : '未配置')
    },
    { prop: 'isDefault', label: '默认', width: 90, formatter: (r) => (r.isDefault ? '默认' : '—') },
    {
      prop: 'status',
      label: '可用状态',
      width: 100,
      formatter: (r) => (r.status === 'enabled' ? '启用' : '停用')
    },
    {
      prop: 'references',
      label: '引用',
      width: 90,
      formatter: (r) =>
        h(
          ElButton,
          {
            link: true,
            type: 'primary',
            onClick: () =>
              ElMessageBox.alert(references('model', r.id).join('、') || '暂无引用', '引用对象')
          },
          () => String(references('model', r.id).length)
        )
    },
    {
      prop: 'createdAt',
      label: '创建时间',
      width: 170,
      formatter: (r) => formatDateTime(r.createdAt)
    },
    {
      prop: 'updatedAt',
      label: '更新时间',
      width: 170,
      formatter: (r) => formatDateTime(r.updatedAt)
    },
    {
      prop: 'connection',
      label: '连接状态',
      width: 130,
      fixed: 'right',
      formatter: (r) => {
        const result = probes.get(r.id)
        if (!result) return '-'
        if (result === 'pending') return '测试中…'
        return h(ElTag, { type: result.ok ? 'success' : 'danger', title: result.message }, () =>
          connectionLabel(result)
        )
      }
    },
    {
      prop: 'operation',
      label: '操作',
      width: props.tts ? 290 : 230,
      fixed: 'right',
      formatter: (r) =>
        h('div', [
          h(
            ElButton,
            { link: true, type: 'primary', onClick: () => showDialog('edit', r) },
            () => '编辑'
          ),
          h(
            ElButton,
            {
              link: true,
              loading: probes.get(r.id) === 'pending',
              disabled: batchRunning.value,
              title:
                r.baseUrl === modelEndpoints.tts[0].value
                  ? '发送一字合成请求并测量耗时'
                  : '测试模型连接并测量耗时',
              onClick: () => testRow(r)
            },
            () => '连接测试'
          ),
          props.tts
            ? h(
                ElButton,
                { link: true, type: 'primary', onClick: () => openVoices(r) },
                () => '音色列表'
              )
            : null,
          h(ElButton, { link: true, type: 'danger', onClick: () => handleDelete(r) }, () => '删除')
        ])
    }
  ])

  const handleSearch = (params: LlmSearchParams) => {
    appliedSearch.value = { ...params }
    pagination.current = 1
  }

  const handleReset = () => {
    searchForm.value = {}
    appliedSearch.value = {}
    pagination.current = 1
  }

  const refreshData = async () => {
    loading.value = true
    await nextTick()
    loading.value = false
    ElMessage.success('数据已刷新')
  }

  const handleSizeChange = (size: number) => {
    pagination.size = size
    pagination.current = 1
  }

  const handleCurrentChange = (current: number) => {
    pagination.current = current
  }

  const showDialog = (type: 'add' | 'edit', row?: LlmModel) => {
    dialogType.value = type
    currentModel.value = row ? { ...row } : {}
    dialogVisible.value = true
  }

  const handleDialogSubmit = async (payload: LlmModelMutation) => {
    if (saving.value) return
    const editingId = currentModel.value.id
    const duplicated = modelList.value.some(
      (item) =>
        item.model.toLowerCase() === payload.model.toLowerCase() &&
        item.baseUrl.toLowerCase() === payload.baseUrl.toLowerCase() &&
        item.id !== editingId &&
        item.purpose === payload.purpose
    )
    if (duplicated) return void ElMessage.warning('该 Base URL 下已存在相同 Model')

    const refs = editingId ? references('model', editingId) : []
    if (
      refs.length &&
      (payload.status === 'disabled' || payload.purpose !== currentModel.value.purpose)
    )
      return void ElMessage.warning('仍被引用，请先调整：' + refs.join('、'))
    if (payload.isDefault && payload.status !== 'enabled')
      return void ElMessage.warning('默认模型必须启用')
    saving.value = true
    try {
      if (payload.apiKey) {
        const credential = await saveModelCredential(payload)
        payload = { ...payload, ...credential, apiKey: '', apiKeyConfigured: true }
      } else if (
        currentModel.value.credentialToken &&
        new URL(currentModel.value.baseUrl!).hostname !== new URL(payload.baseUrl).hostname
      ) {
        return void ElMessage.warning('更换服务主机后请重新填写 API Key')
      }
      if (editingId) probes.delete(editingId)
      const now = new Date().toISOString()
      if (payload.isDefault) {
        modelList.value
          .filter((item) => item.purpose === payload.purpose)
          .forEach((item) => (item.isDefault = false))
      }
      if (editingId === undefined) {
        const nextId = Math.max(0, ...modelList.value.map((item) => item.id)) + 1
        modelList.value.unshift({ ...payload, id: nextId, createdAt: now, updatedAt: now })
        if (props.tts && payload.credentialToken) void syncVoices(modelList.value[0])
        ElMessage.success('模型新增成功')
      } else {
        const index = modelList.value.findIndex((item) => item.id === editingId)
        if (index >= 0) {
          modelList.value[index] = {
            ...modelList.value[index],
            ...payload,
            updatedAt: now
          }
          if (
            props.tts &&
            payload.credentialToken &&
            payload.credentialToken !== currentModel.value.credentialToken
          )
            void syncVoices(modelList.value[index])
        }
        ElMessage.success('模型更新成功')
      }
      dialogVisible.value = false
      currentModel.value = {}
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '模型保存失败')
    } finally {
      saving.value = false
    }
  }

  const handleDelete = async (row: LlmModel) => {
    if (references('model', row.id).length)
      return void ElMessage.warning('仍被引用：' + references('model', row.id).join('、'))
    if (row.isDefault) return void ElMessage.warning('默认模型不能删除，请先更换默认模型')
    try {
      await ElMessageBox.confirm('确定删除模型“' + row.name + '”吗？', '删除模型', {
        confirmButtonText: '确定删除',
        cancelButtonText: '取消',
        type: 'warning'
      })
      probes.delete(row.id)
      modelList.value = modelList.value.filter((item) => item.id !== row.id)
      ElMessage.success('模型删除成功')
    } catch (error) {
      if (error !== 'cancel' && error !== 'close') throw error
    }
  }
</script>

<style scoped>
  .llm-page :deep(.model-tags) {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  .llm-page :deep(.capability-tag) {
    display: inline-flex;
    gap: 4px;
    align-items: center;
    vertical-align: middle;
  }
</style>
