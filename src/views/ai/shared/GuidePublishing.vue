<template>
  <ElCard shadow="never" class="guide-publishing">
    <template #header
      ><header
        ><b>{{ uiText('数字人发布 · {0}', guide?.name) }}</b
        ><ElTag>{{
          records.length ? uiText('有发布记录，编辑仅修改草稿') : uiText('未发布，客户端不可选')
        }}</ElTag></header
      ></template
    >
    <p v-for="issue in configurationIssues" :key="issue" class="error">{{ issue }}</p>
    <ElForm label-width="110px">
      <ElFormItem :label="uiText('发布范围')"
        ><ElRadioGroup v-model="scope"
          ><ElRadioButton value="all">{{ uiText('全部学校') }}</ElRadioButton
          ><ElRadioButton value="schools">{{ uiText('指定学校') }}</ElRadioButton></ElRadioGroup
        ></ElFormItem
      >
      <ElFormItem v-if="scope === 'schools'" :label="uiText('选择学校')"
        ><ElSelect
          v-model="schoolIds"
          multiple
          filterable
          :loading="loading"
          :placeholder="uiText('选择学校，可多选')"
          ><ElOption
            v-for="school in schools"
            :key="school.id"
            :value="school.id"
            :label="school.name + '（' + school.code + '）'" /></ElSelect
        ><ElButton link @click="loadSchools">{{ uiText('刷新学校') }}</ElButton
        ><span v-if="error" class="error">{{ error }}</span></ElFormItem
      >
      <ElFormItem :label="uiText('人物简介')">
        <ElInput
          v-model="publicDescription"
          type="textarea"
          maxlength="400"
          show-word-limit
          :placeholder="uiText('显示在一体机代表人物页')"
        />
      </ElFormItem>
      <ElFormItem :label="uiText('发布说明')"
        ><ElInput v-model="note" :placeholder="uiText('例如：为某学校定制校服形象与欢迎设定')"
      /></ElFormItem>
    </ElForm>
    <ArtListTable
      :loading="refreshing"
      @refresh="refreshVersions"
      :data="records"
      :empty-text="uiText('尚未发布，保存草稿不会开放给客户端')"
    >
      <template #left>
        <ElButton
          v-ripple
          :disabled="!guide || !note.trim() || (scope === 'schools' && !schoolIds.length)"
          @click="publish"
          :loading="publishing"
          >{{ uiText('发布当前草稿') }}</ElButton
        >
        <span>{{ uiText('全部学校包含后续新增学校；学校专属版本保持优先。') }}</span>
      </template>
      <ElTableColumn :label="uiText('版本')" width="90"
        ><template #default="{ row }">V{{ row.version }}</template></ElTableColumn
      >
      <ElTableColumn :label="uiText('范围')"
        ><template #default="{ row }">{{
          row.scope === 'all' ? uiText('全部学校') : schoolNames(row)
        }}</template></ElTableColumn
      >
      <ElTableColumn :label="uiText('发布状态')" width="120">
        <template #default="{ row }">{{
          sceneState.withdrawnGuideReleases.includes(row.id)
            ? uiText('已撤回')
            : row.publicationId
              ? uiText('已同步至服务端')
              : uiText('旧版 · 仅本地')
        }}</template>
      </ElTableColumn>
      <ElTableColumn prop="note" :label="uiText('发布说明')" min-width="120" />
      <ElTableColumn prop="at" :label="uiText('时间')" :width="TABLE_TIME_WIDTH">
        <template #default="{ row }">{{ formatDateTime(row.at) }}</template>
      </ElTableColumn>
      <ElTableColumn
        :label="uiText('操作')"
        :width="actionColumnWidth(2)"
        column-key="operation"
        fixed="right"
      >
        <template #default="{ row }">
          <ArtButtonTable type="view" :label="uiText('查看版本')" @click="view(row)" />
          <ArtButtonTable
            v-if="sceneState.withdrawnGuideReleases.includes(row.id)"
            type="withdraw"
            disabled
            :label="uiText('已撤回')"
          />
          <ArtButtonTable v-else type="withdraw" @click="withdraw(row)" />
        </template>
      </ElTableColumn>
    </ArtListTable>
    <ElDialog
      v-model="snapshotOpen"
      :title="uiText('数字人发布版本 · 只读')"
      width="min(900px, 94vw)"
    >
      <pre>{{ snapshot }}</pre>
    </ElDialog>
  </ElCard>
</template>
<script setup lang="ts">
  import { TABLE_TIME_WIDTH, actionColumnWidth } from '@/utils/table/columnLayout'
  import { uiText } from '@/locales/labels'
  import { computed, ref, onMounted, watch } from 'vue'
  import { formatDateTime } from '@/utils/date'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import {
    sceneState,
    loadGuideManagement,
    publishGuide,
    guideConfigurationIssues,
    guideUsageScope,
    type GuideRelease
  } from './scene-store'
  import { schools, loadSchoolOptions } from '../../school/shared/school-data'
  import { publishRuntimeGuide, withdrawRuntimeGuide } from './guide-runtime-publication'
  import { useUserStore } from '@/store/modules/user'
  const userStore = useUserStore()
  const props = defineProps<{ guideId: string }>()
  const publishing = ref(false)
  const publicDescription = ref('')
  const guide = computed(() => sceneState.identities.find((p) => p.id === props.guideId))
  const configurationIssues = computed(() => guideConfigurationIssues(props.guideId))
  const records = computed(() =>
    sceneState.guideReleases.filter((r) => r.guideId === props.guideId)
  )
  const scope = ref<'all' | 'schools'>('schools'),
    schoolIds = ref<string[]>([]),
    note = ref(''),
    loading = ref(false),
    error = ref('')
  const snapshotOpen = ref(false),
    snapshot = ref('')
  watch(
    () => props.guideId,
    () => {
      note.value = ''
      publicDescription.value =
        records.value.find((r) => r.publicDescription)?.publicDescription ||
        (guide.value ? guide.value.name + '是小小博物馆的数字讲解员。' : '')
      const usage = guideUsageScope(props.guideId)
      schoolIds.value = usage.kind === 'school' ? usage.schools.map((s) => s.id) : []
      scope.value = usage.kind === 'school' ? 'schools' : 'all'
    },
    { immediate: true }
  )
  const refreshing = ref(false)
  async function refreshVersions() {
    if (publishing.value || refreshing.value) return
    refreshing.value = true
    try {
      const { userId, schoolId } = userStore.info
      await loadGuideManagement([userId, schoolId ?? 0].join('/'), true)
    } catch {
      ElMessage.error(uiText('刷新数据失败，请重试'))
    } finally {
      refreshing.value = false
    }
  }
  async function loadSchools() {
    loading.value = true
    error.value = ''
    try {
      await loadSchoolOptions()
    } catch {
      error.value = uiText('学校列表加载失败，请刷新后重试；未使用虚构学校。')
    } finally {
      loading.value = false
    }
  }
  onMounted(loadSchools)
  async function publish() {
    if (publishing.value) return
    publishing.value = true
    const targets = schools
      .filter((s) => schoolIds.value.includes(s.id))
      .map((s) => ({ id: s.id, name: s.name }))
    if (scope.value === 'schools' && targets.length !== schoolIds.value.length) {
      ElMessage.warning(uiText('学校选择已失效，请重新选择'))
      publishing.value = false
      return
    }
    const guideId = props.guideId,
      range = scope.value,
      description = note.value
    try {
      await ElMessageBox.confirm(
        uiText(
          '发布“{0}”到{1}？已发布版本不会随草稿编辑而变化。',
          guide.value?.name,
          range === 'all'
            ? uiText('全部学校（含后续新增学校）')
            : targets.map((s) => s.name).join('、')
        ),
        uiText('确认发布范围')
      )
      const release = publishGuide(guideId, range, targets, description)
      const introduction = publicDescription.value.trim()
      try {
        const result = await publishRuntimeGuide({ ...release, publicDescription: introduction })
        const saved = sceneState.guideReleases.find((r) => r.id === release.id)
        if (saved) {
          saved.publicDescription = introduction
          saved.publicationId = result.publicationId
        }
      } catch (error) {
        sceneState.guideReleases = sceneState.guideReleases.filter((r) => r.id !== release.id)
        throw error
      }
      note.value = ''
      ElMessage.success(uiText('V{0} 已发布到服务端', release.version))
    } catch (e) {
      if (e instanceof Error) ElMessage.error(e.message)
    } finally {
      publishing.value = false
    }
  }
  function schoolNames(row: GuideRelease) {
    return row.schools.map((s) => s.name).join('、')
  }
  function view(row: GuideRelease) {
    snapshot.value = JSON.stringify(row, null, 2)
    snapshotOpen.value = true
  }
  async function withdraw(row: GuideRelease) {
    try {
      await ElMessageBox.confirm(
        uiText(
          '撤回后，该版本覆盖的学校将不能使用此数字人，不会自动回退旧版或全部学校版。重新发布可恢复开放。'
        ),
        uiText('撤回发布')
      )
      await withdrawRuntimeGuide(row)
      sceneState.withdrawnGuideReleases.push(row.id)
      ElMessage.success(uiText('已撤回发布'))
    } catch (e) {
      if (e instanceof Error) ElMessage.error(e.message)
    }
  }
</script>
<style scoped lang="scss">
  .guide-publishing {
    margin-top: 20px;
  }

  header {
    display: flex;
    gap: 16px;
    align-items: center;
    justify-content: space-between;
  }

  .el-form {
    margin-top: 20px;
  }

  .error {
    color: var(--el-color-danger);
  }

  pre {
    max-height: 65vh;
    overflow: auto;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
</style>
