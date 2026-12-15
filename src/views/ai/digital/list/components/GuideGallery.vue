<template>
  <section class="guide-gallery" :aria-label="uiText('数字人列表')">
    <ElCard class="gallery-toolbar" shadow="never">
      <div class="toolbar">
        <ElTabs v-model="status" class="status-tabs" :aria-label="uiText('按发布状态筛选')">
          <ElTabPane v-for="(label, key) in filters" :key="key" :name="key">
            <template #label
              >{{ label
              }}<span v-if="key === 'all'" class="tab-count">{{ rows.length }}</span></template
            >
          </ElTabPane>
        </ElTabs>
        <div class="search-tools">
          <ElSelect v-model="gender" :aria-label="uiText('筛选性别')">
            <ElOption :label="uiText('全部性别')" value="all" />
            <ElOption
              v-for="option in guideGenderOptions"
              :key="option"
              :label="option"
              :value="option"
            />
          </ElSelect>
          <ElSelect v-model="scope" :aria-label="uiText('筛选使用范围')">
            <ElOption :label="uiText('全部使用范围')" value="all" />
            <ElOption :label="uiText('公共可选')" value="public" />
            <ElOption :label="uiText('指定机器')" value="device" />
            <ElOption :label="uiText('指定学校')" value="school" />
          </ElSelect>
          <ElInput
            v-model="keyword"
            :prefix-icon="Search"
            clearable
            :aria-label="uiText('搜索数字人')"
            :placeholder="uiText('搜索名称、音色、机器或学校')"
          />
          <ElButton type="primary" :icon="Plus" @click="emit('add')">{{
            uiText('新增数字人')
          }}</ElButton>
        </div>
      </div>
    </ElCard>

    <VueDraggable
      v-if="filtered.length"
      class="gallery-grid"
      :model-value="pagedRows"
      :disabled="pagedRows.length < 2"
      draggable=".guide-card"
      handle=".guide-drag-handle"
      filter=".card-menu"
      :prevent-on-filter="false"
      :force-fallback="true"
      :fallback-on-body="true"
      :fallback-tolerance="6"
      :delay-on-touch-only="true"
      :delay="180"
      :animation="reduceMotion ? 0 : 200"
      easing="cubic-bezier(0.22, 1, 0.36, 1)"
      ghost-class="guide-placeholder"
      fallback-class="guide-drag-preview"
      @update:model-value="saveOrder"
      @start="suppressDropClick = true"
      @pointerdown.capture="suppressDropClick = false"
      @click.capture="guardDropClick"
    >
      <article v-for="row in pagedRows" :key="row.id" class="guide-card">
        <RouterLink
          class="card-link"
          draggable="false"
          :to="{ name: 'AiDigitalDetail', params: { id: row.id } }"
          :aria-label="
            uiText('查看') +
            row.name +
            (row.isDefault ? uiText('（默认数字人）') : '') +
            uiText('详情，音色：') +
            row.voice
          "
        >
          <div class="portrait">
            <ElImage :src="row.avatar" fit="contain" loading="lazy" alt="">
              <template #error
                ><ElIcon class="portrait-placeholder"><User /></ElIcon
              ></template>
            </ElImage>
          </div>
          <div class="details">
            <div class="guide-title">
              <h2 :title="row.name">{{ row.name }}</h2>
              <ElTag v-if="row.isDefault" size="small" effect="light">{{ uiText('默认') }}</ElTag>
            </div>
            <div class="metadata">
              <span class="status" :class="row.status">{{ filters[row.status] }}</span>
              <span class="scope" :title="row.scopeLabel">{{ row.scopeLabel }}</span>
            </div>
          </div>
        </RouterLink>
        <span
          v-if="pagedRows.length > 1"
          class="guide-drag-handle"
          role="img"
          :aria-label="uiText('拖拽排序：') + row.name"
          :title="uiText('按住拖拽排序')"
        ></span>
        <div class="card-menu">
          <ElDropdown
            trigger="click"
            placement="bottom-end"
            @command="handleAction($event, row.id)"
          >
            <button
              class="menu-trigger"
              type="button"
              :aria-label="row.name + uiText('的更多操作')"
            >
              <ElIcon><MoreFilled /></ElIcon>
            </button>
            <template #dropdown>
              <ElDropdownMenu>
                <ElDropdownItem command="appearance" :icon="EditPen">{{
                  uiText('修改')
                }}</ElDropdownItem>
                <ElDropdownItem command="publish" :icon="Promotion">{{
                  uiText('发布')
                }}</ElDropdownItem>
                <ElDropdownItem command="remove" :icon="Delete" divided>{{
                  uiText('删除')
                }}</ElDropdownItem>
              </ElDropdownMenu>
            </template>
          </ElDropdown>
        </div>
      </article>
    </VueDraggable>
    <ElCard v-else shadow="never">
      <ElEmpty
        :description="rows.length ? uiText('没有找到匹配的数字人') : uiText('尚未添加数字人')"
      >
        <ElButton v-if="rows.length" @click="clearFilters">{{ uiText('清除筛选') }}</ElButton>
        <ElButton v-else type="primary" @click="emit('add')">{{ uiText('新增数字人') }}</ElButton>
      </ElEmpty>
    </ElCard>
    <ElPagination
      v-if="filtered.length > pageSize"
      v-model:current-page="page"
      class="pages"
      :page-size="pageSize"
      :total="filtered.length"
      layout="prev, pager, next"
    />
  </section>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { computed, ref, watch } from 'vue'
  import { useRouter } from 'vue-router'
  import { VueDraggable } from 'vue-draggable-plus'
  import { useMediaQuery } from '@vueuse/core'
  import { guideGenderOptions, type GuideGender } from '../../../shared/scene-store'
  import {
    Delete,
    EditPen,
    MoreFilled,
    Plus,
    Promotion,
    User,
    Search
  } from '@element-plus/icons-vue'

  const router = useRouter()
  const filters = {
    all: uiText('全部形象'),
    draft: uiText('未发布'),
    published: uiText('已发布'),
    withdrawn: uiText('已撤回')
  } as const
  interface GuideCard {
    isDefault: boolean
    gender: GuideGender
    id: string
    name: string
    avatar: string
    role: string
    voice: string
    scope: 'public' | 'device' | 'school'
    scopeLabel: string
    status: Exclude<keyof typeof filters, 'all'>
  }
  const props = defineProps<{ rows: GuideCard[] }>()
  const emit = defineEmits<{
    add: []
    publish: [id: string]
    remove: [id: string]
    reorder: [ids: string[]]
  }>()
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  let suppressDropClick = false
  const status = ref<keyof typeof filters>('all')
  const scope = ref<'all' | GuideCard['scope']>('all')
  const keyword = ref('')
  const gender = ref<'all' | GuideGender>('all')
  const pageSize = 20
  const page = ref(1)
  const filtered = computed(() => {
    const query = keyword.value.trim().toLowerCase()
    return props.rows.filter(
      (row) =>
        (status.value === 'all' || status.value === row.status) &&
        (gender.value === 'all' || gender.value === row.gender) &&
        (scope.value === 'all' || scope.value === row.scope) &&
        [row.name, row.role, row.voice, row.scopeLabel].some((value) =>
          value.toLowerCase().includes(query)
        )
    )
  })
  const pagedRows = computed(() =>
    filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize)
  )
  function saveOrder(rows: GuideCard[]) {
    emit(
      'reorder',
      rows.map((row) => row.id)
    )
  }
  function guardDropClick(event: MouseEvent) {
    if (suppressDropClick && event.detail > 0) {
      event.preventDefault()
      event.stopPropagation()
      suppressDropClick = false
    }
  }
  watch([keyword, status, scope, gender], () => {
    page.value = 1
  })
  watch(
    () => filtered.value.length,
    (count) => {
      page.value = Math.min(page.value, Math.max(1, Math.ceil(count / pageSize)))
    }
  )
  function handleAction(command: string, id: string) {
    if (command === 'remove') {
      emit('remove', id)
    } else if (command === 'publish') {
      emit('publish', id)
    } else if (command === 'appearance') {
      void router.push({ name: 'AiDigitalDetail', params: { id }, query: { section: command } })
    }
  }
  function clearFilters() {
    keyword.value = ''
    gender.value = 'all'
    status.value = 'all'
    scope.value = 'all'
  }
</script>

<style scoped lang="scss">
  .guide-gallery {
    container-type: inline-size;
    padding-bottom: 24px;
    color: var(--el-text-color-primary);
  }

  .gallery-toolbar {
    margin-bottom: 16px;

    :deep(.el-card__body) {
      padding: 0 20px;
    }
  }

  .toolbar {
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
  }

  .status-tabs {
    min-width: 0;

    :deep(.el-tabs__header) {
      margin: 0;
    }

    :deep(.el-tabs__nav-wrap::after) {
      display: none;
    }

    :deep(.el-tabs__item) {
      height: 54px;
    }
  }

  .tab-count {
    padding: 1px 7px;
    margin-left: 6px;
    font-size: 12px;
    line-height: 18px;
    background: var(--el-fill-color-light);
    border-radius: 5px;
  }

  :deep(.is-active) .tab-count {
    background: var(--el-color-primary-light-9);
  }

  .search-tools {
    display: grid;
    grid-template-columns: 110px 134px minmax(160px, 248px) auto;
    gap: 8px;
  }

  .gallery-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 360px), 1fr));
    gap: 16px;
  }

  .guide-card {
    position: relative;
    min-width: 0;
    padding: 9px;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-light);
    border-radius: 22px;
    box-shadow: 0 2px 5px rgb(26 38 56 / 5%);
    transition:
      border-color 0.18s,
      box-shadow 0.18s;

    &:hover,
    &:focus-within {
      border-color: var(--el-border-color-darker);
      box-shadow: 0 5px 16px rgb(26 38 56 / 9%);
    }
  }

  .card-link {
    display: block;
    color: inherit;
    text-decoration: none;
    cursor: pointer;
    user-select: none;
    border-radius: 14px;
  }

  .guide-placeholder {
    border-color: var(--el-color-primary);
    opacity: 0.35;
  }

  .guide-drag-preview {
    cursor: grabbing;
    box-shadow: 0 12px 32px rgb(26 38 56 / 18%);
    opacity: 0.96 !important;
  }

  .portrait {
    position: relative;
    aspect-ratio: 2 / 3;
    overflow: hidden;
    background: #f0f2f5;
    border-radius: 14px;

    .el-image {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }

    :deep(.el-image__inner) {
      display: block;
      width: 100%;
      height: 100%;
      object-position: center;
    }
  }

  .portrait-placeholder {
    position: absolute;
    inset: 0;
    margin: auto;
    font-size: 32px;
    color: var(--el-text-color-placeholder);
  }

  .details {
    padding: 18px 48px 8px 6px;
  }

  .guide-title {
    display: flex;
    gap: 8px;
    align-items: center;

    .el-tag {
      flex: none;
    }
  }

  .guide-drag-handle {
    position: absolute;
    right: 12px;
    bottom: 12px;
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    color: var(--el-text-color-secondary);
    touch-action: none;
    cursor: grab;
    border-radius: 10px;

    &::before {
      width: 12px;
      height: 18px;
      content: '';
      background: radial-gradient(circle, currentcolor 1.6px, transparent 1.9px) 0 0 / 6px 6px;
    }

    &:hover,
    &:active {
      color: var(--el-text-color-primary);
      background: var(--el-fill-color-light);
    }

    &:active {
      cursor: grabbing;
    }
  }

  .details h2,
  .scope {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .details h2 {
    margin: 0;
    font-size: 17px;
    font-weight: 600;
    line-height: 1.5;
  }

  .metadata {
    display: flex;
    gap: 8px;
    align-items: center;
    margin-top: 4px;
    font-size: 12px;
    line-height: 18px;
    color: var(--el-text-color-secondary);
  }

  .status {
    flex: none;
  }

  .status.published {
    color: var(--el-color-success-dark-2);
  }

  .scope {
    padding-left: 8px;
    line-height: 1;
    border-left: 1px solid var(--el-border-color);
  }

  .card-menu {
    position: absolute;
    top: 17px;
    right: 17px;
  }

  .menu-trigger {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    padding: 0;
    font-size: 17px;
    color: #414955;
    cursor: pointer;
    background: rgb(255 255 255 / 92%);
    border: 0;
    border-radius: 10px;
  }

  @media (hover: hover) and (pointer: fine) {
    .guide-card:not(:hover, :focus-within) .menu-trigger:not([aria-expanded='true']) {
      opacity: 0;
    }
  }

  .guide-card :is(a, button):focus-visible {
    outline: 2px solid var(--el-color-primary);
    outline-offset: 2px;
  }

  .pages {
    justify-content: flex-end;
    margin-top: 18px;
  }

  @container (max-width: 1040px) {
    .toolbar {
      flex-direction: column;
      gap: 0;
      align-items: stretch;
    }

    .search-tools {
      grid-template-columns: 100px 130px minmax(0, 1fr) auto;
      padding: 12px 0;
    }

    .status-tabs :deep(.el-tabs__item) {
      height: 44px;
    }
  }

  @container (max-width: 520px) {
    .gallery-toolbar :deep(.el-card__body) {
      padding: 0 14px;
    }

    .search-tools {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .search-tools .el-button {
      justify-self: end;
    }

    .status-tabs :deep(.el-tabs__item) {
      padding-right: 10px;
      padding-left: 10px;
    }
  }
</style>
