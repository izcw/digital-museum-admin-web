<template>
  <div class="page-content notice-manage">
    <header
      ><div
        ><h1>{{ uiText('通知管理') }}</h1
        ><p>{{
          schoolScoped
            ? uiText('创建和管理本校通知')
            : uiText('创建并向学校管理员发布系统、公告、预警和内容更新通知。')
        }}</p></div
      ><div
        ><ElButton
          v-if="router.hasRoute('NotificationInbox')"
          @click="router.push({ name: 'NotificationInbox' })"
          >{{ uiText('我的收件箱') }}</ElButton
        ><ElButton type="primary" @click="openCreate">{{ uiText('新增通知') }}</ElButton></div
      ></header
    >
    <ElRow :gutter="10" class="stats"
      ><ElCol v-for="item in stats" :key="item.label" :xs="12" :sm="12" :md="6" :lg="6" :xl="6"
        ><ArtStatsCard
          :title="String(item.value)"
          :description="item.label"
          :icon="item.icon"
          icon-style="bg-primary"
          :show-arrow="false" /></ElCol
    ></ElRow>
    <ElCard shadow="never"
      ><ElTabs v-model="statusTab" class="status-tabs"
        ><ElTabPane :label="uiText('全部通知')" name="all" /><ElTabPane
          :label="uiText('草稿')"
          name="draft" /><ElTabPane :label="uiText('已发布')" name="published" /><ElTabPane
          :label="uiText('已撤回')"
          name="withdrawn" /></ElTabs
      ><div class="filters"
        ><ElInput
          v-model="keyword"
          clearable
          :placeholder="uiText('搜索通知标题或摘要')" /><ElSelect
          v-model="type"
          clearable
          :placeholder="uiText('通知类型')"
          ><ElOption
            v-for="(item, key) in typeMeta"
            :key="key"
            :label="uiText(item.label)"
            :value="key" /></ElSelect
        ><ElSelect v-model="status" clearable :placeholder="uiText('发布状态')"
          ><ElOption
            v-for="(item, key) in statusMeta"
            :key="key"
            :label="uiText(item.label)"
            :value="key" /></ElSelect
      ></div>
      <ElTable :data="filtered"
        ><ElTableColumn prop="id" :label="uiText('序号')" width="70" /><ElTableColumn
          :label="uiText('通知标题')"
          min-width="230"
          ><template #default="{ row }"
            ><div class="title-cell"
              ><strong>{{ row.title }}</strong
              ><span>{{ row.summary }}</span></div
            ></template
          ></ElTableColumn
        ><ElTableColumn :label="uiText('通知类型')" width="110"
          ><template #default="{ row }"
            ><ElTag :type="getType(row.type).type">{{
              uiText(getType(row.type).label)
            }}</ElTag></template
          ></ElTableColumn
        ><ElTableColumn
          prop="scope"
          :label="uiText('发送范围')"
          min-width="150"
          :formatter="(row: NoticeItem) => uiText(row.scope)"
        /><ElTableColumn :label="uiText('状态')" width="100"
          ><template #default="{ row }"
            ><ElTag :type="getStatus(row.status).type" effect="plain">{{
              uiText(getStatus(row.status).label)
            }}</ElTag></template
          ></ElTableColumn
        ><ElTableColumn :label="uiText('阅读情况')" min-width="150"
          ><template #default="{ row }"
            ><div v-if="row.status === 'published'" class="read-progress"
              ><span>{{ uiText('{0} / {1} 人', row.readers, row.recipients) }}</span
              ><ElProgress :percentage="readRate(row)" :show-text="false" :stroke-width="5" /></div
            ><span v-else>—</span></template
          ></ElTableColumn
        ><ElTableColumn prop="creator" :label="uiText('创建人')" width="120" /><ElTableColumn
          prop="publishTime"
          :label="uiText('发布时间')"
          width="170"
        /><ElTableColumn :label="uiText('操作')" width="220" fixed="right"
          ><template #default="{ row }"
            ><ElButton link type="primary" @click="view(row)">{{ uiText('查看') }}</ElButton
            ><ElButton link type="primary" @click="edit(row)">{{ uiText('编辑') }}</ElButton
            ><ElButton v-if="row.status === 'draft'" link type="success" @click="publish(row)">{{
              uiText('发布')
            }}</ElButton
            ><ElButton
              v-if="row.status === 'published'"
              link
              type="warning"
              @click="withdraw(row)"
              >{{ uiText('撤回') }}</ElButton
            ><ElButton link type="primary" @click="copy(row)">{{
              uiText('复制')
            }}</ElButton></template
          ></ElTableColumn
        ></ElTable
      >
    </ElCard>
    <ElDialog
      v-model="dialog"
      :title="form.id ? uiText('编辑通知') : uiText('新增通知')"
      width="min(680px, 94vw)"
      ><ElForm label-position="top"
        ><ElFormItem :label="uiText('通知标题')" required
          ><ElInput v-model="form.title" maxlength="60" show-word-limit /></ElFormItem
        ><ElFormItem :label="uiText('通知摘要')" required
          ><ElInput v-model="form.summary" maxlength="100" show-word-limit /></ElFormItem
        ><ElRow :gutter="10"
          ><ElCol :span="12"
            ><ElFormItem :label="uiText('通知类型')"
              ><ElSelect v-model="form.type"
                ><ElOption
                  v-for="(item, key) in typeMeta"
                  :key="key"
                  :label="uiText(item.label)"
                  :value="key" /></ElSelect></ElFormItem></ElCol
          ><ElCol :span="12"
            ><ElFormItem :label="uiText('发送范围')"
              ><ElInput v-if="schoolScoped" :model-value="uiText('本校')" disabled />
              <ElSelect v-else v-model="form.scope"
                ><ElOption :label="uiText('全部学校')" value="全部学校" /><ElOption
                  :label="uiText('第一小学管理员')"
                  value="第一小学管理员" /><ElOption
                  :label="uiText('实验小学管理员')"
                  value="实验小学管理员" /><ElOption
                  :label="uiText('指定学校（6）')"
                  value="指定学校（6）" /></ElSelect></ElFormItem></ElCol></ElRow
        ><ElFormItem :label="uiText('通知内容')" required
          ><ElInput v-model="form.content" type="textarea" :rows="6" /></ElFormItem></ElForm
      ><template #footer
        ><ElButton @click="dialog = false">{{ uiText('取消') }}</ElButton
        ><ElButton @click="save('draft')">{{ uiText('保存草稿') }}</ElButton
        ><ElButton type="primary" @click="save('published')">{{
          uiText('保存并发布')
        }}</ElButton></template
      ></ElDialog
    >
    <ElDrawer v-model="drawer" :title="uiText('通知详情')" size="min(640px, 92vw)"
      ><template v-if="active"
        ><h2>{{ active.title }}</h2
        ><div class="meta"
          ><ElTag :type="getType(active.type).type">{{ uiText(getType(active.type).label) }}</ElTag
          ><span>{{ uiText(active.scope) }}</span
          ><span>{{ active.publishTime }}</span></div
        ><ElAlert :title="active.summary" type="info" :closable="false" /><p class="content">{{
          active.content
        }}</p></template
      ></ElDrawer
    >
  </div>
</template>
<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { computed, reactive, ref } from 'vue'
  import { useRouter } from 'vue-router'
  import { useUserStore } from '@/store/modules/user'
  import { formatDateTime } from '@/utils/date'
  import { ElMessage } from 'element-plus'
  import ArtStatsCard from '@/components/core/cards/art-stats-card/index.vue'
  import {
    notices as receivedNotices,
    saveNotices,
    typeMeta,
    statusMeta,
    type NoticeItem,
    type NoticeType,
    type NoticeStatus
  } from '../shared/store'
  defineOptions({ name: 'NotificationManage' })
  const userStore = useUserStore()
  const schoolScoped = Boolean(userStore.info.schoolId)
  const notices = computed(() => receivedNotices.value.filter((n) => n.id > 0))
  const router = useRouter()
  const keyword = ref(''),
    type = ref(''),
    status = ref(''),
    dialog = ref(false),
    drawer = ref(false),
    active = ref<NoticeItem>()
  const statusTab = ref('all')
  const form = reactive({
    id: 0,
    title: '',
    summary: '',
    content: '',
    type: 'system' as NoticeType,
    scope: schoolScoped ? '本校' : '全部学校'
  })
  const filtered = computed(() =>
    notices.value.filter(
      (n) =>
        (!keyword.value || `${n.title}${n.summary}`.includes(keyword.value)) &&
        (statusTab.value === 'all' || n.status === statusTab.value) &&
        (!type.value || n.type === type.value) &&
        (!status.value || n.status === status.value)
    )
  )
  const stats = computed(() => [
    { label: uiText('全部通知'), value: notices.value.length, icon: 'ri:notification-3-line' },
    {
      label: uiText('已发布'),
      value: notices.value.filter((n) => n.status === 'published').length,
      icon: 'ri:send-plane-line'
    },
    {
      label: uiText('草稿'),
      value: notices.value.filter((n) => n.status === 'draft').length,
      icon: 'ri:draft-line'
    },
    {
      label: uiText('今日已读'),
      value: notices.value.reduce((s, n) => s + n.readers, 0),
      icon: 'ri:eye-line'
    }
  ])
  const getType = (v: NoticeType) => typeMeta[v]
  const getStatus = (v: NoticeStatus) => statusMeta[v]
  const readRate = (n: NoticeItem) =>
    n.recipients ? Math.round((n.readers / n.recipients) * 100) : 0
  function openCreate() {
    Object.assign(form, {
      id: 0,
      title: '',
      summary: '',
      content: '',
      type: 'system',
      scope: schoolScoped ? '本校' : '全部学校'
    })
    dialog.value = true
  }
  function edit(n: NoticeItem) {
    Object.assign(form, n)
    dialog.value = true
  }
  function view(n: NoticeItem) {
    active.value = n
    drawer.value = true
  }
  async function publish(n: NoticeItem) {
    n.status = 'published'
    n.publishTime = formatDateTime(new Date().toISOString())
    n.recipients = schoolScoped ? 0 : n.scope === '全部学校' ? 36 : 4
    await saveNotices()
    ElMessage.success(uiText('通知已发布（演示）'))
  }
  async function withdraw(n: NoticeItem) {
    n.status = 'withdrawn'
    await saveNotices()
    ElMessage.success(uiText('通知已撤回（演示）'))
  }
  function copy(n: NoticeItem) {
    Object.assign(form, n, { id: 0, title: `${n.title}（副本）` })
    dialog.value = true
  }
  async function save(target: NoticeStatus) {
    if (!form.title.trim() || !form.summary.trim() || !form.content.trim()) {
      ElMessage.warning(uiText('请填写标题、摘要和内容'))
      return
    }
    const existing = notices.value.find((n) => n.id === form.id)
    const data = {
      ...form,
      status: target,
      recipients:
        target === 'published' && !schoolScoped ? (form.scope === '全部学校' ? 36 : 4) : 0,
      readers: 0,
      creator: existing?.creator || userStore.info.userName || '',
      publishTime: target === 'published' ? formatDateTime(new Date().toISOString()) : '—',
      updateTime: formatDateTime(new Date().toISOString()),
      sender: '通知中心'
    }
    if (existing) Object.assign(existing, data)
    else
      receivedNotices.value.unshift({
        ...data,
        id: Math.max(0, ...notices.value.map((n) => n.id)) + 1
      })
    await saveNotices()
    dialog.value = false
    ElMessage.success(target === 'published' ? uiText('通知已发布（演示）') : uiText('草稿已保存'))
  }
</script>
<style scoped lang="scss">
  .notice-manage {
    min-height: var(--art-full-height);
    padding: 20px;
  }

  header,
  .filters,
  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
  }

  h1 {
    font-size: 22px;
  }

  header p,
  .title-cell span,
  .meta {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .stats {
    row-gap: 10px;
    margin: 20px 0;
  }

  .filters {
    justify-content: flex-start;
    margin-bottom: 16px;
  }

  .status-tabs :deep(.el-tabs__header) {
    margin-bottom: 14px;
  }

  .read-progress span {
    display: block;
    margin-bottom: 7px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .filters .el-input {
    width: 280px;
  }

  .filters .el-select {
    width: 150px;
  }

  .title-cell strong,
  .title-cell span {
    display: block;
  }

  .title-cell span {
    margin-top: 5px;
  }

  .meta {
    justify-content: flex-start;
    margin: 12px 0 20px;
  }

  .content {
    padding: 16px;
    margin-top: 20px;
    line-height: 1.9;
    white-space: pre-wrap;
    background: var(--el-fill-color-light);
    border-radius: 8px;
  }

  .el-select {
    width: 100%;
  }
</style>
