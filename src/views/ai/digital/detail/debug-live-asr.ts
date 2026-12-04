import type { DebugRequest } from '@/api/guide-debug'

type LiveOptions = Pick<
  DebugRequest,
  'sessionId' | 'turnId' | 'chatModel' | 'chatEndpoint' | 'chatCredential'
>
interface LiveResult {
  text: string
  receipt: string
}
export function openDebugAsr(
  options: LiveOptions,
  onCaption: (text: string) => void,
  onUnavailable: (reason: string) => void
) {
  const api = new URL(import.meta.env.VITE_AUTH_API_URL || '/', location.origin)
  api.pathname = api.pathname.replace(/\/$/, '') + '/ai-debug/live-asr'
  api.protocol = api.protocol === 'https:' ? 'wss:' : 'ws:'
  const socket = new WebSocket(api)
  let resolveResult!: (result: LiveResult | undefined) => void
  const result = new Promise<LiveResult | undefined>((resolve) => {
    resolveResult = resolve
  })
  let ended = false,
    stopping = false,
    finishSent = false
  let blocks: Int16Array[] = [],
    count = 0
  let timer = window.setTimeout(() => fail('实时转写连接超时'), 8000)
  function settle(value?: LiveResult) {
    if (ended) return
    ended = true
    clearTimeout(timer)
    blocks = []
    count = 0
    resolveResult(value)
    if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)
      socket.close()
  }
  function fail(message: string) {
    if (ended) return
    settle()
    onUnavailable(message)
  }
  function drain(force = false) {
    if (ended || socket.readyState !== WebSocket.OPEN || (!force && count < 1600)) return
    const pcm = new Int16Array(Math.min(count, 16000))
    let offset = 0
    while (offset < pcm.length) {
      const block = blocks[0]
      const size = Math.min(block.length, pcm.length - offset)
      pcm.set(block.subarray(0, size), offset)
      offset += size
      if (size === block.length) blocks.shift()
      else blocks[0] = block.subarray(size)
    }
    if (pcm.length) {
      count -= pcm.length
      if (socket.bufferedAmount > 262144) return fail('转写连接较慢')
      socket.send(pcm.buffer)
      if (count >= 1600 || (force && count > 0)) drain(force)
    }
    if (stopping && !count && !finishSent && !ended) {
      finishSent = true
      socket.send(JSON.stringify({ type: 'finish' }))
    }
  }
  socket.onopen = () => {
    if (ended) return
    socket.send(JSON.stringify({ type: 'start', ...options }))
    drain(stopping)
  }
  socket.onmessage = ({ data }) => {
    if (ended) return
    try {
      const event = JSON.parse(data)
      if (event.type === 'ready') {
        if (!stopping) clearTimeout(timer)
      } else if (event.type === 'caption' && typeof event.text === 'string') onCaption(event.text)
      else if (
        event.type === 'final' &&
        typeof event.text === 'string' &&
        typeof event.receipt === 'string' &&
        event.receipt
      ) {
        onCaption(event.text)
        settle({ text: event.text, receipt: event.receipt })
      } else if (event.type === 'error')
        fail(typeof event.message === 'string' ? event.message : '实时转写暂不可用')
    } catch {
      fail('实时转写返回了无效数据')
    }
  }
  socket.onerror = () => fail('实时转写连接失败')
  socket.onclose = () => fail('实时转写连接中断')
  return {
    write(pcm: Int16Array) {
      if (ended || stopping) return
      blocks.push(pcm)
      count += pcm.length
      drain()
    },
    finish() {
      if (!ended && !stopping) {
        stopping = true
        clearTimeout(timer)
        // The gateway gives the recognizer 20 seconds to finalize after the last PCM packet.
        timer = window.setTimeout(() => fail('实时转写未及时返回终稿'), 25000)
        drain(true)
      }
      return result
    },
    cancel() {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'cancel' }))
      settle()
    }
  }
}
