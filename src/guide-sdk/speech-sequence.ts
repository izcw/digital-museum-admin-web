export const guideSpeechAccept = 'application/x-ndjson; early-audio=1'

// 调试页和设备共用同一套音轨顺序。终稿前只允许播放本轮已审核的首段。
export function createGuideSpeechSequence(turnId: string) {
  let status: string | undefined
  let hasText = false
  let index = 0
  let opening: 'none' | 'playing' | 'replaced' = 'none'
  return {
    text(id: unknown, value: unknown) {
      if (id !== turnId || status !== undefined || typeof value !== 'string')
        throw new Error('本轮文字流无效。')
      hasText = Boolean(value.trim())
    },
    turn(value: string) {
      status = value
    },
    reset(id: unknown) {
      if (id !== turnId || opening !== 'playing') throw new Error('本轮音轨重置无效。')
      opening = 'replaced'
      index = 0
    },
    audio(event: {
      type: string
      turnId?: string
      index: number
      kind?: string
      approved?: boolean
      mime: string
      audio: string
      text?: unknown
    }) {
      const early =
        status === undefined &&
        hasText &&
        opening === 'none' &&
        event.turnId === turnId &&
        event.kind === 'opening' &&
        event.approved === true
      if (
        event.type !== 'audio' ||
        (!early && status !== 'completed') ||
        (event.turnId !== undefined && event.turnId !== turnId) ||
        index >= 3 ||
        event.index !== index ||
        !/^audio\/(mpeg|wav|ogg|mp4)$/.test(event.mime) ||
        typeof event.audio !== 'string' ||
        !event.audio
      )
        throw new Error('收到的分段音频无效或顺序不正确。')
      if (early) opening = 'playing'
      index++
      return typeof event.text === 'string' && event.text.length <= 8000 ? event.text : undefined
    }
  }
}
