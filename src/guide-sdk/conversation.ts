import { createGuideSpeechSequence, guideSpeechAccept } from './speech-sequence.js'
export class GuideStreamError extends Error {}
export interface GuideEvents<T, Cue, Lip> {
  lips?(segment: number, packet: Lip): void
  motionPlan?(cues: Cue[]): void
  text(text: string, question?: string): void
  turn(turn: T): void
  audio(index: number, mime: string, bytes: ArrayBuffer, text?: string, packet?: boolean): void
  resetAudio(): void
}
export function guideRequest(payload: FormData | object, lipSync: boolean, signal: AbortSignal) {
  const multipart = payload instanceof FormData
  return {
    method: 'POST',
    headers: {
      Accept:
        guideSpeechAccept +
        '; gesture-plan=1; gesture-groups=1; gesture-direction=1' +
        (lipSync ? '; openlipsync=1' : ''),
      ...(!multipart && { 'Content-Type': 'application/json' })
    },
    body: multipart ? payload : JSON.stringify(payload),
    signal: AbortSignal.any([signal, AbortSignal.timeout(300000)])
  }
}
// 宿主只负责鉴权及网络传输。所有模式共享同一请求、事件顺序与终态校验。
export async function submitGuideTurn<
  T extends { turnId: string; sessionId: string; status: string },
  Cue,
  Lip
>(
  request: { turnId: string; sessionId: string },
  audio: File | undefined,
  asrAudio: File | undefined,
  send: (payload: FormData | object) => Promise<Response>,
  handlers: GuideEvents<T, Cue, Lip>
) {
  const encoded = JSON.stringify(request)
  let payload: FormData | object = { request }
  if (audio || new Blob([encoded]).size > 80 * 1024) {
    const form = new FormData()
    form.set('request', encoded)
    if (audio) form.set('audio', audio, audio.name)
    if (asrAudio) form.set('asrAudio', asrAudio, asrAudio.name)
    payload = form
  }
  const response = await send(payload)
  const streamed = !!response.headers.get('content-type')?.includes('application/x-ndjson')
  const turn: T = streamed
    ? await readGuideStream(response, request.turnId, request.sessionId, handlers)
    : await response.json()
  if (turn?.turnId !== request.turnId || turn.sessionId !== request.sessionId)
    throw new Error('问答记录不匹配。')
  return { turn, streamed }
}
export async function readGuideStream<
  T extends { turnId: string; sessionId: string; status: string },
  Cue,
  Lip
>(
  response: Response,
  id: string,
  sessionId: string | undefined,
  handlers: GuideEvents<T, Cue, Lip>,
  signal?: AbortSignal
): Promise<T> {
  if (!response.body) throw new Error('服务端未返回问答流。')
  const reader = response.body.getReader(),
    decoder = new TextDecoder()
  const abort = () => void reader.cancel().catch(() => undefined)
  signal?.addEventListener('abort', abort, { once: true })
  const fragments: string[] = []
  const sequence = createGuideSpeechSequence(id)
  let length = 0
  let done: T | undefined
  function dispatch(line: string) {
    signal?.throwIfAborted()
    if (!line.trim()) return
    const e = JSON.parse(line)
    if (done) throw new Error('问答结束后收到多余数据。')
    if (e.type === 'error')
      throw new GuideStreamError(
        typeof e.message === 'string' ? e.message.slice(0, 500) : '问答中断。'
      )
    if (e.type === 'openlipsync') {
      if (
        e.turnId === id &&
        Number.isInteger(e.segment) &&
        e.segment >= 0 &&
        e.segment < 3 &&
        e.packet &&
        typeof e.packet === 'object' &&
        line.length <= 2_000_000
      )
        handlers.lips?.(e.segment, e.packet)
      return
    }
    if (e.type === 'motion-plan') {
      if (
        e.turnId !== id ||
        !Array.isArray(e.cues) ||
        e.cues.length > 400 ||
        !e.cues.every(
          (cue: { start?: number; group?: string }) =>
            cue &&
            Number.isSafeInteger(cue.start) &&
            Number(cue.start) >= 0 &&
            [
              'idle',
              'speaking',
              'greeting',
              'pointing',
              'pointingLeft',
              'pointingRight',
              'emphasis',
              'farewell'
            ].includes(String(cue.group))
        )
      )
        throw new Error('动作计划无效。')
      handlers.motionPlan?.(e.cues)
      return
    }
    if (e.type === 'text') {
      sequence.text(e.turnId, e.text)
      handlers.text(e.text, typeof e.question === 'string' ? e.question : undefined)
      return
    }
    if (e.type === 'audio-reset') {
      sequence.reset(e.turnId)
      handlers.resetAudio()
      return
    }
    if (
      (e.type === 'turn' || e.type === 'done') &&
      e.turn?.turnId === id &&
      (!sessionId || e.turn.sessionId === sessionId)
    ) {
      sequence.turn(e.turn.status)
      if (e.type === 'done') done = e.turn
      else handlers.turn(e.turn)
      return
    }
    const packet = e.type === 'opening-packet'
    const text = packet ? sequence.packet(e) : sequence.audio(e)
    const bytes = Uint8Array.from(atob(e.audio), (ch) => ch.charCodeAt(0))
    if (!bytes.byteLength) throw new Error('分段音频为空。')
    handlers.audio(e.index, e.mime, bytes.buffer, text, packet)
  }
  try {
    while (true) {
      const chunk = await reader.read(),
        parts = decoder.decode(chunk.value, { stream: !chunk.done }).split('\n')
      for (const [i, piece] of parts.entries()) {
        length += piece.length
        if (length > 24 * 1024 * 1024) throw new Error('问答数据超过限制。')
        if (piece) fragments.push(piece)
        if (i < parts.length - 1 || chunk.done) {
          dispatch(fragments.join(''))
          fragments.length = 0
          length = 0
        }
      }
      if (chunk.done) break
    }
    signal?.throwIfAborted()
    if (!done) throw new Error('问答连接提前结束，可重新读取本轮。')
    return done
  } finally {
    signal?.removeEventListener('abort', abort)
    await reader.cancel().catch(() => undefined)
    reader.releaseLock()
  }
}
