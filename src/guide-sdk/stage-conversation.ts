import type { AnswerContentBlock, AnswerTextSegment } from '@kiosk/features/digital-human/types'

export type MotionGroup =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'greeting'
  | 'pointingLeft'
  | 'pointingRight'
  | 'pointing'
  | 'emphasis'
  | 'farewell'
export interface StageGuide {
  id?: string
  name: string
  avatar: string
  video?: string
  motionPeaks?: Record<string, (number | null)[]>
  motion?: Partial<Record<MotionGroup, string[]>>
}

export interface StageConversation {
  feedback?(turnId: string, text: string, comment: string): Promise<void>
}

export type { StageEvidence } from './answer-citations'
import { citationLabel, citationSegments, type StageEvidence } from './answer-citations'

function mediaBreak(text: string, item: StageEvidence) {
  const anchor = [item.answerQuote, item.document, item.knowledgeBase]
    .map((part) => part?.trim())
    .find((part) => part && text.includes(part))
  if (!anchor) return text.length
  const end = text.indexOf(anchor) + anchor.length
  const rest = text.slice(end)
  if (text.includes('\n')) {
    const paragraph = rest.match(/^[^\n]*\n+/)
    return paragraph ? end + paragraph[0].length : text.length
  }
  const tail = /[。！？!?.”’」』）)]$/.test(anchor)
    ? ''
    : rest.match(/^.*?(?:[。！？!?]|\.(?=\s|$))/)?.[0]
  if (tail === undefined) return text.length
  const boundary = end + tail.length
  return boundary + (text.slice(boundary).match(/^[”’」』）)\s]*/)?.[0].length ?? 0)
}

/** Only underline original answer text explicitly linked to a cited document. */
export function citedAnswer(
  text: string,
  evidence: readonly StageEvidence[] = [],
  mediaUrl: (path: string) => string = (path) => path
): AnswerContentBlock[] {
  if (!text) return []
  const content: AnswerTextSegment[] = citationSegments(text, evidence).map((segment) =>
    segment.source ? { ...segment, marks: ['underline'] } : segment
  )
  const insertions = new Map<number, AnswerContentBlock[]>()
  const shown = new Set<string>()
  const imageSources = new Set<string>()
  for (const item of evidence) {
    if (!item.cited) continue
    const source = citationLabel(item)
    const position = mediaBreak(text, item)
    for (const media of item.media || []) {
      if (shown.has(media.src) || shown.size >= 6) continue
      if (
        !/^\/(?:guide-runtime\/assets\/[a-f0-9]{64}|collections\/published\/[^/?#]+\/assets\/(?:gallery|introduction)\/[^/?#]+)$/.test(
          media.src
        )
      )
        continue
      if (media.type === 'image') {
        if (imageSources.size >= 2 || imageSources.has(source)) continue
        imageSources.add(source)
      }
      const src = mediaUrl(media.src)
      shown.add(media.src)
      const group = insertions.get(position) ?? []
      group.push(
        media.type === 'video'
          ? { type: 'video', src, title: media.title, source }
          : { type: 'image', src, alt: media.title, source }
      )
      insertions.set(position, group)
    }
  }
  if (!insertions.size) return [{ type: 'text', content }]
  const blocks: AnswerContentBlock[] = []
  let from = 0
  for (const end of [...new Set([...insertions.keys(), text.length])].sort((a, b) => a - b)) {
    let offset = 0
    const paragraph = content.flatMap((segment) => {
      const start = offset
      offset += segment.text.length
      if (offset <= from || start >= end) return []
      return [{ ...segment, text: segment.text.slice(Math.max(0, from - start), end - start) }]
    })
    if (paragraph.length) blocks.push({ type: 'text', content: paragraph })
    blocks.push(...(insertions.get(end) || []))
    from = end
  }
  return blocks
}
