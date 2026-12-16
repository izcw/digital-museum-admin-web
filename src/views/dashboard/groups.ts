import type { DashboardData } from '@/api/dashboard'

const plannedIndicators = [
  {
    route: 'SchoolStats',
    title: '学校教学',
    metrics: '活跃班级 · 参与人次 · 课时',
    icon: 'ri:graduation-cap-line'
  },
  {
    route: 'Media',
    title: '央博知识库',
    metrics: '资源收录量 · 检索命中率',
    icon: 'ri:book-2-line'
  },
  {
    route: 'ContentTopic',
    title: '主题片段',
    metrics: '播放次数 · 完播率 · 热门片段',
    icon: 'ri:film-line'
  },
  {
    route: 'ContentHistory',
    title: '历史主题',
    metrics: '参观人次 · 平均停留时长',
    icon: 'ri:ancient-pavilion-line'
  },
  {
    route: 'ContentQuestionBank',
    title: '题库练习',
    metrics: '作答人次 · 正确率 · 高频错题',
    icon: 'ri:question-answer-line'
  },
  {
    route: 'DeviceMonitor',
    title: '打印与奖励',
    metrics: '打印完成率 · 发放量 · 库存',
    icon: 'ri:gift-line'
  }
]

export function availablePlans(hasRoute: (name: string) => boolean) {
  return plannedIndicators.filter((item) => hasRoute(item.route))
}

// The API already applies school and menu permissions. Only offer groups with visible panels.
export function dashboardGroups(d: DashboardData, hasPlans: boolean) {
  const { activity } = d
  const hasAiResources = d.knowledge || d.rules || d.scripts || d.index || d.models?.length
  const groups = [
    {
      name: 'ai',
      label: 'AI 问答',
      brief: '问答',
      visible:
        activity?.guides || d.guides || activity?.outcomes || activity?.cost || activity?.latency
    },
    {
      name: 'devices',
      label: '设备运维',
      brief: '设备',
      visible:
        d.load || d.releases || d.alerts || (!d.devices && (d.types || d.tags || d.identities))
    },
    {
      name: 'resources',
      label: hasAiResources ? '内容与模型' : '内容管理',
      brief: '资源',
      visible: d.collections || hasAiResources
    },
    {
      name: 'schools',
      label: '学校与服务',
      brief: '学校',
      visible: d.schools || d.admins || d.devices?.reporting?.length || hasPlans
    },
    {
      name: 'system',
      label: '系统与通知',
      brief: '系统',
      visible: d.logins || d.operations || d.user || d.role || d.menu || d.notices || d.personal
    }
  ] as const
  return groups
    .filter((group) => !!group.visible)
    .map(({ name, label, brief }) => ({ name, label, brief }))
}

type Groups = ReturnType<typeof dashboardGroups>
export type DashboardFilter = 'all' | Groups[number]['name']

export function resolveFilter(groups: Groups, selected: DashboardFilter = 'all'): DashboardFilter {
  return groups.length > 1 && groups.some((g) => g.name === selected) ? selected : 'all'
}
