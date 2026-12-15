<template>
  <section v-loading="loading" class="workbook">
    <ElAlert v-if="error" :title="error" type="warning" :closable="false" />
    <template v-else-if="book">
      <div class="sheet-tools">
        <ElSelect v-model="selectedSheet" :aria-label="uiText('工作表')" @change="resetPages">
          <ElOption
            v-for="sheetName in book.SheetNames"
            :key="sheetName"
            :label="sheetName"
            :value="sheetName"
          />
        </ElSelect>
        <span>{{ uiText('{0} 行 · {1} 列', rowTotal, colTotal) }}</span>
      </div>
      <div v-if="rowTotal" class="sheet-grid">
        <table :aria-label="selectedSheet">
          <thead
            ><tr
              ><th aria-hidden="true" /><th v-for="column in columns" :key="column" scope="col">{{
                utils?.encode_col(column)
              }}</th></tr
            ></thead
          >
          <tbody
            ><tr v-for="row in visibleRows" :key="row.index"
              ><th scope="row">{{ row.index + 1 }}</th>
              <td
                v-for="cell in row.cells"
                :key="cell.column"
                :rowspan="cell.down"
                :colspan="cell.across"
                :class="{ numeric: cell.numeric }"
                >{{ cell.value }}</td
              >
            </tr></tbody
          >
        </table>
      </div>
      <ElEmpty v-else :description="uiText('该工作表为空')" :image-size="48" />
      <div v-if="rowTotal > pageRows || colTotal > pageCols" class="sheet-pages">
        <ElPagination
          v-if="rowTotal > pageRows"
          v-model:current-page="rowPage"
          :page-size="pageRows"
          :total="rowTotal"
          layout="prev, pager, next"
          :pager-count="5"
          :aria-label="uiText('行分页')"
        />
        <div v-if="colTotal > pageCols"
          >{{ uiText('列') }}
          <ElPagination
            v-model:current-page="colPage"
            :page-size="pageCols"
            :total="colTotal"
            layout="prev, pager, next"
            :pager-count="5"
            :aria-label="uiText('列分页')"
        /></div>
      </div>
    </template>
  </section>
</template>
<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { computed, ref, shallowRef, watch } from 'vue'
  import type { WorkBook } from 'xlsx'
  import { readKnowledgeWorkbook } from '../knowledge-documents'
  const props = defineProps<{ src: string; name: string }>()
  const book = shallowRef<WorkBook>(),
    utils = shallowRef<(typeof import('xlsx'))['utils']>()
  const selectedSheet = ref(''),
    loading = ref(false),
    error = ref('')
  const rowPage = ref(1),
    colPage = ref(1),
    pageRows = 50,
    pageCols = 40
  function resetPages() {
    rowPage.value = colPage.value = 1
  }
  watch(
    () => [props.src, props.name],
    async (_, __, onCleanup) => {
      const controller = new AbortController()
      onCleanup(() => controller.abort())
      loading.value = true
      error.value = ''
      book.value = undefined
      try {
        const response = await fetch(props.src, { signal: controller.signal })
        if (!response.ok) throw new Error(uiText('原件读取失败'))
        const workbook = await readKnowledgeWorkbook(await response.arrayBuffer(), props.name)
        const module = await import('xlsx')
        if (controller.signal.aborted) return
        utils.value = module.utils
        book.value = workbook
        selectedSheet.value = workbook.SheetNames[0] || ''
        resetPages()
      } catch {
        if (!controller.signal.aborted)
          error.value = uiText('表格读取失败，请检查文件或下载原件查看。')
      } finally {
        if (!controller.signal.aborted) loading.value = false
      }
    },
    { immediate: true }
  )
  const sheet = computed(() => book.value?.Sheets[selectedSheet.value])
  const range = computed(() =>
    sheet.value?.['!ref'] && utils.value ? utils.value.decode_range(sheet.value['!ref']) : undefined
  )
  const rowTotal = computed(() => (range.value ? range.value.e.r - range.value.s.r + 1 : 0))
  const colTotal = computed(() => (range.value ? range.value.e.c - range.value.s.c + 1 : 0))
  const columns = computed(() => {
    if (!range.value) return []
    const start = range.value.s.c + (colPage.value - 1) * pageCols
    return Array.from(
      { length: Math.min(pageCols, range.value.e.c - start + 1) },
      (_, i) => start + i
    )
  })
  const visibleRows = computed(() => {
    const helpers = utils.value,
      ws = sheet.value,
      area = range.value
    if (!helpers || !ws || !area || !columns.value.length) return []
    const top = area.s.r + (rowPage.value - 1) * pageRows,
      bottom = Math.min(area.e.r, top + pageRows - 1)
    const left = columns.value[0],
      right = columns.value[columns.value.length - 1]
    const merged = new Map<
      string,
      { row: number; column: number; down: number; across: number } | null
    >()
    for (const rect of ws['!merges'] || []) {
      const r0 = Math.max(rect.s.r, top),
        r1 = Math.min(rect.e.r, bottom),
        c0 = Math.max(rect.s.c, left),
        c1 = Math.min(rect.e.c, right)
      for (let r = r0; r <= r1; r++)
        for (let c = c0; c <= c1; c++)
          merged.set(
            r + ',' + c,
            r === r0 && c === c0
              ? { row: rect.s.r, column: rect.s.c, down: r1 - r0 + 1, across: c1 - c0 + 1 }
              : null
          )
    }
    return Array.from({ length: Math.max(0, bottom - top + 1) }, (_, index) => {
      const row = top + index
      const cells = columns.value.flatMap((column) => {
        const region = merged.get(row + ',' + column)
        if (region === null) return []
        const cell = ws[helpers.encode_cell({ r: region?.row ?? row, c: region?.column ?? column })]
        return [
          {
            column,
            down: region?.down ?? 1,
            across: region?.across ?? 1,
            numeric: cell?.t === 'n',
            value: cell
              ? cell.w || (cell.v == null && cell.f ? '=' + cell.f : helpers.format_cell(cell))
              : ''
          }
        ]
      })
      return { index: row, cells }
    })
  })
</script>
<style scoped>
  .workbook {
    min-height: 200px;
  }

  .sheet-tools,
  .sheet-pages,
  .sheet-pages > div {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
  }

  .sheet-tools {
    margin-bottom: 12px;
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  .sheet-tools .el-select {
    width: min(240px, 100%);
  }

  .sheet-grid {
    overflow: auto;
    border: 1px solid var(--el-border-color-lighter);
  }

  table {
    min-width: 100%;
    font-size: 14px;
    color: var(--el-text-color-primary);
    border-spacing: 0;
    border-collapse: separate;
  }

  th,
  td {
    padding: 6px 10px;
    line-height: 1.6;
    vertical-align: top;
    border-right: 1px solid var(--el-border-color-lighter);
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  th {
    font-size: 12px;
    font-weight: 500;
    color: var(--el-text-color-secondary);
    background: var(--el-fill-color-light);
  }

  tbody th {
    position: sticky;
    left: 0;
    text-align: center;
  }

  td {
    min-width: 85px;
    max-width: 440px;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
    background: var(--el-bg-color);
  }

  td.numeric {
    text-align: right;
  }

  .sheet-pages {
    margin-top: 12px;
  }
</style>
