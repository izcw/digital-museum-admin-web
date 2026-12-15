<template>
  <div class="board-row">
    <DashboardPanel
      v-if="logs"
      :title="uiText('系统访问')"
      :note="uiText('{0} 次', format(total))"
      :to="isLogin ? 'LoginLog' : 'OperationLog'"
    >
      <template v-if="data.operations && data.logins" #tools>
        <ElRadioGroup v-model="logView" size="small" :aria-label="uiText('系统访问记录')">
          <ElRadioButton value="operations">{{ uiText('操作') }}</ElRadioButton>
          <ElRadioButton value="logins">{{ uiText('登录') }}</ElRadioButton>
        </ElRadioGroup>
      </template>
      <ArtBarChart
        v-if="total"
        :key="data.days + logView"
        :data="logSeries"
        :x-axis-data="logs.map((p) => p.day.slice(5))"
        :colors="[setting.systemThemeColor, '#fa716a']"
        :show-legend="true"
        :show-axis-line="false"
        :stack="true"
        bar-width="48%"
        height="var(--detail-chart-height)"
      />
      <ElEmpty v-else :description="uiText('该时段暂无记录')" :image-size="80" />
    </DashboardPanel>
    <DashboardPanel
      v-if="data.user || data.role || data.menu"
      :title="uiText('系统管理')"
      :note="uiText('已启用 / 总数')"
    >
      <div class="detail-list flex-fill">
        <DashboardLink
          v-for="entry in management"
          :key="entry.name"
          :to="entry.route"
          class="detail-row"
        >
          <span class="soft-icon"><ArtSvgIcon :icon="entry.icon" /></span>
          <div class="detail-copy">
            <strong>{{ entry.name }}</strong>
            <ElProgress
              :stroke-width="6"
              :percentage="percentage(entry.enabled, entry.total)"
              :show-text="false"
            />
          </div>
          <strong>{{ format(entry.enabled) }} / {{ format(entry.total) }}</strong>
        </DashboardLink>
      </div>
    </DashboardPanel>
    <DashboardPanel
      v-if="data.notices"
      :title="uiText('通知中心')"
      :note="
        uiText('已发布 {0} · 未读 {1}', format(data.notices.total), format(data.notices.unread))
      "
      :to="['NotificationInbox', 'NotificationManage']"
    >
      <div v-if="data.notices.items.length" class="detail-list flex-fill">
        <DashboardLink
          v-for="(item, i) in data.notices.items"
          :key="i"
          :to="['NotificationInbox', 'NotificationManage']"
          class="detail-row"
        >
          <span
            class="notice-indicator"
            :class="{ unread: item.unread }"
            :aria-label="item.unread ? uiText('未读') : uiText('已读')"
          ></span>
          <div class="detail-copy">
            <strong class="clip" :title="item.title">{{ item.title }}</strong>
            <small>{{ noticeType[item.type] }} · {{ item.time?.slice(0, 16) }}</small>
          </div>
        </DashboardLink>
      </div>
      <ElEmpty v-else :description="uiText('暂无已发布通知')" :image-size="70" />
    </DashboardPanel>
    <DashboardPanel
      v-if="data.personal"
      :title="uiText('我的登录')"
      :note="uiText('近 {0} 天 · 当前账号', data.days)"
    >
      <div class="metrics">
        <div
          ><small>{{ uiText('成功登录') }}</small
          ><strong>{{ format(data.personal.total) }}</strong></div
        >
        <div
          ><small>{{ uiText('最近登录时间') }}</small
          ><strong>{{
            data.personal.latest ? timeInChina(data.personal.latest) : '—'
          }}</strong></div
        >
      </div>
    </DashboardPanel>
  </div>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import type { DashboardData } from '@/api/dashboard'
  import { useSettingStore } from '@/store/modules/setting'
  import { format, percentage, timeInChina } from '../metrics'
  import DashboardPanel from './DashboardPanel.vue'
  import DashboardLink from './DashboardLink.vue'

  const props = defineProps<{ data: DashboardData }>()
  const setting = useSettingStore()
  const noticeType = {
    announcement: uiText('公告'),
    update: uiText('更新'),
    warning: uiText('提醒'),
    system: uiText('系统')
  }
  const logView = ref<'logins' | 'operations'>(props.data.operations ? 'operations' : 'logins')
  const isLogin = computed(
    () => (logView.value === 'logins' && !!props.data.logins) || !props.data.operations
  )
  const logs = computed(() => (isLogin.value ? props.data.logins : props.data.operations))
  const total = computed(() => logs.value?.reduce((sum, point) => sum + point.total, 0) || 0)
  const logSeries = computed(() => [
    { name: uiText('成功'), data: logs.value?.map((p) => p.success) ?? [] },
    { name: uiText('失败'), data: logs.value?.map((p) => p.total - p.success) ?? [] }
  ])
  const management = computed(() => {
    const { user, role, menu } = props.data
    return [
      ...(user ? [{ name: uiText('用户'), route: 'User', icon: 'ri:group-line', ...user }] : []),
      ...(role
        ? [{ name: uiText('角色'), route: 'Role', icon: 'ri:shield-user-line', ...role }]
        : []),
      ...(menu
        ? [{ name: uiText('菜单与目录'), route: 'Menus', icon: 'ri:menu-2-line', ...menu }]
        : [])
    ]
  })
</script>
