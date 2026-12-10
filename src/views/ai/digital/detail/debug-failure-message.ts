import definitions from '../../dialogue-config/error-scripts.json'

export interface DebugErrorScript {
  event: string
  scope: string
  digitalId?: string | number
  content: string
  translations?: Record<string, string>
}

const byMessage = new Map(
  definitions.flatMap((item) => item.matches.map((message) => [message, item] as const))
)

export function resolveDebugFailure(
  message: string | undefined | null,
  scripts: DebugErrorScript[],
  guideId: string,
  locale: string
) {
  if (!message) return undefined
  const match = /^(?:对话服务|模型服务|MiniMax 音色服务)返回 HTTP (\d{3})。$/.exec(message)
  const key = match ? 'HTTP ' + (match[1].startsWith('5') ? '5xx' : match[1]) : message
  const definition = byMessage.get(key)
  if (!definition) return undefined
  const row =
    scripts.find(
      (r) => r.event === definition.key && r.scope === 'digital' && String(r.digitalId) === guideId
    ) ?? scripts.find((r) => r.event === definition.key && r.scope === 'global')
  const language = /yue|zh-hk|粤|粵/i.test(locale)
    ? 'yue'
    : /^en|英语|英文/i.test(locale)
      ? 'en'
      : 'zh'
  return (
    row?.translations?.[language]?.trim() || row?.content || definition.label + '，请联系管理员。'
  )
}
