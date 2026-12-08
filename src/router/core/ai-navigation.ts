import type {
  AppRouteRecord,
  ConversationAccess,
  DialogueTab,
  UsageStatsAccess
} from '@/types/router'

// Project the role-filtered menu for display. The two source entries remain separate grants.
export function knowledgeMenuEntries(group: AppRouteRecord): AppRouteRecord[] {
  const children = group.children || []
  const base = children.find((item) => item.name === 'AiKnowledgeBase')
  const rules = children.find((item) => item.name === 'AiPromptTemplate')
  const scripts = children.find((item) => item.name === 'AiDialogueScript')
  const entries: AppRouteRecord[] = []
  if (base) {
    entries.push({
      ...base,
      path: '/ai/knowledge',
      meta: { ...base.meta, title: '知识库', sort: group.meta.sort }
    })
  }
  const source = rules ?? scripts
  if (source) {
    const dialogueTabs: DialogueTab[] = []
    if (rules) dialogueTabs.push('rules')
    if (scripts) dialogueTabs.push('scripts')
    entries.push({
      ...source,
      name: 'AiDialogueConfig',
      path: '/ai/dialogue-config',
      component: '/ai/dialogue-config',
      meta: {
        ...source.meta,
        title: '对话配置',
        icon: 'ri:chat-settings-line',
        sort: group.meta.sort,
        dialogueTabs
      }
    })
  }
  // Keep any additional entries installed under the original directory at their existing URLs.
  for (const item of children) {
    if (item === base || item === rules || item === scripts || item.name === 'AiKnowledgeTag')
      continue
    entries.push({
      ...item,
      path: /^(\/|https?:\/\/)/.test(item.path) ? item.path : `/ai/knowledge/${item.path}`
    })
  }
  return entries
}

const recordGrants = [
  { name: 'AiConversationRecord', access: 'sessions', path: '/ai/conversation/record' },
  { name: 'AiQaRecord', access: 'turns', path: '/ai/conversation/qa' }
] as const

const statsGrants = [
  { name: 'AiStatsCalls', access: 'calls', path: '/ai/stats/calls' },
  { name: 'AiStatsLatency', access: 'latency', path: '/ai/stats/latency' },
  { name: 'AiStatsErrors', access: 'errors', path: '/ai/stats/errors' },
  { name: 'AiStatsTokenCost', access: 'cost', path: '/ai/stats/token-cost' }
] as const

function additionalGroupEntries(
  children: AppRouteRecord[],
  absorbed: string[],
  parentPath: string
): AppRouteRecord[] {
  return children
    .filter((item) => !absorbed.some((name) => name === item.name))
    .map((item) => ({
      ...item,
      path: /^(\/|https?:\/\/)/.test(item.path) ? item.path : `${parentPath}/${item.path}`
    }))
}

function conversationMenuEntries(group: AppRouteRecord): AppRouteRecord[] {
  const children = group.children || []
  const source = children.find((child) => recordGrants.some((grant) => grant.name === child.name))
  const entries: AppRouteRecord[] = []
  if (source) {
    const conversationAccess = recordGrants
      .filter((grant) => children.some((child) => child.name === grant.name))
      .map((grant) => grant.access)
    entries.push({
      ...source,
      name: 'AiConversationRecords',
      path: '/ai/conversation',
      component: '/ai/conversation/records',
      meta: {
        ...source.meta,
        title: '对话记录',
        icon: 'ri:chat-history-line',
        sort: group.meta.sort,
        conversationAccess
      }
    })
  }
  return entries.concat(
    additionalGroupEntries(
      children,
      ['AiContentReview', ...recordGrants.map((grant) => grant.name)],
      '/ai/conversation'
    )
  )
}

export function conversationRecordRedirects(access: ConversationAccess[] = []) {
  return recordGrants
    .filter((grant) => access.includes(grant.access))
    .map(({ path, name }) => ({ path, name, redirect: { name: 'AiConversationRecords' } }))
}

function statsMenuEntries(group: AppRouteRecord): AppRouteRecord[] {
  const children = group.children || []
  const grants = statsGrants.filter((grant) => children.some((child) => child.name === grant.name))
  const entries = additionalGroupEntries(
    children,
    statsGrants.map((grant) => grant.name),
    '/ai/stats'
  )
  if (grants.length) {
    entries.unshift({
      id: group.id,
      name: 'AiUsageStats',
      path: '/ai/stats',
      component: '/ai/stats',
      meta: {
        ...group.meta,
        title: 'AI 使用统计',
        icon: 'ri:bar-chart-line',
        usageStatsAccess: grants.map((grant) => grant.access)
      }
    })
  }
  return entries
}

export function usageStatsRedirects(access: UsageStatsAccess[] = []) {
  return statsGrants
    .filter((grant) => access.includes(grant.access))
    .map(({ path, name }) => ({ path, name, redirect: { name: 'AiUsageStats' } }))
}

export function aiMenuEntries(
  children: AppRouteRecord[],
  platformModels = false
): AppRouteRecord[] {
  const entries = children.flatMap((item) => {
    if (platformModels && item.name === 'AiModel') {
      const chat = item.children?.find((child) => child.component === '/ai/llm')
      if (chat && !item.children?.some((child) => child.name === 'AiEmbeddingModel')) {
        return [
          {
            ...item,
            children: [
              ...item.children!,
              {
                name: 'AiEmbeddingModel',
                path: '/ai/model/embedding',
                component: '/ai/model/embedding',
                meta: {
                  ...chat.meta,
                  title: '向量模型',
                  icon: 'ri:share-line',
                  keepAlive: false
                }
              }
            ]
          }
        ]
      }
    }
    if (item.name === 'AiKnowledge') return knowledgeMenuEntries(item)
    if (item.name === 'AiConversation') return conversationMenuEntries(item)
    if (item.name === 'AiStats') return statsMenuEntries(item)
    if (item.name !== 'AiDigital') return [item]
    const list = item.children?.find((child) => child.component === '/ai/digital/list')
    return list
      ? [
          {
            ...list,
            path: '/ai/digital/list',
            meta: { ...list.meta, title: '数字人管理', icon: item.meta.icon }
          }
        ]
      : []
  })
  const ordered = [
    'AiModel',
    'AiKnowledgeBase',
    'AiDigitalList',
    'AiDialogueConfig',
    'AiConversationRecords',
    'AiUsageStats'
  ]
    .map((name) => entries.find((item) => item.name === name))
    .filter((entry): entry is AppRouteRecord => entry !== undefined)
  if (ordered.length < 2) return entries
  const [anchor, ...following] = ordered
  const result = entries.filter((entry) => !following.includes(entry))
  result.splice(result.indexOf(anchor) + 1, 0, ...following)
  return result
}
