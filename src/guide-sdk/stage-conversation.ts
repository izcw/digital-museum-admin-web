import type { AnswerContentBlock, AnswerTextSegment } from '@kiosk/features/digital-human/types'

export type MotionGroup = 'idle' | 'listening' | 'speaking'
export interface StageGuide {
  id?: string
  name: string
  avatar: string
  video?: string
  motion?: Partial<Record<MotionGroup, string[]>>
}

export interface StageConversation {
  feedback?(turnId: string, text: string, comment: string): Promise<void>
}

export interface StageEvidence {
  document?: string
  knowledgeBase?: string
  answerQuote?: string
  excerpt?: string
  cited?: boolean
}

/** Only underline original answer text explicitly linked to a cited document. */
export function citedAnswer(
  text: string,
  evidence: readonly StageEvidence[] = []
): AnswerContentBlock[] {
  if (!text) return []
  const ranges = evidence.flatMap((item) => {
    const quote = item.answerQuote?.trim()
    const title = [item.knowledgeBase, item.document].filter(Boolean).join(' · ')
    const start = quote ? text.indexOf(quote) : -1
    return item.cited && quote && title && start >= 0
      ? [
          {
            start,
            end: start + quote.length,
            source: [title, item.excerpt].filter(Boolean).join('\n')
          }
        ]
      : []
  })
  const boundaries = [
    ...new Set([0, text.length, ...ranges.flatMap((r) => [r.start, r.end])])
  ].sort((a, b) => a - b)
  const content: AnswerTextSegment[] = []
  for (let i = 1; i < boundaries.length; i++) {
    const start = boundaries[i - 1],
      end = boundaries[i]
    const sources = ranges.filter((r) => r.start <= start && end <= r.end).map((r) => r.source)
    const source = [...new Set(sources)].join('\n\n')
    const part = text.slice(start, end)
    content.push(source ? { text: part, marks: ['underline'], source } : { text: part })
  }
  return [{ type: 'text', content }]
}
