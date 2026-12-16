<!-- 表格头部，包含表格大小、刷新、全屏、列设置、其他设置 -->
<template>
  <div ref="toolbar" class="art-table-header">
    <div class="table-actions"><slot name="left" /></div>
    <div class="table-tools">
      <button
        v-if="shouldShow('refresh')"
        type="button"
        class="button"
        :title="uiText('刷新')"
        :aria-label="uiText('刷新')"
        :disabled="loading"
        @click="refresh"
        :class="{ loading: loading && isManualRefresh }"
      >
        <ArtSvgIcon
          icon="ri:refresh-line"
          :class="loading && isManualRefresh ? 'animate-spin text-g-600' : ''"
        />
      </button>

      <ElDropdown v-if="shouldShow('size')" @command="handleTableSizeChange">
        <button type="button" class="button" :title="tools.size" :aria-label="tools.size">
          <ArtSvgIcon icon="ri:arrow-up-down-fill" />
        </button>
        <template #dropdown>
          <ElDropdownMenu>
            <div
              v-for="item in tableSizeOptions"
              :key="item.value"
              class="table-size-btn-item [&_.el-dropdown-menu__item]:!mb-[3px] last:[&_.el-dropdown-menu__item]:!mb-0"
            >
              <ElDropdownItem
                :key="item.value"
                :command="item.value"
                :class="tableSize === item.value ? '!bg-g-300/55' : ''"
              >
                {{ item.label }}
              </ElDropdownItem>
            </div>
          </ElDropdownMenu>
        </template>
      </ElDropdown>

      <button
        v-if="shouldShow('fullscreen')"
        type="button"
        class="button"
        :title="isFullScreen ? tools.exit : tools.full"
        :aria-label="isFullScreen ? tools.exit : tools.full"
        :aria-pressed="isFullScreen"
        @click="toggleFullScreen"
      >
        <ArtSvgIcon :icon="isFullScreen ? 'ri:fullscreen-exit-line' : 'ri:fullscreen-line'" />
      </button>

      <!-- 列设置 -->
      <ElPopover
        v-if="shouldShow('columns') && columns.length"
        :width="200"
        placement="bottom"
        trigger="click"
      >
        <template #reference>
          <button type="button" class="button" :title="tools.columns" :aria-label="tools.columns">
            <ArtSvgIcon icon="ri:align-right" />
          </button>
        </template>
        <div>
          <ElScrollbar max-height="380px">
            <VueDraggable
              v-model="columns"
              :disabled="false"
              filter=".fixed-column"
              :prevent-on-filter="false"
              @move="checkColumnMove"
            >
              <div
                v-for="item in columns"
                :key="item.prop || item.type"
                class="column-option flex-c"
                :class="{ 'fixed-column': item.fixed }"
              >
                <div
                  class="drag-icon mr-2 h-4.5 flex-cc text-g-500"
                  :class="item.fixed ? 'cursor-default text-g-300' : 'cursor-move'"
                >
                  <ArtSvgIcon
                    :icon="item.fixed ? 'ri:unpin-line' : 'ri:drag-move-2-fill'"
                    class="text-base"
                  />
                </div>
                <ElCheckbox
                  :model-value="getColumnVisibility(item)"
                  @update:model-value="(val) => updateColumnVisibility(item, val)"
                  :disabled="item.disabled"
                  class="flex-1 min-w-0 [&_.el-checkbox__label]:overflow-hidden [&_.el-checkbox__label]:text-ellipsis [&_.el-checkbox__label]:whitespace-nowrap"
                  >{{
                    item.label || (item.type === 'selection' ? t('table.selection') : '')
                  }}</ElCheckbox
                >
              </div>
            </VueDraggable>
          </ElScrollbar>
        </div>
      </ElPopover>
      <!-- 其他设置 -->
      <ElPopover v-if="shouldShow('settings')" placement="bottom" trigger="click">
        <template #reference>
          <button type="button" class="button" :title="tools.settings" :aria-label="tools.settings">
            <ArtSvgIcon icon="ri:settings-line" />
          </button>
        </template>
        <div class="flex flex-col">
          <ElCheckbox
            v-if="showSearchBar != null && shouldShow('search')"
            :model-value="showSearchBar"
            @change="search"
            >{{ tools.search }}</ElCheckbox
          >
          <ElCheckbox v-if="showZebra" v-model="isZebra" :value="true">{{
            t('table.zebra')
          }}</ElCheckbox>
          <ElCheckbox v-if="showBorder" v-model="isBorder" :value="true">{{
            t('table.border')
          }}</ElCheckbox>
          <ElCheckbox v-if="showHeaderBackground" v-model="isHeaderBackground" :value="true">{{
            t('table.headerBackground')
          }}</ElCheckbox>
        </div>
      </ElPopover>
      <slot name="right"></slot>
    </div>
    <div v-if="$slots.bottom" class="table-extra"><slot name="bottom" /></div>
  </div>
</template>

<script lang="ts" setup>
  import { computed, ref, onMounted, onBeforeUnmount, onDeactivated } from 'vue'
  import { displayLanguage } from '@/locales/languages'
  import { uiText } from '@/locales/labels'
  import { storeToRefs } from 'pinia'
  import { TableSizeEnum } from '@/enums/formEnum'
  import { useTableStore } from '@/store/modules/table'
  import { VueDraggable } from 'vue-draggable-plus'
  import { useI18n } from 'vue-i18n'
  import type { ColumnOption } from '@/types/component'
  import { ElScrollbar, useZIndex } from 'element-plus'

  defineOptions({ name: 'ArtTableHeader' })

  const { t } = useI18n()
  const toolbar = ref<HTMLElement>()
  const { nextZIndex } = useZIndex()
  const tools = computed(
    () =>
      ({
        zh: {
          size: '行高',
          full: '全屏',
          exit: '退出全屏',
          columns: '列设置',
          settings: '表格设置',
          search: '显示筛选栏'
        },
        'yue-HK': {
          size: '行高',
          full: '全螢幕',
          exit: '退出全螢幕',
          columns: '欄位設定',
          settings: '表格設定',
          search: '顯示篩選列'
        },
        en: {
          size: 'Row height',
          full: 'Full screen',
          exit: 'Exit full screen',
          columns: 'Columns',
          settings: 'Table settings',
          search: 'Show filters'
        }
      })[displayLanguage.value]
  )

  interface Props {
    /** 斑马纹 */
    showZebra?: boolean
    /** 边框 */
    showBorder?: boolean
    /** 表头背景 */
    showHeaderBackground?: boolean
    /** 全屏 class */
    fullClass?: string
    /** 组件布局，子组件名用逗号分隔 */
    layout?: string
    /** 加载中 */
    loading?: boolean
    /** 搜索栏显示状态 */
    showSearchBar?: boolean
  }

  const props = withDefaults(defineProps<Props>(), {
    showZebra: true,
    showBorder: true,
    showHeaderBackground: true,
    fullClass: 'art-page-view',
    layout: 'search,refresh,size,fullscreen,columns,settings',
    showSearchBar: undefined
  })

  const columns = defineModel<ColumnOption[]>('columns', {
    required: false,
    default: () => []
  })

  const emit = defineEmits<{
    (e: 'refresh'): void
    (e: 'search'): void
    (e: 'update:showSearchBar', value: boolean): void
    (e: 'fullscreen', value: boolean): void
  }>()

  /**
   * 获取列的显示状态
   * 优先使用 visible 字段，如果不存在则使用 checked 字段
   */
  const getColumnVisibility = (col: ColumnOption): boolean => {
    if (col.visible !== undefined) {
      return col.visible
    }
    return col.checked ?? true
  }

  /**
   * 更新列的显示状态
   * 同时更新 checked 和 visible 字段以保持兼容性
   */
  const updateColumnVisibility = (col: ColumnOption, value: boolean | string | number): void => {
    columns.value = columns.value.map((item) =>
      item === col ? { ...item, checked: !!value, visible: !!value } : item
    )
  }

  /** 表格大小选项配置 */
  const tableSizeOptions = computed(() => [
    { value: TableSizeEnum.SMALL, label: t('table.sizeOptions.small') },
    { value: TableSizeEnum.DEFAULT, label: t('table.sizeOptions.default') },
    { value: TableSizeEnum.LARGE, label: t('table.sizeOptions.large') }
  ])

  const tableStore = useTableStore()
  const { tableSize, isZebra, isBorder, isHeaderBackground } = storeToRefs(tableStore)

  /** 解析 layout 属性，转换为数组 */
  const layoutItems = computed(() => {
    return props.layout.split(',').map((item) => item.trim())
  })

  /**
   * 检查组件是否应该显示
   * @param componentName 组件名称
   * @returns 是否显示
   */
  const shouldShow = (componentName: string) => {
    return layoutItems.value.includes(componentName)
  }

  /**
   * 拖拽移动事件处理 - 防止固定列位置改变
   * @param evt move事件对象
   * @returns 是否允许移动
   */
  const checkColumnMove = (event: any) => {
    // 拖拽进入的目标 DOM 元素
    const toElement = event.related as HTMLElement
    // 如果目标位置是 fixed 列，则不允许移动
    if (toElement && toElement.classList.contains('fixed-column')) {
      return false
    }
    return true
  }

  /** 搜索事件处理 */
  const search = () => {
    // 切换搜索栏显示状态
    emit('update:showSearchBar', !props.showSearchBar)
    emit('search')
  }

  /** 刷新事件处理 */
  const refresh = () => {
    isManualRefresh.value = true
    emit('refresh')
  }

  /**
   * 表格大小变化处理
   * @param command 表格大小枚举值
   */
  const handleTableSizeChange = (command: TableSizeEnum) => {
    useTableStore().setTableSize(command)
  }

  /** 是否手动点击刷新 */
  const isManualRefresh = ref(false)

  const isFullScreen = ref(false)
  let target: HTMLElement | null = null
  let originalOverflow = ''
  let originalZIndex = ''

  function exitFullScreen() {
    if (!target) return
    target.classList.remove('el-full-screen')
    target.style.zIndex = originalZIndex
    document.body.style.overflow = originalOverflow
    target = null
    isFullScreen.value = false
    tableStore.setIsFullScreen(false)
    emit('fullscreen', false)
  }

  function toggleFullScreen() {
    if (target) return exitFullScreen()
    target = toolbar.value?.closest<HTMLElement>(`.${props.fullClass}`) ?? null
    if (!target) return
    originalOverflow = document.body.style.overflow
    originalZIndex = target.style.zIndex
    document.body.style.overflow = 'hidden'
    target.style.zIndex = String(nextZIndex())
    target.classList.add('el-full-screen')
    isFullScreen.value = true
    tableStore.setIsFullScreen(true)
    emit('fullscreen', true)
  }

  /**
   * ESC键退出全屏的事件处理器
   * 需要保存引用以便在组件卸载时正确移除监听器
   */
  const handleEscapeKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && isFullScreen.value) {
      toggleFullScreen()
    }
  }

  /** 组件挂载时注册全局事件监听器 */
  onMounted(() => {
    document.addEventListener('keydown', handleEscapeKey)
  })

  onDeactivated(exitFullScreen)
  onBeforeUnmount(() => {
    document.removeEventListener('keydown', handleEscapeKey)
    exitFullScreen()
  })
</script>

<style scoped>
  @reference '@styles/core/tailwind.css';

  .art-table-header,
  .table-actions,
  .table-tools {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }

  .art-table-header {
    justify-content: space-between;
    min-height: 36px;
  }

  .table-extra {
    flex: 0 0 100%;
    min-width: 0;
  }

  .table-actions {
    min-width: 0;
  }

  .table-actions:empty {
    display: none;
  }

  .table-actions :deep(.el-button + .el-button) {
    margin-left: 0;
  }

  .table-tools {
    flex-shrink: 0;
    gap: 10px;
    margin-right: 10px;
    margin-left: auto;
  }

  .button {
    @apply size-8 flex items-center justify-center cursor-pointer rounded-md bg-g-300/55 dark:bg-g-300/40 text-g-700 hover:bg-g-300;
  }

  .button:disabled {
    cursor: wait;
  }

  .button:focus-visible {
    outline: 2px solid var(--el-color-primary);
    outline-offset: 2px;
  }

  @media (width <= 640px) {
    .table-tools {
      max-width: 100%;
      margin-right: 0;
    }
  }
</style>
