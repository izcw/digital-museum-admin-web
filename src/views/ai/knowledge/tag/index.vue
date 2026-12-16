<template>
  <section
    class="tag-manager"
    :class="{ 'art-full-height': !embedded }"
    :aria-label="uiText('知识标签')"
  >
    <ArtSearchBar
      class="mb-3"
      :items="[{ key: 'keyword', label: uiText('标签') }]"
      @search="keyword = keyword.trim()"
      @reset="resetSearch"
    >
      <template #keyword>
        <ElInput
          v-model="keyword"
          clearable
          :aria-label="uiText('搜索标签')"
          :placeholder="uiText('搜索标签')"
        />
      </template>
    </ArtSearchBar>
    <ArtListTable
      :data="filtered"
      row-key="id"
      :max-height="embedded ? '55vh' : undefined"
      :empty-text="uiText('没有匹配的标签')"
      :loading="loading"
      @refresh="refresh"
    >
      <template #left>
        <ElButton v-ripple @click="edit()">{{ uiText('新增标签') }}</ElButton>
      </template>
      <template #before>
        <div class="tag-groups" role="group" :aria-label="uiText('按标签分组筛选')">
          <button type="button" :aria-pressed="!selectedGroup" @click="selectedGroup = ''">
            {{ uiText('全部') }} <span>{{ aiState.tags.length }}</span>
          </button>
          <button
            v-for="group in groupNames"
            :key="group"
            type="button"
            :aria-pressed="selectedGroup === group"
            @click="selectedGroup = group"
          >
            {{ group }} <span>{{ groupedTags.get(group)?.length || 0 }}</span>
          </button>
        </div>
      </template>
      <ElTableColumn :label="uiText('标签')" min-width="140">
        <template #default="{ row }">
          <ElTag :style="{ borderColor: row.color, color: row.color }">{{ row.name }}</ElTag>
        </template>
      </ElTableColumn>
      <ElTableColumn v-if="!selectedGroup" :label="uiText('分组')" min-width="108">
        <template #default="{ row }">{{ groupLabel(row.group) }}</template>
      </ElTableColumn>
      <ElTableColumn :label="uiText('关联资源')" width="96">
        <template #default="{ row }">{{ count(row.name) }}</template>
      </ElTableColumn>
      <ElTableColumn prop="remark" :label="uiText('说明')" min-width="120" show-overflow-tooltip />
      <ElTableColumn
        :label="uiText('操作')"
        :width="actionColumnWidth(2)"
        column-key="operation"
        fixed="right"
      >
        <template #default="{ row }">
          <ArtButtonTable type="edit" @click="edit(row)" />
          <ArtButtonTable type="delete" @click="remove(row)" />
        </template>
      </ElTableColumn>
    </ArtListTable>
    <ElDialog
      v-model="visible"
      :title="form.id ? uiText('编辑标签') : uiText('新增标签')"
      width="min(480px, 94vw)"
      append-to-body
      :close-on-click-modal="false"
    >
      <ElForm label-position="top" @submit.prevent="save">
        <ElFormItem :label="uiText('名称')" required
          ><ElInput v-model="form.name" maxlength="30"
        /></ElFormItem>
        <ElFormItem :label="uiText('分组')">
          <ElSelect v-model="form.group" :aria-label="uiText('标签分组')">
            <ElOption v-for="group in groupNames" :key="group" :label="group" :value="group" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem :label="uiText('颜色')"><ElColorPicker v-model="form.color" /></ElFormItem>
        <ElFormItem :label="uiText('说明')"
          ><ElInput v-model="form.remark" type="textarea" :rows="3"
        /></ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="visible = false">{{ uiText('取消') }}</ElButton>
        <ElButton type="primary" @click="save">{{ uiText('保存') }}</ElButton>
      </template>
    </ElDialog>
  </section>
</template>
<script setup lang="ts">
  import { actionColumnWidth } from '@/utils/table/columnLayout'
  import { uiText } from '@/locales/labels'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { aiState, refreshKnowledge, clone, knowledgeTagGroups } from '../../shared/ai-store'
  import { curatedTagGroups } from '../data/knowledge-tags'
  defineOptions({ name: 'AiKnowledgeTag' })
  defineProps<{ embedded?: boolean }>()
  type Tag = (typeof aiState.tags)[number]
  const customGroup = '自定义'
  const selectedGroup = ref('')
  const groupNames = [...Object.keys(curatedTagGroups), customGroup]
  const groupLabel = (group?: string) => (group && groupNames.includes(group) ? group : customGroup)
  const groupedTags = computed(
    () => new Map(knowledgeTagGroups.value.map((g) => [g.label, g.tags]))
  )
  const keyword = ref(''),
    visible = ref(false),
    form = reactive<Partial<Tag>>({})
  function resetSearch() {
    keyword.value = ''
    selectedGroup.value = ''
  }
  const allResources = computed(() => Object.values(aiState.resourcesByBase).flat())
  const filtered = computed(() => {
    const tags = selectedGroup.value
      ? groupedTags.value.get(selectedGroup.value) || []
      : knowledgeTagGroups.value.flatMap((g) => g.tags)
    const term = keyword.value.trim().toLowerCase()
    return tags.filter((tag) => tag.name.toLowerCase().includes(term))
  })
  const count = (name: string) =>
    allResources.value.filter((r) => r.tags?.split(',').includes(name)).length
  const loading = ref(false)
  async function refresh() {
    loading.value = true
    try {
      await refreshKnowledge()
    } catch {
      ElMessage.error(uiText('刷新数据失败，请重试'))
    } finally {
      loading.value = false
    }
  }
  function edit(row?: Tag) {
    const group = groupLabel(row ? row.group : selectedGroup.value)
    const preset = Object.entries(curatedTagGroups).find(([label]) => label === group)?.[1]
    Object.assign(
      form,
      { id: undefined, name: '', color: preset?.color || '#409eff', remark: '' },
      row ? clone(row) : {},
      { group }
    )
    visible.value = true
  }
  function save() {
    const name = form.name?.trim()
    if (!name) return void ElMessage.warning(uiText('请输入标签名称'))
    if (name.includes(',')) return void ElMessage.warning(uiText('标签名称不能包含英文逗号'))
    if (aiState.tags.some((t) => t.id !== form.id && t.name === name))
      return void ElMessage.warning(uiText('标签名称已存在'))
    const existing = aiState.tags.find((t) => t.id === form.id)
    if (existing) {
      const old = existing.name
      if (old !== name) {
        for (const resource of allResources.value) {
          const tags = resource.tags?.split(',')
          if (tags?.includes(old))
            resource.tags = tags.map((tag) => (tag === old ? name : tag)).join(',')
        }
      }
      Object.assign(existing, form, { name })
    } else
      aiState.tags.push({
        id: Math.max(0, ...aiState.tags.map((t) => t.id)) + 1,
        name,
        group: form.group,
        color: form.color || '#409eff',
        remark: form.remark || ''
      })
    visible.value = false
    ElMessage.success(uiText('标签已保存，资源引用同步更新'))
  }
  async function remove(row: Tag) {
    if (count(row.name)) return void ElMessage.warning(uiText('请先在资源中移除该标签'))
    try {
      await ElMessageBox.confirm(uiText('删除标签“{0}”？', row.name), uiText('删除标签'))
      aiState.tags = aiState.tags.filter((t) => t.id !== row.id)
      ElMessage.success(uiText('标签已删除'))
    } catch {
      /* 用户取消 */
    }
  }
</script>
<style scoped>
  .tag-manager {
    min-width: 0;
  }

  .tag-groups {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 12px;
  }

  .tag-groups button {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    padding: 5px 10px;
    font-size: 13px;
    color: var(--el-text-color-regular);
    cursor: pointer;
    background: var(--el-fill-color-light);
    border: 1px solid transparent;
    border-radius: var(--el-border-radius-base);
  }

  .tag-groups button[aria-pressed='true'] {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border-color: var(--el-color-primary-light-7);
  }

  .tag-groups button:focus-visible {
    outline: 2px solid var(--el-color-primary);
    outline-offset: 1px;
  }

  .tag-groups span {
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
</style>
