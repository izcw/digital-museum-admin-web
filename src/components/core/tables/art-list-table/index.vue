<!-- 供使用 ElTableColumn 插槽的列表复用用户管理的工具栏和表格偏好。 -->
<template>
  <Teleport to="body" :disabled="!fullscreen">
    <div
      ref="container"
      v-loading="!!loading"
      class="art-list-table"
      :class="{ 'has-pagination': slots.pagination }"
    >
      <TableContent />
    </div>
  </Teleport>
</template>

<script setup lang="ts">
  import { cloneVNode, Fragment, h, ref, useAttrs, useSlots, watch, type VNode } from 'vue'
  import { useElementSize } from '@vueuse/core'
  import { ElTable } from 'element-plus'
  import type { ColumnOption } from '@/types/component'
  import { useTableStore } from '@/store/modules/table'
  import { fixedColumnLayout, orderedColumnChecks } from '@/utils/table/columnLayout'
  import ArtTableHeader from '../art-table-header/index.vue'

  defineOptions({ name: 'ArtListTable', inheritAttrs: false })
  const props = defineProps<{ loading?: boolean; page?: number; onRefresh?: () => void }>()
  const slots = useSlots()
  const attrs = useAttrs()
  const settings = useTableStore()
  const preferences = ref<ColumnOption[]>([])
  const fullscreen = ref(false)
  const container = ref<HTMLElement>()
  const results = ref<HTMLElement>()
  watch(
    () => props.page,
    () => results.value?.scrollTo({ top: 0 })
  )
  const { width } = useElementSize(container)

  // 只处理当前渲染的列，保留列自身的插槽、格式化、权限判断及事件。
  function collectColumns(nodes: VNode[]): VNode[] {
    return nodes.flatMap((node) => {
      if (node.type === Fragment && Array.isArray(node.children)) {
        return collectColumns(node.children as VNode[])
      }
      return node.props && typeof node.type !== 'symbol' ? [node] : []
    })
  }

  const TableContent = () => {
    const nodes = collectColumns(slots.default?.() ?? [])
    const byKey = new Map<string, VNode>()
    const available = nodes.map((node, index): ColumnOption => {
      const p = node.props!
      const key = p.columnKey || p['column-key'] || p.prop || p.type || p.label || String(index)
      byKey.set(key, node)
      return {
        prop: key,
        type: p.type,
        label: p.label,
        width: p.width,
        minWidth: p.minWidth ?? p['min-width'],
        fixed: p.fixed
      }
    })
    const checks = orderedColumnChecks(available, preferences.value)
    const visible = checks.filter((c) => c.visible !== false)
    const layout = fixedColumnLayout(visible, width.value)
    const columns = visible.map((c) => {
      const node = byKey.get(c.prop!)!
      const fixed =
        layout === 'all' || (layout === 'operation' && c.prop === 'operation') ? c.fixed : false
      return cloneVNode(node, { key: c.prop, fixed })
    })
    const tools = h(
      ArtTableHeader,
      {
        columns: checks.filter((c) => c.label || c.type === 'selection'),
        'onUpdate:columns': (value: ColumnOption[]) => {
          preferences.value = value
        },
        loading: props.loading,
        layout: props.onRefresh ? undefined : 'size,fullscreen,columns,settings',
        fullClass: 'art-list-table',
        onFullscreen: (value: boolean) => {
          fullscreen.value = value
        },
        onRefresh: props.onRefresh
      },
      { left: slots.left }
    )
    const table = h(
      ElTable,
      {
        ...attrs,
        size: settings.tableSize,
        stripe: settings.isZebra,
        border: settings.isBorder,
        headerCellStyle: {
          background: settings.isHeaderBackground
            ? 'var(--el-fill-color-lighter)'
            : 'var(--default-box-color)'
        }
      },
      { default: () => columns, empty: slots.empty, append: slots.append }
    )
    const body = [slots.before?.(), table, slots.after?.()]
    if (!slots.pagination) return [tools, ...body]
    return [tools, h('div', { ref: results, class: 'table-results' }, body), slots.pagination()]
  }
</script>

<style lang="scss" scoped>
  .art-list-table {
    min-width: 0;

    &.el-full-screen {
      display: block;
      overflow: auto;
    }

    &.has-pagination {
      display: flex;
      flex-direction: column;
      height: 100%;

      :deep(.table-results) {
        flex: 1 1 auto;
        min-height: 180px;
        overflow: auto;
      }
    }

    :deep(.art-table-header) {
      margin-bottom: 10px;
    }
  }
</style>
