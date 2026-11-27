<template>
  <section class="guide-gallery" aria-labelledby="gallery-title">
    <ElCard class="gallery-toolbar" shadow="never">
      <header class="heading">
        <div>
          <h1 id="gallery-title">数字人形象库</h1>
          <p class="scope-summary"
            >公共形象 {{ rows.length - assignedCount }} 位<span>·</span>机器专属
            {{ assignedCount }} 位</p
          >
        </div>
        <ElButton type="primary" :icon="Plus" @click="emit('add')">新增数字人</ElButton>
      </header>
      <div class="toolbar">
        <ElTabs v-model="status" class="status-tabs" aria-label="按发布状态筛选">
          <ElTabPane v-for="(label, key) in filters" :key="key" :name="key">
            <template #label
              >{{ label
              }}<span v-if="key === 'all'" class="tab-count">{{ rows.length }}</span></template
            >
          </ElTabPane>
        </ElTabs>
        <div class="search-tools">
          <ElSelect v-model="scope" aria-label="筛选使用范围">
            <ElOption label="全部使用范围" value="all" />
            <ElOption label="公共可选" value="public" />
            <ElOption label="指定机器" value="device" />
          </ElSelect>
          <ElInput
            v-model="keyword"
            :prefix-icon="Search"
            clearable
            aria-label="搜索数字人"
            placeholder="搜索名称、音色或机器编号"
          />
        </div>
      </div>
    </ElCard>

    <div v-if="filtered.length" class="gallery-grid">
      <article v-for="row in pagedRows" :key="row.id" class="guide-card">
        <RouterLink
          class="card-link"
          :to="{ name: 'AiDigitalDetail', params: { id: row.id } }"
          :aria-label="'查看' + row.name + '详情，音色：' + row.voice"
        >
          <div class="portrait">
            <ElImage :src="row.avatar" fit="contain" loading="lazy" alt="">
              <template #error
                ><ElIcon class="portrait-placeholder"><User /></ElIcon
              ></template>
            </ElImage>
          </div>
          <div class="details">
            <div class="identity">
              <h2 :title="row.name">{{ row.name }}</h2>
              <ElTag size="small" effect="light" :type="statusColors[row.status]">{{
                filters[row.status]
              }}</ElTag>
            </div>
            <p v-if="row.role" class="role" :title="row.role">{{ row.role }}</p>
            <div class="metadata">
              <span v-if="row.voice" :title="'音色：' + row.voice"
                ><ElIcon><Microphone /></ElIcon><span>{{ row.voice }}</span></span
              >
              <span :title="row.device || '公共形象'"
                ><ElIcon><Monitor v-if="row.device" /><User v-else /></ElIcon
                ><span>{{ row.device || '公共形象' }}</span></span
              >
            </div>
          </div>
        </RouterLink>
        <div class="card-actions">
          <RouterLink
            :to="{
              name: 'AiDigitalDetail',
              params: { id: row.id },
              query: { section: 'appearance' }
            }"
          >
            <ElIcon><EditPen /></ElIcon>修改
          </RouterLink>
          <RouterLink
            :to="{
              name: 'AiDigitalDetail',
              params: { id: row.id },
              query: { section: 'publication' }
            }"
          >
            <ElIcon><Promotion /></ElIcon>发布
          </RouterLink>
          <button
            class="delete-action"
            type="button"
            :aria-label="'删除' + row.name"
            title="删除数字人"
            @click="emit('remove', row.id)"
            ><ElIcon><Delete /></ElIcon
          ></button>
        </div>
      </article>
    </div>
    <ElCard v-else shadow="never">
      <ElEmpty :description="rows.length ? '没有找到匹配的数字人' : '尚未添加数字人'">
        <ElButton v-if="rows.length" @click="clearFilters">清除筛选</ElButton>
        <ElButton v-else type="primary" @click="emit('add')">新增数字人</ElButton>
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
  import { computed, ref, watch } from 'vue'
  import {
    Delete,
    EditPen,
    Microphone,
    Plus,
    Monitor,
    Promotion,
    User,
    Search
  } from '@element-plus/icons-vue'

  const filters = {
    all: '全部形象',
    draft: '未发布',
    published: '已发布',
    withdrawn: '已撤回'
  } as const
  const statusColors = { draft: 'info', published: 'success', withdrawn: 'warning' } as const
  interface GuideCard {
    id: string
    name: string
    avatar: string
    role: string
    voice: string
    device: string
    status: Exclude<keyof typeof filters, 'all'>
  }
  const props = defineProps<{ rows: GuideCard[] }>()
  const emit = defineEmits<{
    add: []
    remove: [id: string]
  }>()
  const status = ref<keyof typeof filters>('all')
  const scope = ref<'all' | 'public' | 'device'>('all')
  const assignedCount = computed(() => props.rows.filter((row) => row.device).length)
  const keyword = ref('')
  const pageSize = 20
  const page = ref(1)
  const filtered = computed(() => {
    const query = keyword.value.trim().toLowerCase()
    return props.rows.filter(
      (row) =>
        (status.value === 'all' || status.value === row.status) &&
        (scope.value === 'all' || (scope.value === 'device') === Boolean(row.device)) &&
        [row.name, row.role, row.voice, row.device].some((value) =>
          value.toLowerCase().includes(query)
        )
    )
  })
  const pagedRows = computed(() =>
    filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize)
  )
  watch([keyword, status, scope], () => {
    page.value = 1
  })
  watch(
    () => filtered.value.length,
    (count) => {
      page.value = Math.min(page.value, Math.max(1, Math.ceil(count / pageSize)))
    }
  )
  function clearFilters() {
    keyword.value = ''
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
      padding: 20px 24px 0;
    }
  }

  .heading,
  .toolbar,
  .identity,
  .card-actions,
  .metadata,
  .metadata > span {
    display: flex;
    align-items: center;
  }

  .heading,
  .toolbar,
  .identity {
    gap: 12px;
    justify-content: space-between;
  }

  .heading h1 {
    margin: 0;
    font-size: 22px;
    font-weight: 600;
    line-height: 1.4;
  }

  .scope-summary {
    margin: 5px 0 0;
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  .scope-summary span {
    margin: 0 8px;
  }

  .toolbar {
    margin-top: 18px;
    border-top: 1px solid var(--el-border-color-lighter);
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
    grid-template-columns: 134px minmax(180px, 248px);
    gap: 8px;
  }

  .gallery-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
  }

  .guide-card {
    display: flex;
    flex-direction: column;
    min-width: 0;
    overflow: hidden;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-light);
    border-radius: var(--el-border-radius-base);
    transition:
      border-color 0.18s,
      box-shadow 0.18s;

    &:hover,
    &:focus-within {
      border-color: var(--el-border-color);
      box-shadow: var(--el-box-shadow-lighter);
    }
  }

  .card-link {
    display: flex;
    flex: 1;
    flex-direction: column;
    color: inherit;
    text-decoration: none;
  }

  .portrait {
    position: relative;
    display: grid;
    place-items: center;
    height: clamp(196px, 16cqw, 284px);
    overflow: hidden;
    background: var(--el-fill-color-lighter);
    isolation: isolate;
    // 素色拱窗衬托透明立绘，所有人物沿同一底线对齐。
    &::before {
      position: absolute;
      bottom: 0;
      width: min(68%, 240px);
      height: 87%;
      content: '';
      background: var(--el-fill-color);
      border-radius: 140px 140px 0 0;
    }

    .el-image {
      box-sizing: border-box;
      display: grid;
      place-items: center;
      width: 100%;
      height: 100%;
      padding: 10px 12px 0;
    }

    :deep(img) {
      display: block;
      min-height: 0;
      object-position: center bottom;
    }
  }

  .portrait-placeholder {
    font-size: 32px;
    color: var(--el-text-color-placeholder);
  }

  .details {
    display: flex;
    flex: 1;
    flex-direction: column;
    padding: 16px 18px;
  }

  .identity h2 {
    min-width: 0;
    margin: 0;
    overflow: hidden;
    font-size: 17px;
    font-weight: 600;
    line-height: 26px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .identity .el-tag {
    flex-shrink: 0;
  }

  .role {
    display: -webkit-box;
    margin: 6px 0 0;
    overflow: hidden;
    font-size: 13px;
    line-height: 1.6;
    color: var(--el-text-color-regular);
    overflow-wrap: anywhere;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  .metadata {
    gap: 14px;
    padding-top: 14px;
    margin-top: auto;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .metadata > span {
    gap: 5px;
    min-width: 0;
  }

  .metadata > span > span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .card-actions {
    gap: 8px;
    padding: 7px 12px;
    margin: 0 6px;
    border-top: 1px solid var(--el-border-color-lighter);
  }

  .card-actions a,
  .delete-action {
    display: inline-flex;
    gap: 5px;
    align-items: center;
    justify-content: center;
    min-height: 32px;
    padding: 0 8px;
    font: inherit;
    font-size: 13px;
    color: var(--el-text-color-regular);
    text-decoration: none;
    cursor: pointer;
    background: transparent;
    border: 0;
    border-radius: var(--el-border-radius-small);
  }

  .card-actions a:hover {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }

  .delete-action {
    min-width: 32px;
    margin-left: auto;
    color: var(--el-text-color-secondary);
  }

  .delete-action:hover {
    color: var(--el-color-danger);
    background: var(--el-color-danger-light-9);
  }

  .guide-card :is(a, button):focus-visible {
    outline: 2px solid var(--el-color-primary);
    outline-offset: -2px;
  }

  .pages {
    justify-content: flex-end;
    margin-top: 18px;
  }

  @container (max-width: 1120px) {
    .gallery-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  @container (max-width: 820px) {
    .gallery-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .toolbar {
      flex-direction: column;
      gap: 0;
      align-items: stretch;
    }

    .search-tools {
      grid-template-columns: minmax(120px, 1fr) minmax(0, 2fr);
      padding: 12px 0;
    }

    .status-tabs :deep(.el-tabs__item) {
      height: 44px;
    }
  }

  @container (max-width: 520px) {
    .gallery-toolbar :deep(.el-card__body) {
      padding: 16px 14px 0;
    }

    .heading {
      flex-wrap: wrap;
    }

    .heading h1 {
      font-size: 20px;
    }

    .gallery-grid {
      grid-template-columns: minmax(0, 1fr);
    }

    .portrait {
      height: 218px;
    }

    .status-tabs :deep(.el-tabs__item) {
      padding-right: 10px;
      padding-left: 10px;
    }
  }
</style>
