<template>
  <div ref="container" class="pagination custom-pagination" :class="options?.align ?? 'center'">
    <ElPagination
      :page-sizes="options?.pageSizes ?? defaultPageSizes"
      :background="options?.background ?? true"
      :hide-on-single-page="options?.hideOnSinglePage ?? false"
      :size="options?.size ?? 'default'"
      :pager-count="options?.pagerCount ?? (width > 840 ? 7 : 5)"
      :layout="layout"
      :total="total"
      :disabled="disabled"
      :page-size="size"
      :current-page="current"
      @size-change="emit('update:size', $event)"
      @current-change="emit('update:current', $event)"
    />
  </div>
</template>

<script lang="ts">
  /** 分页器配置选项接口 */
  export interface PaginationOptions {
    /** 每页显示个数选择器的选项列表 */
    pageSizes?: number[]
    /** 分页器的对齐方式 */
    align?: 'left' | 'center' | 'right'
    /** 分页器的布局 */
    layout?: string
    /** 是否显示分页器背景 */
    background?: boolean
    /** 只有一页时是否隐藏分页器 */
    hideOnSinglePage?: boolean
    /** 分页器的大小 */
    size?: 'small' | 'default' | 'large'
    /** 分页器的页码数量 */
    pagerCount?: number
  }
</script>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import { useElementSize } from '@vueuse/core'

  const props = defineProps<{
    current: number
    size: number
    total: number
    disabled?: boolean
    options?: PaginationOptions
  }>()
  const emit = defineEmits<{
    'update:size': [size: number]
    'update:current': [current: number]
  }>()
  const container = ref<HTMLElement>()
  const defaultPageSizes = [10, 20, 30, 50, 100]
  const { width, height } = useElementSize(container)
  defineExpose({ height })

  // 抽屉和全屏列表的可用宽度与窗口宽度不同。
  const layout = computed(
    () =>
      props.options?.layout ??
      (width.value && width.value < 660
        ? 'prev, pager, next, sizes, jumper, total'
        : 'total, prev, pager, next, sizes, jumper')
  )
</script>

<style scoped lang="scss">
  .pagination {
    display: flex;
    flex-shrink: 0;
    min-width: 0;
    margin-top: 13px;
    container-type: inline-size;

    &.left {
      justify-content: flex-start;
    }

    &.center {
      justify-content: center;
    }

    &.right {
      justify-content: flex-end;
    }

    :deep(.el-select) {
      width: 102px !important;
    }

    :deep(.el-pagination) {
      flex-wrap: wrap;
      row-gap: 10px;
      justify-content: inherit;

      .btn-prev,
      .btn-next,
      li {
        box-sizing: border-box;
        font-weight: 400;
        background-color: transparent;
        border: 1px solid var(--art-gray-300);
        transition: border-color 0.15s;

        &:hover:not(.is-disabled, :disabled) {
          color: var(--theme-color);
          border-color: var(--theme-color);
        }
      }

      li.is-active,
      li.is-active:hover {
        font-weight: 400;
        color: #fff;
        background-color: var(--theme-color);
        border-color: var(--theme-color);
      }

      @media (width <= 640px) {
        padding-bottom: max(30px, env(safe-area-inset-bottom));
      }
    }
  }

  .el-full-screen .pagination :deep(.el-pagination) {
    padding-bottom: max(30px, env(safe-area-inset-bottom));
  }

  @container (width < 400px) {
    :deep(.el-pagination.is-background) {
      .btn-prev,
      .btn-next,
      .el-pager li {
        margin-inline: 2px;
      }

      .el-pagination__jump,
      .el-pagination__sizes,
      .el-pagination__total {
        margin-inline: 4px;
      }
    }
  }

  @container (width < 300px) {
    :deep(.el-pagination.is-background) {
      .btn-prev,
      .btn-next,
      .el-pager li {
        min-width: 24px;
        padding-inline: 3px !important;
        margin-inline: 1px;
      }
    }
  }
</style>
