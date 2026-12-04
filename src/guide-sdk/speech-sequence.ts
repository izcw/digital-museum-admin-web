export const guideSpeechAccept = 'application/x-ndjson; early-audio=1; opening-packets=1'

// 调试页和设备共用同一套音轨顺序。终稿前只允许播放本轮已审核的首段。
export function createGuideSpeechSequence(turnId: string) {
  let status: string | undefined
  let visible = ''
  let packetText = ''
  let openingText = ''
  let index = 0
  let opening: 'none' | 'playing' | 'replaced' = 'none'
  return {
    text(id: unknown, value: unknown) {
      if (id !== turnId || status !== undefined || typeof value !== 'string')
        throw new Error('本轮文字流无效。')
      visible = value
    },
    turn(value: string) {
      status = value
    },
    reset(id: unknown) {
      if (id !== turnId || (opening !== 'playing' && !packetText))
        throw new Error('本轮音轨重置无效。')
      packetText = ''
      opening = 'replaced'
      index = 0
    },
    packet(event: {
      turnId?: string
      approved?: boolean
      text?: unknown
      index?: number
      mime?: string
      audio?: string
    }) {
      if (
        event.turnId !== turnId ||
        event.approved !== true ||
        index !== 0 ||
        opening !== 'none' ||
        (status !== undefined && status !== 'completed') ||
        event.index !== 0 ||
        event.mime !== 'audio/mpeg' ||
        typeof event.text !== 'string' ||
        !event.text ||
        !visible.startsWith(event.text) ||
        (packetText && event.text !== packetText) ||
        !event.audio
      )
        throw new Error('首段语音分片与当前回答不匹配。')
      packetText = event.text
      return packetText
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
      const bridge =
        status === undefined &&
        index === 1 &&
        opening === 'playing' &&
        event.turnId === turnId &&
        event.approved === true &&
        event.kind === 'bridge' &&
        typeof event.text === 'string' &&
        !!event.text &&
        !!openingText &&
        visible.startsWith(openingText + event.text)
      const early =
        status === undefined &&
        Boolean(visible.trim()) &&
        opening === 'none' &&
        event.turnId === turnId &&
        event.kind === 'opening' &&
        event.approved === true
      if (
        event.type !== 'audio' ||
        (index === 0 && packetText && packetText !== event.text) ||
        (!early && !bridge && status !== 'completed') ||
        (event.turnId !== undefined && event.turnId !== turnId) ||
        index >= 3 ||
        event.index !== index ||
        !/^audio\/(mpeg|wav|ogg|mp4)$/.test(event.mime) ||
        typeof event.audio !== 'string' ||
        !event.audio
      )
        throw new Error('收到的分段音频无效或顺序不正确。')
      if (early) {
        opening = 'playing'
        openingText = typeof event.text === 'string' ? event.text : ''
      }
      index++
      return typeof event.text === 'string' && event.text.length <= 8000 ? event.text : undefined
    }
  }
}
