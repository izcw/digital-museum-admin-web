<template>
  <section class="library-shell" :aria-label="uiText('知识库管理')">
    <div class="library-body">
      <nav ref="categoryNav" class="library-categories" :aria-label="uiText('主题分类')">
        <button
          type="button"
          :aria-current="visibleCategory === null ? 'true' : undefined"
          @click="changeCategory(null)"
        >
          <ElIcon><Grid /></ElIcon><span>{{ allCategoriesLabel }}</span
          ><span class="count">{{ rows.length }}</span>
        </button>
        <KnowledgeCategoryList
          v-slot="{ category: parent }"
          level="topic"
          :items="categories"
          :counts="categoryCounts"
          :active="visibleSubcategory ? null : visibleCategory"
          :groups="groupedThemes"
          :expanded="expandedTheme"
          @select="changeCategory"
          @toggle="expandedTheme = expandedTheme === $event ? null : $event"
          @reorder="saveOrder('knowledgeCategoryOrder', $event)"
        >
          <KnowledgeCategoryList
            class="subcategory-list"
            :level="submenus[parent].level"
            :items="submenus[parent].items"
            :counts="submenus[parent].counts"
            :active="visibleCategory === parent ? visibleSubcategory : null"
            @select="changeCategory(parent, $event)"
            @reorder="saveOrder(submenus[parent].order, $event)"
          />
        </KnowledgeCategoryList>
        <button
          v-if="categoryCounts.has('')"
          type="button"
          :aria-current="visibleCategory === '' ? 'true' : undefined"
          @click="changeCategory('')"
        >
          <ElIcon><FolderOpened /></ElIcon><span>{{ uiText('未分组') }}</span
          ><span class="count">{{ categoryCounts.get('') }}</span>
        </button>
        <button type="button" class="add-directory" @click="openCategoryDialog">
          <ElIcon><FolderAdd /></ElIcon><span>{{ uiText('新建目录') }}</span>
        </button>
      </nav>
      <main v-if="activeBase" class="library-detail">
        <header class="library-header">
          <h1 class="library-breadcrumb">
            <button type="button" :aria-label="uiText('返回知识库')" @click="resetFilters">{{
              uiText('知识库')
            }}</button>
            <ElIcon><ArrowRight /></ElIcon>
            <button type="button" @click="changeCategory(parentOf(activeBase))">{{
              parentOf(activeBase) || uiText('未分组')
            }}</button>
            <template v-if="visibleSubcategory">
              <ElIcon><ArrowRight /></ElIcon>
              <button type="button" @click="changeCategory(visibleCategory, visibleSubcategory)">{{
                visibleSubcategory
              }}</button>
            </template>
            <ElIcon><ArrowRight /></ElIcon>
            <span>{{ activeBase.name }}</span>
          </h1>
          <ElButton text :icon="EditPen" @click="emit('edit', activeBase)">{{
            uiText('编辑知识库')
          }}</ElButton>
        </header>
        <nav class="catalog-tabs" :aria-label="uiText('知识库内容')">
          <button
            v-for="item in tabs"
            :key="item.key"
            type="button"
            :aria-pressed="tab === item.key"
            @click="tab = item.key"
            >{{ item.label }}</button
          >
        </nav>
        <slot v-if="tab === 'files'" />
        <KnowledgeFaqView
          v-else
          :key="activeBase.id"
          :base="activeBase"
          :mode="tab"
          @preview="(file) => emit('preview', file)"
          @import="emit('importFaq')"
        />
      </main>
      <main v-else class="library-catalog">
        <header class="catalog-header">
          <h1 class="library-breadcrumb">
            <button type="button" :aria-label="uiText('返回知识库')" @click="resetFilters">{{
              uiText('知识库')
            }}</button>
            <ElIcon aria-hidden="true"><ArrowRight /></ElIcon>
            <template v-if="selectedSubcategory">
              <button type="button" @click="changeCategory(category)">{{
                uiText(category ?? '')
              }}</button>
              <ElIcon aria-hidden="true"><ArrowRight /></ElIcon>
            </template>
            <span aria-current="page">{{
              selectedSubcategory ||
              (category === null ? allCategoriesLabel : category || uiText('未分组'))
            }}</span>
          </h1>
          <ElInput
            class="library-search"
            v-model="keyword"
            clearable
            :aria-label="uiText('搜索知识库')"
            :placeholder="uiText('搜索知识库、分类、年代、说明或文件标签')"
            :prefix-icon="Search"
            @keydown.esc="keyword = ''"
          />
        </header>
        <div class="catalog-toolbar">
          <p class="catalog-count" aria-live="polite">
            {{ uiText('共') }} <strong>{{ filteredRows.length }}</strong> {{ uiText('个知识库')
            }}<span class="count-dot">·</span>{{ matchingFiles.length }} {{ uiText('个')
            }}{{ keyword.trim() || fileType !== 'all' ? uiText('匹配') : '' }}{{ uiText('文件')
            }}<span class="count-dot">·</span>{{ uiText('{0} 个待解析', pendingCount) }}
          </p>
          <div class="catalog-tools">
            <ElSelect v-model="status" :aria-label="uiText('筛选知识库状态')" class="status-select">
              <ElOption :label="uiText('全部状态')" value="all" /><ElOption
                :label="uiText('已启用')"
                value="enabled"
              /><ElOption :label="uiText('已停用')" value="disabled" />
            </ElSelect>
            <ElSelect v-model="fileType" :aria-label="uiText('筛选文件类型')" class="type-select">
              <ElOption :label="uiText('全部类型')" value="all" />
              <ElOption
                v-for="type in fileTypes"
                :key="type.value"
                :label="uiText(type.label)"
                :value="type.value"
              />
            </ElSelect>
            <VectorStatusFilter v-model="vectorFilter" show-changed />
            <div class="view-switch" role="group" :aria-label="uiText('视图')">
              <button
                type="button"
                :title="uiText('卡片视图')"
                :aria-label="uiText('卡片视图')"
                :aria-pressed="view === 'grid'"
                @click="view = 'grid'"
                ><ElIcon><Grid /></ElIcon
              ></button>
              <button
                type="button"
                :title="uiText('列表视图')"
                :aria-label="uiText('列表视图')"
                :aria-pressed="view === 'list'"
                @click="view = 'list'"
                ><ElIcon><List /></ElIcon
              ></button>
            </div>
            <ContentIndexProgress kind="knowledge" />
            <ElButton :loading="vectorBusy" @click="vectorize">{{ uiText('一键向量') }}</ElButton>
            <ElButton :icon="Plus" type="primary" @click="createInCategory">{{
              uiText('新建知识库')
            }}</ElButton>
            <ElDropdown v-if="isLibraryRoute" trigger="click" placement="bottom-end">
              <ElButton :icon="MoreFilled">{{ uiText('更多') }}</ElButton>
              <template #dropdown>
                <ElDropdownMenu>
                  <ElDropdownItem :icon="CollectionTag" @click="setTagPanel(true)">{{
                    uiText('管理标签')
                  }}</ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>
          </div>
        </div>
        <div
          v-if="filteredRows.length"
          class="library-items"
          :class="{ 'list-view': view === 'list' }"
        >
          <article
            v-for="row in filteredRows"
            :key="row.id"
            class="library-card"
            :class="{ dormant: row.status !== 'enabled' }"
          >
            <button type="button" class="card-open" @click="emit('open', row)">
              <span class="card-symbol"
                ><ElIcon><FolderOpened /></ElIcon
              ></span>
              <strong class="card-title">{{ row.name }}</strong>
              <span class="card-description">{{
                (row.description ?? row.remark) || uiText('暂无说明')
              }}</span>
              <span class="card-meta">
                <span :title="categoryPath(row, true)"
                  ><ElIcon><CollectionTag /></ElIcon>{{ categoryPath(row, true) }}</span
                >
                <span v-if="themeOf(row) === artifactTheme && row.artifactEra"
                  ><ElIcon><Clock /></ElIcon>{{ uiText(row.artifactEra) }}</span
                >
              </span>
              <span class="card-summary">
                <span class="file-count"
                  ><ElIcon><Document /></ElIcon>{{ uiText('{0} 个文件', fileCount(row)) }}</span
                >
                <VectorStateBadge :state="vectorState(row)" />
              </span>
            </button>
            <div class="card-actions">
              <ElDropdown trigger="click" @command="onCommand(row, $event)">
                <button type="button" class="more-button" :aria-label="row.name + uiText('的操作')"
                  ><ElIcon><MoreFilled /></ElIcon
                ></button>
                <template #dropdown
                  ><ElDropdownMenu>
                    <ElDropdownItem command="open">{{ uiText('查看资源') }}</ElDropdownItem>
                    <ElDropdownItem command="edit">{{ uiText('编辑知识库') }}</ElDropdownItem>
                    <ElDropdownItem command="references">{{ uiText('查看引用') }}</ElDropdownItem>
                    <ElDropdownItem command="verify">{{ uiText('验证问答来源') }}</ElDropdownItem>
                    <ElDropdownItem divided command="remove">{{
                      uiText('删除知识库')
                    }}</ElDropdownItem>
                  </ElDropdownMenu></template
                >
              </ElDropdown>
            </div>
          </article>
        </div>
        <ElEmpty
          v-else
          :image-size="88"
          :description="hasFilters ? uiText('没有匹配的知识库') : uiText('暂无知识库')"
        >
          <ElButton v-if="hasFilters" @click="clearFilters">{{ uiText('清除筛选') }}</ElButton>
          <ElButton v-else @click="createInCategory">{{ uiText('新建知识库') }}</ElButton>
        </ElEmpty>
      </main>
    </div>
    <ElDialog
      v-if="isLibraryRoute && !activeBase"
      :model-value="tagPanelRequested"
      :title="uiText('管理标签')"
      width="min(760px, 94vw)"
      align-center
      destroy-on-close
      @update:model-value="setTagPanel"
    >
      <KnowledgeTagManager embedded />
    </ElDialog>
    <ElDialog
      v-model="categoryDialogOpen"
      :title="uiText('新建目录')"
      width="min(420px, 90vw)"
      @opened="categoryInput?.focus()"
    >
      <ElForm label-position="top" @submit.prevent="saveCategory">
        <ElFormItem :label="uiText('目录名称')" :error="categoryError">
          <ElInput
            ref="categoryInput"
            v-model="categoryDraft"
            :placeholder="uiText('输入目录名称')"
            @input="categoryError = ''"
          />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="categoryDialogOpen = false">{{ uiText('取消') }}</ElButton>
        <ElButton type="primary" @click="saveCategory">{{ uiText('新建') }}</ElButton>
      </template>
    </ElDialog>
  </section>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { computed, ref, watch } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox, type InputInstance } from 'element-plus'
  import {
    ArrowRight,
    Clock,
    CollectionTag,
    Document,
    EditPen,
    FolderAdd,
    FolderOpened,
    Grid,
    List,
    MoreFilled,
    Plus,
    Search
  } from '@element-plus/icons-vue'
  import {
    aiState,
    artifactCategories,
    artifactTheme,
    createKnowledgeCategory,
    defaultKnowledgeCategories,
    historyEras,
    historyTheme,
    knowledgeSubjects,
    matchesHistoryEra,
    subjectTheme,
    knowledgeCategoryName as themeOf,
    persistAiState,
    references,
    type ConfigRow,
    type KnowledgeResource
  } from '../../shared/ai-store'
  import { useLibraryVectors } from '../useLibraryVectors'
  const { state: vectorState, busy: vectorBusy, vectorize } = useLibraryVectors()
  import VectorStateBadge from '../../shared/VectorStateBadge.vue'
  import VectorStatusFilter from '../../shared/VectorStatusFilter.vue'
  import ContentIndexProgress from '../../shared/ContentIndexProgress.vue'
  import KnowledgeFaqView from './KnowledgeFaqView.vue'
  import KnowledgeCategoryList from './KnowledgeCategoryList.vue'
  import KnowledgeTagManager from '../tag/index.vue'

  const props = defineProps<{
    rows: ConfigRow[]
    activeBase?: ConfigRow | null
    fileTypes: { label: string; value: string }[]
  }>()
  const emit = defineEmits<{
    open: [row: ConfigRow]
    back: []
    create: [theme?: string, subcategory?: string]
    edit: [row: ConfigRow]
    remove: [row: ConfigRow]
    preview: [resource: KnowledgeResource]
    importFaq: []
  }>()
  const route = useRoute()
  const router = useRouter()
  const isLibraryRoute = computed(() => route.name === 'AiKnowledgeBase')
  const tagPanelRequested = computed(() => isLibraryRoute.value && route.query.panel === 'tags')
  watch(
    tagPanelRequested,
    (open) => {
      // A link to tag management can reopen a cached library tab that was showing a folder.
      if (open && props.activeBase) emit('back')
    },
    { immediate: true }
  )
  function setTagPanel(open: boolean) {
    if (!isLibraryRoute.value || tagPanelRequested.value === open) return
    const query = { ...route.query }
    if (open) query.panel = 'tags'
    else delete query.panel
    const target = { path: route.path, query, hash: route.hash }
    if (open) void router.push(target)
    else if (router.options.history.state.back === router.resolve(target).fullPath) router.back()
    else void router.replace(target)
  }
  const tabs = [
    { key: 'files', label: uiText('文件') },
    { key: 'faq', label: uiText('FAQ问答库') },
    { key: 'conflicts', label: uiText('知识矛盾') }
  ] as const
  type CatalogTab = (typeof tabs)[number]['key']
  const tab = ref<CatalogTab>('files')
  const allCategoriesLabel = uiText('全部分类')
  const fileCount = (row: ConfigRow) => aiState.resourcesByBase[row.id]?.length ?? 0
  const category = ref<string | null>(null)
  const selectedSubcategory = ref<string | null>(null)
  const groups = {
    [subjectTheme]: { level: 'subject', names: knowledgeSubjects, order: 'subjectCategoryOrder' },
    [artifactTheme]: {
      level: 'material',
      names: artifactCategories,
      order: 'artifactCategoryOrder'
    },
    [historyTheme]: { level: 'era', names: historyEras, order: null }
  } as const
  const groupedThemes = Object.keys(groups)
  const expandedTheme = ref<string | null>(null)
  const categoryNav = ref<HTMLElement>()
  watch(
    expandedTheme,
    (theme) => {
      const nav = categoryNav.value
      if (!theme || !nav) return
      const header = nav.querySelector('[aria-expanded="true"]')?.closest('.category-row')
      if (!header) return
      const row = header.getBoundingClientRect()
      const bounds = nav.getBoundingClientRect()
      // Keep the heading and the first few child categories visible after opening a long directory.
      if (row.bottom + row.height * 3 > bounds.bottom) nav.scrollTop += row.top - bounds.top
    },
    { flush: 'post' }
  )
  function parentOf(row: ConfigRow) {
    const theme = themeOf(row)
    return knowledgeSubjects.includes(theme) ? subjectTheme : theme
  }
  function subcategoryOf(row: ConfigRow): string | null {
    const theme = themeOf(row)
    if (knowledgeSubjects.includes(theme)) return theme
    if (theme === subjectTheme) return '综合'
    if (theme === historyTheme) return row.historyEra || null
    if (theme === artifactTheme) {
      return artifactCategories.includes(row.artifactCategory) ? row.artifactCategory : '其他类'
    }
    return null
  }
  function categoryPath(row: ConfigRow, localized = false) {
    return (
      [parentOf(row), subcategoryOf(row)]
        .filter(Boolean)
        .map((v) => (localized && v ? uiText(v) : v))
        .join(' › ') || uiText('未分组')
    )
  }
  const categoryCounts = computed(() => {
    const counts = new Map<string, number>()
    for (const row of props.rows) {
      const theme = parentOf(row)
      counts.set(theme, (counts.get(theme) ?? 0) + 1)
    }
    return counts
  })
  function matchesSubcategory(row: ConfigRow, parent: string | null, name: string) {
    return parent === historyTheme
      ? matchesHistoryEra(row.historyEra, name)
      : subcategoryOf(row) === name
  }
  function inSavedOrder(names: readonly string[], order: string[]) {
    const available = new Set(names.filter(Boolean))
    return [...new Set([...order.filter((name) => available.has(name)), ...available])]
  }
  const categories = computed(() =>
    inSavedOrder(
      [
        ...defaultKnowledgeCategories,
        ...aiState.knowledgeCategories.filter((name) => !knowledgeSubjects.includes(name)),
        ...categoryCounts.value.keys()
      ],
      aiState.knowledgeCategoryOrder
    )
  )
  const submenus = computed(() =>
    Object.fromEntries(
      Object.entries(groups).map(([parent, group]) => {
        const rows = props.rows.filter((row) => parentOf(row) === parent)
        const items = group.order
          ? inSavedOrder(group.names, aiState[group.order])
          : [...group.names]
        const counts = new Map(
          items.map((name) => [
            name,
            rows.filter((row) => matchesSubcategory(row, parent, name)).length
          ])
        )
        return [parent, { ...group, items, counts }] as const
      })
    )
  )
  type GroupOrder = (typeof groups)[keyof typeof groups]['order']
  async function saveOrder(key: 'knowledgeCategoryOrder' | GroupOrder, names: string[]) {
    if (!key) return
    const previous = aiState[key]
    aiState[key] = names
    try {
      await persistAiState()
    } catch {
      aiState[key] = previous
      ElMessage.error(uiText('排序保存失败，请重试'))
    }
  }
  const visibleCategory = computed(() =>
    props.activeBase ? parentOf(props.activeBase) : category.value
  )
  const visibleSubcategory = computed(() =>
    props.activeBase ? subcategoryOf(props.activeBase) : selectedSubcategory.value
  )
  watch(
    () => props.activeBase,
    () => {
      tab.value = 'files'
      if (props.activeBase && groupedThemes.includes(parentOf(props.activeBase))) {
        expandedTheme.value = parentOf(props.activeBase)
      }
    },
    { flush: 'sync', immediate: true }
  )
  const view = ref<'grid' | 'list'>('grid')
  const fileType = ref('all')
  const vectorFilter = ref('all')
  const status = ref<'all' | ConfigRow['status']>('all')
  const keyword = ref('')
  const categoryDialogOpen = ref(false)
  const categoryDraft = ref('')
  const categoryError = ref('')
  const categoryInput = ref<InputInstance>()
  const hasFilters = computed(
    () =>
      Boolean(keyword.value.trim()) ||
      fileType.value !== 'all' ||
      status.value !== 'all' ||
      vectorFilter.value !== 'all'
  )
  const catalogMatches = computed(() => {
    const term = keyword.value.trim().toLocaleLowerCase()
    return props.rows.flatMap((row) => {
      if (
        (category.value !== null && parentOf(row) !== category.value) ||
        (selectedSubcategory.value &&
          !matchesSubcategory(row, category.value, selectedSubcategory.value)) ||
        (status.value !== 'all' && row.status !== status.value) ||
        (vectorFilter.value !== 'all' && vectorState(row).status !== vectorFilter.value)
      )
        return []
      const matchesLibrary =
        !term ||
        [row.name, categoryPath(row), row.artifactEra, row.description ?? row.remark].some(
          (field) =>
            String(field ?? '')
              .toLocaleLowerCase()
              .includes(term)
        )
      const files = (aiState.resourcesByBase[row.id] || []).filter(
        (file) =>
          (fileType.value === 'all' || file.type === fileType.value) &&
          (matchesLibrary || file.tags?.toLocaleLowerCase().includes(term))
      )
      return files.length || (matchesLibrary && fileType.value === 'all') ? [{ row, files }] : []
    })
  })
  const filteredRows = computed(() => catalogMatches.value.map(({ row }) => row))
  const matchingFiles = computed(() => catalogMatches.value.flatMap(({ files }) => files))
  const pendingCount = computed(
    () => matchingFiles.value.filter((file) => file.parseStatus === '等待解析').length
  )

  watch([categories, categoryCounts], ([items, counts]) => {
    const current = category.value
    if (current !== null && !items.includes(current) && !counts.has(current)) changeCategory(null)
  })
  function changeCategory(value: string | null, subcategory: string | null = null) {
    category.value = value
    selectedSubcategory.value = subcategory
    if (value && groupedThemes.includes(value)) expandedTheme.value = value
    if (props.activeBase) emit('back')
  }
  function createInCategory() {
    if (category.value === subjectTheme) {
      emit('create', selectedSubcategory.value || '综合')
      return
    }
    emit('create', category.value || undefined, selectedSubcategory.value || undefined)
  }
  function resetFilters() {
    changeCategory(null)
    clearFilters()
  }
  function clearFilters() {
    vectorFilter.value = 'all'
    keyword.value = ''
    status.value = 'all'
    fileType.value = 'all'
  }
  function openCategoryDialog() {
    categoryDraft.value = ''
    categoryError.value = ''
    categoryDialogOpen.value = true
  }
  async function saveCategory() {
    try {
      const name = await createKnowledgeCategory(categoryDraft.value)
      changeCategory(name)
      clearFilters()
      categoryDialogOpen.value = false
      ElMessage.success(uiText('目录已创建'))
    } catch (error) {
      categoryError.value = error instanceof Error ? error.message : uiText('目录创建失败')
    }
  }
  async function onCommand(row: ConfigRow, command: string) {
    if (command === 'verify') {
      try {
        const { apiServerRequest } = await import('@/api/auth')
        const { data } = await apiServerRequest.get(
          `/content-vectors/libraries/${row.id}/answer-source/current`
        )
        void ElMessageBox.alert(
          data.revision
            ? uiText('当前可检索 · 版本 {0}\n《{1}》\n{2}', data.revision, data.title, data.excerpt)
            : uiText('服务端当前没有可供问答检索的片段。'),
          uiText('验证问答来源')
        ).catch(() => {})
      } catch {
        ElMessage.error(uiText('读取服务端索引失败，请重试。'))
      }
      return
    }
    if (command === 'references') {
      void ElMessageBox.alert(
        references('knowledge', row.id).join('、') || uiText('暂无引用'),
        uiText('引用对象')
      ).catch(() => {})
    } else if (command === 'edit') emit('edit', row)
    else if (command === 'remove') emit('remove', row)
    else emit('open', row)
  }
</script>

<style scoped lang="scss">
  .library-shell {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    overflow: hidden;
    color: var(--el-text-color-primary);
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 12px;
  }

  button:where(:not(.el-button)) {
    font: inherit;
    color: inherit;
    cursor: pointer;
  }

  button:focus-visible {
    outline: 2px solid var(--el-color-primary);
    outline-offset: -2px;
  }

  .library-header,
  .library-breadcrumb,
  .catalog-toolbar,
  .catalog-tools,
  .view-switch,
  .library-categories > button,
  .card-actions,
  .card-meta,
  .card-meta > span,
  .more-button,
  .card-status {
    display: flex;
    align-items: center;
  }

  .library-header {
    flex: none;
    flex-wrap: wrap;
    gap: 12px;
    justify-content: space-between;
    padding: 20px 0;
    margin: 0 clamp(16px, 2vw, 30px);
    border-bottom: 1px solid var(--el-border-color-light);
  }

  .catalog-header {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 14px;
    margin-bottom: 16px;
    border-bottom: 1px solid var(--el-border-color-light);
  }

  .library-breadcrumb {
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
    margin: 0;
    font-size: 20px;
    font-weight: 650;

    span {
      overflow-wrap: anywhere;
    }

    .el-icon {
      flex-shrink: 0;
      font-size: 13px;
      color: var(--el-text-color-secondary);
    }

    button {
      flex-shrink: 0;
      padding: 0;
      color: var(--el-text-color-secondary);
      background: none;
      border: 0;
    }
  }

  .library-body {
    display: flex;
    flex: 1;
    min-height: 0;
  }

  .catalog-tabs {
    display: flex;
    flex: none;
    gap: 10px;
    padding: 12px clamp(16px, 2vw, 30px);
    border-bottom: 1px solid var(--el-border-color-lighter);

    button {
      padding: 7px 13px;
      font-size: 14px;
      color: var(--el-text-color-regular);
      background: transparent;
      border: 0;
      border-radius: 6px;

      &:hover,
      &[aria-pressed='true'] {
        color: var(--el-text-color-primary);
        background: var(--el-fill-color);
      }

      &[aria-pressed='true'] {
        font-weight: 600;
      }
    }
  }

  .library-categories {
    display: flex;
    flex: 0 0 clamp(200px, 17%, 255px);
    flex-direction: column;
    gap: 4px;
    min-height: 0;
    padding: 18px 12px;
    overflow: hidden auto;
    border-inline-end: 1px solid var(--el-border-color-lighter);

    > button {
      gap: 9px;
      width: 100%;
      padding: 10px 12px;
      font-size: 14px;
      line-height: 1.4;
      color: var(--el-text-color-regular);
      text-align: start;
      background: none;
      border: 0;
      border-radius: 7px;

      .el-icon {
        flex: none;
      }

      span:not(.count) {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      &:hover {
        background: var(--el-fill-color-light);
      }

      &[aria-current='true'] {
        color: var(--el-color-primary);
        background: var(--el-color-primary-light-9);
      }
    }

    .add-directory {
      margin-top: 6px;
      color: var(--el-color-primary);
      border: 1px dashed var(--el-border-color);
    }

    .count {
      margin-inline-start: auto;
      font-size: 12px;
      font-variant-numeric: tabular-nums;
    }
  }

  .subcategory-list {
    padding-inline-start: 6px;
    margin: 3px 0 5px 16px;
    border-inline-start: 1px solid var(--el-border-color-lighter);
  }

  .library-catalog,
  .library-detail {
    flex: 1;
    min-width: 0;
    min-height: 0;
  }

  .library-detail {
    display: flex;
    flex-direction: column;
    overflow: auto;
  }

  .library-catalog {
    padding: 18px clamp(16px, 1.5vw, 26px) 28px;
    overflow: auto;
  }

  .library-search {
    width: min(100%, 300px);
  }

  .catalog-toolbar {
    flex-wrap: wrap;
    gap: 10px;
    justify-content: space-between;
    margin-bottom: 18px;
  }

  .catalog-count {
    margin: 0;
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  .catalog-count strong {
    font-weight: 600;
    color: var(--el-text-color-regular);
  }

  .count-dot {
    margin: 0 7px;
  }

  .catalog-tools {
    flex-wrap: wrap;
    gap: 10px;
  }

  .status-select,
  .type-select {
    width: 106px;
  }

  .status-select :deep(.el-select__wrapper),
  .type-select :deep(.el-select__wrapper) {
    background: transparent;
    box-shadow: none;
  }

  .view-switch {
    gap: 3px;
    padding: 3px;
    background: var(--el-fill-color-light);
    border-radius: 7px;

    button {
      display: grid;
      place-items: center;
      width: 28px;
      height: 26px;
      padding: 0;
      color: var(--el-text-color-secondary);
      background: none;
      border: 1px solid transparent;
      border-radius: 5px;

      &[aria-pressed='true'] {
        color: var(--el-text-color-primary);
        background: var(--el-bg-color);
        border-color: var(--el-border-color-lighter);
        box-shadow: var(--el-box-shadow-lighter);
      }
    }
  }

  .library-items {
    display: grid;
    grid-template-columns: repeat(
      auto-fill,
      minmax(min(100%, max(246px, calc((100% - 42px) / 4))), 1fr)
    );
    gap: 14px;
  }

  .library-card {
    position: relative;
    min-width: 0;
    overflow: hidden;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-light);
    border-radius: 10px;
    transition:
      border-color 0.16s,
      background-color 0.16s;

    &:hover,
    &:focus-within {
      border-color: var(--el-color-primary-light-5);
    }
  }

  .card-open {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    width: 100%;
    height: 100%;
    padding: 16px 18px;
    text-align: start;
    background: transparent;
    border: none;
    border-radius: inherit;
  }

  .card-symbol {
    display: inline-grid;
    place-items: center;
    width: 30px;
    height: 30px;
    font-size: 20px;
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border-radius: 7px;
  }

  .card-title,
  .card-description {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .card-title {
    font-size: 15px;
    font-weight: 600;
    line-height: 1.5;
  }

  .card-description,
  .card-meta {
    font-size: 13px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
  }

  .card-meta {
    flex-wrap: wrap;
    gap: 4px 12px;
    min-width: 0;
    padding-top: 3px;
    font-size: 12px;

    > span {
      gap: 5px;
      min-width: 0;
      overflow: hidden;
      white-space: nowrap;
    }

    > span:last-child {
      flex: none;
    }

    .el-icon {
      flex: none;
    }
  }

  .card-actions {
    position: absolute;
    top: 16px;
    right: 14px;
    gap: 7px;
    height: 28px;
    pointer-events: none;

    .el-tag {
      pointer-events: auto;
    }
  }

  .more-button {
    justify-content: center;
    width: 26px;
    height: 26px;
    padding: 0;
    color: var(--el-text-color-secondary);
    pointer-events: auto;
    background: transparent;
    border: none;
    border-radius: 5px;

    &:hover {
      color: var(--el-text-color-primary);
      background: var(--el-fill-color);
    }
  }

  .card-summary,
  .file-count {
    display: flex;
    gap: 6px;
    align-items: center;
  }

  .card-summary {
    justify-content: space-between;
    padding-top: 10px;
    font-size: 12px;
    color: var(--el-text-color-regular);
    border-top: 1px solid var(--el-border-color-lighter);
  }

  .dormant {
    background: var(--el-fill-color-lighter);
  }

  .dormant .card-symbol {
    color: var(--el-text-color-secondary);
    background: var(--el-fill-color);
  }

  .library-items:not(.list-view) {
    .card-open {
      grid-template-columns: 32px minmax(0, 1fr);
      gap: 9px;
      align-content: start;
      align-items: center;
    }

    .card-title {
      padding-right: 24px;
      overflow-wrap: anywhere;
      white-space: normal;
    }

    .card-description,
    .card-meta,
    .card-summary {
      grid-column: 1 / -1;
    }

    .card-description {
      display: -webkit-box;
      min-height: 3em;
      color: var(--el-text-color-regular);
      white-space: normal;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
    }
  }

  .list-view {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;

    .card-open {
      grid-template-columns: 30px minmax(90px, 1fr) minmax(90px, 1fr) minmax(125px, 0.7fr) minmax(
          145px,
          auto
        );
      gap: 12px;
      align-items: center;
      padding: 11px 52px 11px 14px;
    }

    .card-summary {
      padding: 0;
      border: 0;
    }

    .card-meta {
      padding: 0;
    }

    .card-actions {
      top: 50%;
      transform: translateY(-50%);
    }
  }

  @media (width <= 1050px) {
    .list-view .card-open {
      grid-template-columns: 30px minmax(0, 1fr) minmax(120px, 0.7fr) minmax(145px, auto);
    }

    .list-view .card-description {
      display: none;
    }
  }

  @media (width <= 760px) {
    .library-header {
      padding: 14px 0;
    }

    .library-body {
      flex-direction: column;
    }

    .library-categories {
      flex: none;
      max-width: 100%;
      max-height: min(32vh, 210px);
      padding: 8px 12px;
      border-inline-end: 0;
      border-bottom: 1px solid var(--el-border-color-lighter);
    }

    .library-catalog {
      padding: 12px;
    }
  }

  @media (width <= 540px) {
    .catalog-toolbar {
      align-items: start;
    }

    .catalog-tools {
      gap: 6px;
    }

    .list-view .card-open {
      grid-template-columns: 30px minmax(0, 1fr);
    }

    .list-view .card-meta,
    .list-view .card-summary {
      grid-column: 2;
    }
  }
</style>
