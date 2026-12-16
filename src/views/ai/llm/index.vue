<!-- 大模型管理页面 -->
<template>
  <div class="llm-page art-full-height">
    <LlmSearch v-model="searchForm" @search="handleSearch" @reset="handleReset" />

    <ElCard class="art-table-card">
      <ArtTableHeader v-model:columns="columnChecks" :loading="loading" @refresh="refreshData">
        <template #left>
          <ElButton v-ripple @click="showDialog('add')">{{ uiText('新增模型') }}</ElButton>
          <ElButton
            :loading="batchRunning"
            :disabled="!categoryModels.length || singleTestPending"
            :title="uiText('测试当前分类的全部模型，包含其他分页和筛选隐藏的模型')"
            @click="testAllModels"
            >{{
              batchRunning
                ? uiText('测试中 {0}/{1}', batchDone, batchTotal)
                : uiText('测试全部模型')
            }}</ElButton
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
  import { actionColumnWidth } from '@/utils/table/columnLayout'
  import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
  import { uiText } from '@/locales/labels'
  import '../shared/scene-store'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import {
    aiState,
    changeModel,
    loadModelCatalog,
    modelEndpoints,
    references
  } from '../shared/ai-store'
  import { useTableColumns } from '@/hooks/core/useTableColumns'
  import { modelColumns } from '../shared/model-columns'
  import {
    testModelConnection,
    fetchModelVoices,
    type VoiceCatalog,
    type ConnectionResult
  } from '@/api/ai-models'
  import LlmDialog from './components/llm-dialog.vue'
  import LlmSearch from './components/llm-search.vue'
  import VoiceList from './components/voice-list.vue'
  import type { LlmModel, LlmModelMutation, LlmSearchParams } from './types'

  defineOptions({ name: 'AiLlm' })

  const props = defineProps<{ tts?: boolean }>()
  const modelList = computed<LlmModel[]>(() => aiState.models)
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
      state.error = error instanceof Error ? error.message : uiText('获取音色失败，请重试。')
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
        uiText('连接测试完成，成功 {0} 个，失败 {1} 个', passed, failed) +
        (skipped ? uiText('，跳过 {0} 个', skipped) : '')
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

  const { columns, columnChecks } = useTableColumns<LlmModel>(() => [
    ...modelColumns<LlmModel>({
      references: (row) => {
        const refs = references('model', row.id)
        return { count: refs.length, description: refs.join('、') }
      },
      connection: (row) => probes.get(row.id)
    }),
    {
      prop: 'operation',
      label: uiText('操作'),
      width: actionColumnWidth(props.tts ? 4 : 3),
      fixed: 'right',
      formatter: (r) =>
        h('div', { class: 'flex items-center' }, [
          h(ArtButtonTable, { type: 'edit', onClick: () => showDialog('edit', r) }),
          h(ArtButtonTable, {
            type: 'test',
            label: uiText('连接测试'),
            loading: probes.get(r.id) === 'pending',
            disabled: batchRunning.value,
            title:
              r.baseUrl === modelEndpoints.tts[0].value
                ? uiText('发送一字合成请求并测量耗时')
                : uiText('测试模型连接并测量耗时'),
            onClick: () => testRow(r)
          }),
          props.tts
            ? h(ArtButtonTable, {
                icon: 'ri:voiceprint-line',
                label: uiText('音色列表'),
                onClick: () => openVoices(r)
              })
            : null,
          h(ArtButtonTable, { type: 'delete', onClick: () => handleDelete(r) })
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
    try {
      await loadModelCatalog()
      probes.clear()
      ElMessage.success(uiText('数据已刷新'))
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : uiText('模型刷新失败'))
    } finally {
      loading.value = false
    }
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
    if (duplicated) return void ElMessage.warning(uiText('该 Base URL 下已存在相同 Model'))

    const refs = editingId ? references('model', editingId) : []
    if (
      refs.length &&
      (payload.status === 'disabled' || payload.purpose !== currentModel.value.purpose)
    )
      return void ElMessage.warning(uiText('仍被引用，请先调整：') + refs.join('、'))
    if (payload.isDefault && payload.status !== 'enabled')
      return void ElMessage.warning(uiText('默认模型必须启用'))
    saving.value = true
    try {
      const saved = await changeModel('save', editingId, payload)
      probes.clear()
      if (props.tts && saved?.credentialToken && (payload.apiKey || editingId === undefined))
        void syncVoices(saved)
      ElMessage.success(editingId === undefined ? uiText('模型新增成功') : uiText('模型更新成功'))
      dialogVisible.value = false
      currentModel.value = {}
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : uiText('模型保存失败'))
    } finally {
      saving.value = false
    }
  }

  const handleDelete = async (row: LlmModel) => {
    if (references('model', row.id).length)
      return void ElMessage.warning(uiText('仍被引用：') + references('model', row.id).join('、'))
    if (row.isDefault) return void ElMessage.warning(uiText('默认模型不能删除，请先更换默认模型'))
    try {
      await ElMessageBox.confirm(uiText('确定删除模型“{0}”吗？', row.name), uiText('删除模型'), {
        confirmButtonText: uiText('确定删除'),
        cancelButtonText: uiText('取消'),
        type: 'warning'
      })
      await changeModel('delete', row.id)
      probes.clear()
      ElMessage.success(uiText('模型删除成功'))
    } catch (error) {
      if (error !== 'cancel' && error !== 'close')
        ElMessage.error(error instanceof Error ? error.message : uiText('删除失败'))
    }
  }
</script>
