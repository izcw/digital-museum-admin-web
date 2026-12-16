<template>
  <section class="records-page art-full-height" :aria-label="uiText('对话记录')">
    <ArtSearchBar
      v-if="hasAccess"
      :aria-label="uiText('筛选问答记录')"
      :items="searchItems"
      :disabled-search="needsKeyword"
      @search="queryRecords"
      @reset="resetFilters"
    >
      <template #keyword>
        <ElInput
          v-model="keyword"
          clearable
          :maxlength="200"
          :aria-label="uiText('搜索问题或回答')"
          :placeholder="uiText('搜索问题或回答')"
        />
      </template>
      <template #pinned>
        <ElTag closable @close="releaseDevice">{{ route.query.deviceCode || pinnedDevice }}</ElTag>
      </template>
      <template v-for="facet in visibleFacets" :key="facet.field" #[facet.field]>
        <ElSelect
          v-model="filters[facet.field]"
          clearable
          filterable
          :disabled="needsKeyword"
          :aria-label="uiText('筛选') + facet.label"
          :placeholder="uiText('全部') + facet.label"
        >
          <ElOption
            v-for="value in visibleOptions[facet.options]"
            :key="value"
            :label="value"
            :value="value"
          />
        </ElSelect>
      </template>
      <template #deviceNumber>
        <ElInputNumber
          v-model="deviceNumber"
          :controls="false"
          :min="1"
          :max="2147483647"
          :precision="0"
          :disabled="needsKeyword"
          :placeholder="uiText('第几问')"
          :aria-label="uiText('本机问答序号')"
        />
      </template>
    </ArtSearchBar>

    <ElCard class="records-card art-table-card art-list-card">
      <ArtTableHeader
        v-if="hasAccess"
        v-model:columns="columnChecks"
        class="list-header"
        :loading="loading"
        :layout="preview ? 'size,fullscreen,columns,settings' : undefined"
        @refresh="refreshTurn"
      >
        <template #left>
          <h3>{{ uiText('问答明细') }}</h3>
          <ElTag v-if="preview && hasAccess" type="info" effect="plain" size="small">{{
            uiText('示例预览')
          }}</ElTag>
          <small v-if="showCount" role="status">{{ uiText('共 {0} 条', visibleTotal) }}</small>
        </template>
      </ArtTableHeader>

      <div v-if="preview && hasAccess" class="information">
        <p>{{ previewNote }}</p>
        <ElButton text size="small" @click="returnToArchive">{{
          preview === 'empty' ? uiText('刷新归档') : uiText('返回归档')
        }}</ElButton>
      </div>
      <div v-if="optionsError && !preview && !listError" class="information" role="alert">
        <p>{{ uiText('筛选选项加载失败') }}</p>
        <ElButton text size="small" @click="optionsAttempt++">{{ uiText('重试') }}</ElButton>
      </div>

      <div ref="recordsBody" class="records-body" :aria-busy="loading">
        <ElEmpty v-if="!hasAccess" :description="uiText('暂无查看权限')" />
        <ElSkeleton v-else-if="loading" :rows="4" animated />
        <div v-else-if="listError && !preview" class="error-state" role="alert">
          <p>{{ uiText('对话记录加载失败') }}</p>
          <div>
            <ElButton @click="listAttempt++">{{ uiText('重试') }}</ElButton>
            <ElButton v-if="!pinnedDevice" text @click="preview = 'manual'">{{
              uiText('查看示例')
            }}</ElButton>
          </div>
        </div>
        <ElEmpty v-else-if="needsKeyword" :description="uiText('输入关键词搜索问题或回答')">
          <ElButton text @click="preview = 'manual'">{{ uiText('查看示例') }}</ElButton>
        </ElEmpty>
        <ElEmpty v-else-if="!visibleRecords.length" :description="uiText('没有匹配的问答记录')">
          <ElButton v-if="hasFilter" @click="resetFilters">{{ uiText('清除筛选') }}</ElButton>
          <ElButton v-else-if="!preview && canBrowse" text @click="preview = 'empty'">{{
            uiText('查看示例')
          }}</ElButton>
        </ElEmpty>
        <table
          v-else
          class="records-table"
          :aria-label="uiText('问答记录')"
          :data-size="tableSettings.tableSize"
          :class="{
            'has-stripe': tableSettings.isZebra,
            'has-border': tableSettings.isBorder,
            'has-header-background': tableSettings.isHeaderBackground
          }"
        >
          <thead>
            <tr>
              <th
                v-for="column in columns"
                :key="column.prop"
                scope="col"
                :class="column.prop"
                :style="{ width: column.width }"
                >{{ column.label }}</th
              >
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in visibleRecords" :key="JSON.stringify([row.sessionId, row.id])">
              <td v-for="column in columns" :key="column.prop" :class="column.prop">
                <template v-if="column.prop === 'dialogue-cell'">
                  <p class="question"
                    ><template v-for="(part, i) in excerpt(row.question)" :key="i">
                      <mark v-if="part.hit">{{ part.text }}</mark
                      ><template v-else>{{ part.text }}</template>
                    </template></p
                  >
                  <p class="answer"
                    ><span class="answer-label">{{ uiText('回答') }}</span
                    ><template v-for="(part, i) in excerpt(row.answer)" :key="i">
                      <mark v-if="part.hit">{{ part.text }}</mark
                      ><template v-else>{{ part.text }}</template>
                    </template></p
                  >
                </template>
                <template v-else-if="column.prop === 'participant'">
                  <span class="guide">
                    <ElAvatar :size="34" :src="guideFace(row) || undefined" alt="">
                      {{ row.guideName.slice(0, 1) || '—' }}
                    </ElAvatar>
                    <span>{{ row.guideName || uiText('未记录') }}</span>
                  </span>
                </template>
                <template v-else-if="column.prop === 'location'">
                  <span>{{ row.schoolName || uiText('学校未记录') }}</span>
                  <small>{{ row.deviceCode || uiText('设备未记录') }}</small>
                </template>
                <template v-else-if="column.prop === 'turn-usage'">
                  <span v-if="row.inputMode || row.status">
                    <template v-if="row.inputMode">{{
                      uiText(modeNames[row.inputMode] || row.inputMode)
                    }}</template>
                    <template v-if="row.inputMode && row.status"> · </template>
                    <span v-if="row.status" :data-status="row.status">{{
                      uiText(statusNames[row.status] || row.status)
                    }}</span>
                  </span>
                  <small v-if="known(row.readyMs)">{{
                    uiText('音频就绪 {0}', duration(row.readyMs))
                  }}</small>
                  <small v-if="known(row.totalTokens) || known(row.estimatedCost)">{{
                    [
                      known(row.totalTokens) ? count(row.totalTokens) + ' Token' : '',
                      known(row.estimatedCost) ? money(row.estimatedCost) : ''
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  }}</small>
                </template>
                <template v-else-if="column.prop === 'time'">
                  <time :datetime="row.askedAt || row.sessionStartedAt">
                    {{ formatDateTime(row.askedAt || row.sessionStartedAt) }}
                  </time>
                  <small v-if="row.deviceNumber">{{
                    uiText('本机第 {0} 问 · 本次第 {1} 轮', row.deviceNumber, row.number)
                  }}</small>
                  <small v-else
                    >{{ row.askedAt ? uiText('提问时间') : uiText('会话开始时间') }}
                    {{ uiText('· 第') }} {{ row.number }} {{ uiText('轮') }}</small
                  >
                </template>
                <ArtButtonTable
                  v-else-if="column.prop === 'action'"
                  type="view"
                  :label="uiText('查看问答详情：') + row.question"
                  :title="uiText('查看详情')"
                  @click="openRecord(row)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <ArtPagination
        v-if="!loading && visibleTotal"
        v-model:current="page"
        v-model:size="pageSize"
        :total="visibleTotal"
      />
    </ElCard>

    <ElDrawer
      v-model="drawerOpen"
      :title="uiText('问答详情')"
      size="min(880px, 100%)"
      header-class="turn-drawer-header"
      body-class="turn-drawer-body"
      append-to-body
      destroy-on-close
    >
      <template #header="{ titleId }">
        <div class="drawer-heading">
          <ElButton v-if="previousTurns.length" text :icon="ArrowLeft" @click="goBack">{{
            uiText('返回上条')
          }}</ElButton>
          <h2 :id="titleId">{{ uiText('问答详情') }}</h2>
          <ElTag v-if="selection?.example" size="small" effect="plain" type="info">{{
            uiText('示例预览')
          }}</ElTag>
        </div>
      </template>
      <ElSkeleton v-if="detailLoading" :rows="6" animated />
      <div v-else-if="detailError" class="error-state" role="alert">
        <p>{{ uiText('问答详情加载失败') }}</p>
        <ElButton @click="detailAttempt++">{{ uiText('重试') }}</ElButton>
      </div>
      <TurnDetail
        v-else-if="detail"
        :key="JSON.stringify([detail.sessionId, detail.id])"
        :record="detail"
        :resume-code="detailResumeCode"
        :keyword="selection?.keyword"
        :can-browse="canBrowse"
        :example="selection?.example"
        :initial-tab="
          selection?.keyword || previousTurns.length || route.query.view === 'answer'
            ? 'answer'
            : 'analysis'
        "
        @open-source="openSource"
        @updated="refreshTurn"
        @deleted="removeTurn"
      />
    </ElDrawer>
  </section>
</template>

<script setup lang="ts">
  import ArtPagination from '@/components/core/tables/art-pagination/index.vue'
  import { usePageState } from '@/hooks/core/useListPagination'
  import { TABLE_TIME_WIDTH, actionColumnWidth } from '@/utils/table/columnLayout'
  import { uiText } from '@/locales/labels'
  import { debugVisits, debugVisitScope } from '../../digital/detail/debug-visit-directory'
  import { useUserStore } from '@/store/modules/user'
  import { computed, onDeactivated, reactive, ref, shallowRef, watch } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ArrowLeft } from '@element-plus/icons-vue'
  import { useTableColumns } from '@/hooks/core/useTableColumns'
  import { useTableStore } from '@/store/modules/table'
  import { count, known, money, duration, modeNames, statusNames } from './analytics'
  import {
    getTurnFilterOptions,
    getTurnRecord,
    listTurnRecords,
    type MemoryReference,
    type TurnDetailRecord,
    type TurnFilterOptions,
    type TurnRecord
  } from '@/api/conversation-records'
  import { formatDateTime } from '@/utils/date'
  import { exampleTurns } from './example-turns'
  import { guideFace } from './guide-face'
  import TurnDetail from './TurnDetail.vue'

  defineOptions({ name: 'AiConversationRecords' })

  const tableSettings = useTableStore()
  const { columns, columnChecks } = useTableColumns(() => [
    { prop: 'dialogue-cell', label: uiText('问题与回答'), fixed: 'left', disabled: true },
    { prop: 'participant', label: uiText('数字人') },
    { prop: 'location', label: uiText('学校 / 设备') },
    { prop: 'turn-usage', label: uiText('本轮用量') },
    { prop: 'time', label: uiText('时间'), width: TABLE_TIME_WIDTH + 'px' },
    { prop: 'action', label: uiText('操作'), fixed: 'right', width: actionColumnWidth(1) + 'px' }
  ])

  const facets = [
    { field: 'schoolName', options: 'schoolNames', label: uiText('学校') },
    { field: 'deviceCode', options: 'deviceCodes', label: uiText('设备') },
    { field: 'guideName', options: 'guideNames', label: uiText('数字人') }
  ] as const
  const emptyOptions: TurnFilterOptions = { schoolNames: [], deviceCodes: [], guideNames: [] }
  const route = useRoute()
  const router = useRouter()
  const pinnedDevice = computed(() => {
    const id = Number(route.query.deviceId)
    return Number.isSafeInteger(id) && id > 0 ? id : undefined
  })
  const visibleFacets = computed(() =>
    pinnedDevice.value ? facets.filter(({ field }) => field !== 'deviceCode') : facets
  )
  const deviceNumber = ref<number>()
  const access = computed(() =>
    Array.isArray(route.meta.conversationAccess) ? route.meta.conversationAccess : []
  )
  const canBrowse = computed(() => access.value.includes('sessions'))
  const canSearch = computed(() => access.value.includes('turns'))
  const hasAccess = computed(() => canBrowse.value || canSearch.value)
  const keyword = ref('')
  const term = computed(() => (canSearch.value ? keyword.value.trim() : ''))
  const filters = reactive({ schoolName: '', deviceCode: '', guideName: '' })
  const searchItems = computed(() => [
    { key: 'keyword', label: uiText('关键词'), hidden: !canSearch.value },
    { key: 'pinned', label: uiText('设备'), hidden: !pinnedDevice.value },
    ...visibleFacets.value.map(({ field, label }) => ({ key: field, label })),
    {
      key: 'deviceNumber',
      label: uiText('本机序号'),
      hidden: !pinnedDevice.value && !filters.deviceCode
    }
  ])
  const query = computed(() => ({
    keyword: term.value,
    schoolName: filters.schoolName || '',
    deviceCode: filters.deviceCode || '',
    deviceId: pinnedDevice.value,
    deviceNumber:
      pinnedDevice.value || filters.deviceCode ? deviceNumber.value || undefined : undefined,
    guideName: filters.guideName || ''
  }))
  const hasFilter = computed(() => Object.values(query.value).some(Boolean))
  const { page, pageSize } = usePageState()
  const recordsBody = ref<HTMLElement>()
  watch([page, pageSize], () => recordsBody.value?.scrollTo({ top: 0 }))
  const listAttempt = ref(0)
  const loading = ref(false)
  const listError = ref(false)
  const archive = shallowRef<TurnRecord[]>([])
  const total = ref(0)
  const preview = ref<'empty' | 'manual'>()
  const needsKeyword = computed(() => !preview.value && !canBrowse.value && !term.value)
  const previewNote = computed(() => {
    if (preview.value === 'empty') return uiText('暂无归档记录，以下为示例问答。')
    return listError.value
      ? uiText('归档加载失败，当前显示示例问答。')
      : uiText('当前显示示例问答。')
  })
  const filteredExamples = computed(() => {
    const needle = term.value.toLowerCase()
    return exampleTurns.filter(
      (row) =>
        facets.every(({ field }) => !filters[field] || row[field] === filters[field]) &&
        (!query.value.deviceNumber || row.deviceNumber === query.value.deviceNumber) &&
        (!pinnedDevice.value || row.deviceId === pinnedDevice.value) &&
        (!needle ||
          row.question.toLowerCase().includes(needle) ||
          row.answer.toLowerCase().includes(needle))
    )
  })
  const visibleRecords = computed(() =>
    preview.value
      ? filteredExamples.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value)
      : archive.value
  )
  const visibleTotal = computed(() => (preview.value ? filteredExamples.value.length : total.value))
  const showCount = computed(
    () =>
      hasAccess.value &&
      !loading.value &&
      !needsKeyword.value &&
      (preview.value || !listError.value)
  )
  const options = shallowRef<TurnFilterOptions>(emptyOptions)
  const optionsError = ref(false)
  const optionsAttempt = ref(0)
  const exampleOptions: TurnFilterOptions = { schoolNames: [], deviceCodes: [], guideNames: [] }
  for (const facet of facets) {
    exampleOptions[facet.options] = [
      ...new Set(exampleTurns.map((record) => record[facet.field]).filter(Boolean))
    ]
  }
  const visibleOptions = computed(() => (preview.value ? exampleOptions : options.value))
  const optionKeyword = computed(() => (canBrowse.value ? '' : term.value))

  type TurnSelection = {
    row: Pick<TurnRecord, 'id' | 'sessionId'>
    keyword: string
    example: boolean
  }
  const selection = shallowRef<TurnSelection>()
  const previousTurns = ref<TurnSelection[]>([])
  const drawerOpen = computed({
    get: () => !!selection.value,
    set: (value) => {
      if (!value) {
        selection.value = undefined
        if (route.name === 'AiConversationRecords' && route.query.turnId) {
          const query = { ...route.query }
          delete query.turnId
          delete query.sessionId
          delete query.view
          void router.replace({ query })
        }
      }
    }
  })
  const detailAttempt = ref(0)
  const detailLoading = ref(false)
  const detailError = ref(false)
  const detail = shallowRef<TurnDetailRecord>()

  const user = useUserStore()
  const detailResumeCode = computed(() => {
    const record = detail.value
    if (record?.trace?.source !== 'admin-debug') return undefined
    const scope = debugVisitScope(user.info.userId ?? user.info.userName, user.info.schoolId)
    return Array.from(debugVisits(scope)).find(([, id]) => id === record.sessionId)?.[0]
  })

  function queryRecords() {
    page.value = 1
    listAttempt.value++
    optionsAttempt.value++
  }
  function clearFilters() {
    deviceNumber.value = undefined
    keyword.value = ''
    filters.schoolName = ''
    filters.deviceCode = ''
    filters.guideName = ''
  }
  function releaseDevice() {
    const other = { ...route.query }
    delete other.deviceCode
    delete other.deviceId
    deviceNumber.value = undefined
    return router.replace({ query: other })
  }
  function resetFilters() {
    clearFilters()
    if (pinnedDevice.value) void releaseDevice()
  }
  watch([pinnedDevice, () => filters.deviceCode], () => {
    deviceNumber.value = undefined
    if (pinnedDevice.value) preview.value = undefined
  })
  function returnToArchive() {
    clearFilters()
    preview.value = undefined
    listAttempt.value++
    optionsAttempt.value++
  }
  function resetView() {
    selection.value = undefined
    preview.value = undefined
    page.value = 1
    clearFilters()
  }
  onDeactivated(resetView)
  watch([canBrowse, canSearch], resetView, { flush: 'sync' })
  watch(
    [query, preview],
    () => {
      page.value = 1
      selection.value = undefined
    },
    { flush: 'sync' }
  )

  watch(
    [optionKeyword, canBrowse, canSearch, preview, optionsAttempt],
    ([needle, browse, search, demo], previous, onCleanup) => {
      let active = true
      let timer: ReturnType<typeof setTimeout> | undefined
      onCleanup(() => {
        active = false
        clearTimeout(timer)
      })
      options.value = emptyOptions
      optionsError.value = false
      if (demo || (!browse && !(search && needle))) return
      async function load() {
        try {
          const result = await getTurnFilterOptions(needle || undefined)
          if (active) options.value = result
        } catch {
          if (active) optionsError.value = true
        }
      }
      if (needle && needle !== previous?.[0]) timer = setTimeout(load, 220)
      else void load()
    },
    { immediate: true }
  )

  watch(
    [query, page, canBrowse, canSearch, listAttempt, preview, pageSize],
    ([params, current, browse, search, , demo, size], previous, onCleanup) => {
      let active = true
      let timer: ReturnType<typeof setTimeout> | undefined
      onCleanup(() => {
        active = false
        clearTimeout(timer)
      })
      if (demo) {
        loading.value = false
        return
      }
      archive.value = []
      total.value = 0
      listError.value = false
      loading.value = browse || (search && !!params.keyword)
      if (!loading.value) return
      async function load() {
        try {
          const result = await listTurnRecords(current, size, params)
          if (!active) return
          archive.value = result.records
          total.value = result.total
          const last = Math.max(1, Math.ceil(result.total / size))
          if (current > last) page.value = last
        } catch {
          if (active) listError.value = true
        } finally {
          if (active) loading.value = false
        }
      }
      if (params.keyword && params.keyword !== previous?.[0]?.keyword) timer = setTimeout(load, 220)
      else void load()
    },
    { immediate: true }
  )

  function openRecord(row: TurnRecord) {
    previousTurns.value = []
    selection.value = { row, keyword: term.value, example: !!preview.value }
  }
  watch(
    () => [route.name, route.query.sessionId, route.query.turnId, canBrowse.value],
    ([name, sessionId, id, browse]) => {
      if (
        name !== 'AiConversationRecords' ||
        !browse ||
        typeof sessionId !== 'string' ||
        !sessionId ||
        typeof id !== 'string' ||
        !id
      )
        return
      previousTurns.value = []
      selection.value = { row: { sessionId, id }, keyword: '', example: false }
    },
    { immediate: true, flush: 'post' }
  )
  function openSource(source: MemoryReference) {
    if (
      !canBrowse.value ||
      !source.available ||
      !selection.value ||
      !source.sessionId ||
      !source.id
    )
      return
    previousTurns.value.push(selection.value)
    selection.value = {
      row: { id: source.id, sessionId: source.sessionId },
      keyword: '',
      example: selection.value.example
    }
  }
  function goBack() {
    selection.value = previousTurns.value.pop()
  }
  function refreshTurn() {
    detailAttempt.value++
    listAttempt.value++
  }
  function removeTurn() {
    if (previousTurns.value.length) goBack()
    else selection.value = undefined
    listAttempt.value++
    optionsAttempt.value++
  }
  watch(
    [selection, detailAttempt],
    async ([selected], _, onCleanup) => {
      let active = true
      onCleanup(() => {
        active = false
      })
      detail.value = undefined
      detailError.value = false
      detailLoading.value = false
      if (!selected) return
      const { row } = selected
      if (selected.example) {
        detail.value = exampleTurns.find(
          (item) => item.sessionId === row.sessionId && item.id === row.id
        )
        return
      }
      detailLoading.value = true
      try {
        const record = await getTurnRecord(row.sessionId, row.id, selected.keyword || undefined)
        if (active) detail.value = record
      } catch {
        if (active) detailError.value = true
      } finally {
        if (active) detailLoading.value = false
      }
    },
    { immediate: true }
  )

  function excerpt(value: string) {
    if (!value) return [{ text: uiText('未记录'), hit: false }]
    const needle = term.value
    const index = needle ? value.toLowerCase().indexOf(needle.toLowerCase()) : -1
    const from = Math.max(0, index - 22)
    const end = Math.max(from + 80, index + needle.length)
    const text = (from ? '…' : '') + value.slice(from, end) + (end < value.length ? '…' : '')
    if (index < 0) return [{ text, hit: false }]
    const markStart = index - from + Number(from > 0)
    return [
      { text: text.slice(0, markStart), hit: false },
      { text: text.slice(markStart, markStart + needle.length), hit: true },
      { text: text.slice(markStart + needle.length), hit: false }
    ]
  }
</script>

<style scoped>
  .turn-usage [data-status='completed'],
  .turn-usage [data-status='success'] {
    color: var(--el-color-success-dark-2);
  }

  .turn-usage [data-status='failed'],
  .turn-usage [data-status='speechFailed'] {
    color: var(--el-color-danger-dark-2);
  }

  .turn-usage small {
    display: block;
    margin-top: 3px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .records-page {
    min-width: 0;
    container-type: inline-size;
    color: var(--el-text-color-primary);
  }

  .drawer-heading,
  .information {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }

  .drawer-heading h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
  }

  :global(.el-drawer__header.turn-drawer-header) {
    padding: 16px clamp(16px, 3vw, 26px);
    margin: 0;
    color: var(--el-text-color-primary);
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  :global(.el-drawer__body.turn-drawer-body) {
    padding: 0 clamp(16px, 3vw, 26px) 24px;
  }

  :global(.turn-drawer-body > .el-skeleton) {
    margin-top: 20px;
  }

  .records-card :deep(> .el-card__body) {
    display: flex;
    flex-direction: column;
  }

  .list-header h3 {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
  }

  .list-header small,
  .time small,
  .location small,
  .information {
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  .list-header {
    margin-bottom: 10px;
  }

  .information {
    padding: 8px 12px;
    margin-bottom: 12px;
    background: var(--el-fill-color-lighter);
    border-radius: 6px;
  }

  .information p {
    margin: 0;
  }

  .information .el-button {
    margin-left: auto;
  }

  .records-body {
    flex: 1 1 auto;
    min-height: 180px;
    overflow: auto;
  }

  .records-table {
    width: 100%;
    font-size: 14px;
    line-height: 1.55;
    text-align: left;
    table-layout: fixed;
    border-collapse: collapse;
  }

  .records-table th {
    position: sticky;
    top: 0;
    z-index: 1;
    padding: 10px 12px;
    font-size: 14px;
    font-weight: 600;
    color: var(--el-text-color-secondary);
    background-color: var(--default-box-color);
  }

  .records-table.has-header-background th {
    background: var(--el-fill-color-lighter);
  }

  .records-table.has-stripe tbody tr:nth-child(even) {
    background: var(--el-fill-color-lighter);
  }

  .records-table.has-border :is(td, th) {
    border: 1px solid var(--el-border-color-lighter);
  }

  .records-table[data-size='small'] {
    --row-padding: 8px;
  }

  .records-table[data-size='large'] {
    --row-padding: 22px;
  }

  .records-table th.dialogue-cell {
    width: 42%;
  }

  .time time {
    white-space: nowrap;
  }

  .records-table td {
    padding: var(--row-padding, 15px) 12px;
    overflow-wrap: anywhere;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  .records-table tbody tr:last-child td {
    border-bottom: 0;
  }

  .records-table tbody tr:hover {
    background: var(--el-fill-color-lighter);
  }

  .question,
  .answer {
    display: -webkit-box;
    margin: 0;
    overflow: hidden;
    -webkit-box-orient: vertical;
  }

  .question {
    -webkit-line-clamp: 2;
    font-weight: 600;
  }

  .answer {
    margin-top: 4px;
    -webkit-line-clamp: 2;
    font-size: 13px;
    color: var(--el-text-color-regular);
  }

  .answer-label {
    margin-right: 6px;
    color: var(--el-text-color-secondary);
  }

  mark {
    color: inherit;
    background: var(--el-color-warning-light-7);
  }

  .guide {
    display: inline-flex;
    gap: 8px;
    align-items: center;
  }

  .guide .el-avatar {
    flex-shrink: 0;
    font-size: 14px;
    font-weight: 600;
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }

  .location small,
  .time small {
    display: block;
    margin-top: 3px;
  }

  .error-state {
    display: grid;
    gap: 8px;
    justify-items: center;
    padding: 36px 0;
  }

  @container (width <= 840px) {
    .records-table,
    .records-table tbody {
      display: block;
    }

    .records-table thead {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }

    .records-table tbody tr {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 6px 12px;
      padding: var(--row-padding, 12px) 0;
      border-bottom: 1px solid var(--el-border-color-lighter);
    }

    .records-table tbody tr:last-child {
      border-bottom: 0;
    }

    .records-table td {
      display: block;
      padding: 0;
      border-bottom: 0;
    }

    .dialogue-cell {
      grid-column: 1/-1;
    }

    .location {
      grid-row: 3;
      grid-column: 1;
    }

    .location,
    .time {
      font-size: 13px;
      color: var(--el-text-color-regular);
    }

    .time {
      grid-column: 1/-1;
    }

    .time small,
    .location small {
      display: inline;
      margin-left: 6px;
    }

    td.action {
      grid-row: 2;
      grid-column: 2;
      align-self: center;
    }
  }
</style>
