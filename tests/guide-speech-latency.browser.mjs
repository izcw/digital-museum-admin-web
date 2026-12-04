// Installed in both same-origin documents before the application mounts. Use the
// trusted release event and the browser's playback clock, including ASR finalization.
export function measureSpeechRelease() {
  const now = () => performance.timeOrigin + performance.now()
  if (window === window.top) {
    const metrics = (window.speechReleaseMetrics = { visible: [], wire: [], stalls: [] })
    for (const event of ['canplay', 'playing', 'waiting', 'ended']) {
      document.addEventListener(
        event,
        ({ target }) => {
          if (metrics.release && target.matches?.('audio[aria-label="回答语音"]')) {
            if (event === 'waiting' && metrics.playing && !metrics.ended) metrics.stalls.push(now())
            metrics[event] ??= now()
          }
        },
        true
      )
    }
    const fetchOriginal = window.fetch
    window.fetch = async function (...args) {
      const recording =
        metrics.release &&
        String(args[0]).split('?')[0].endsWith('/ai-debug/turns') &&
        args[1]?.method?.toUpperCase() === 'POST'
      if (recording) metrics.post = now()
      const response = await fetchOriginal.apply(this, args)
      if (recording && response.headers.get('content-type')?.includes('ndjson')) {
        const drain = async () => {
          const reader = response.clone().body.pipeThrough(new TextDecoderStream()).getReader()
          let tail = ''
          for (;;) {
            const { value, done } = await reader.read()
            if (done) break
            const lines = (tail + value).split('\n')
            tail = lines.pop()
            for (const line of lines) {
              if (!line.trim()) continue
              const event = JSON.parse(line)
              metrics.wire.push({ type: event.type, length: event.text?.length, time: now() })
            }
          }
        }
        void drain().catch(() => {})
      }
      return response
    }
    const Socket = window.WebSocket
    window.WebSocket = class extends Socket {
      constructor(...args) {
        super(...args)
        if (String(args[0]).includes('/ai-debug/live-asr'))
          this.addEventListener('message', ({ data }) => {
            if (typeof data === 'string' && JSON.parse(data).type === 'final')
              metrics.asrFinal = now()
          })
      }
    }
  }
}

// Bind to the active preview after the public PCM has finished and while the
// real pointer is still held. The preview may reload during initial mount.
export function armSpeechRelease() {
  const now = () => performance.timeOrigin + performance.now()
  const metrics = window.speechReleaseMetrics
  const screen = document.querySelector('iframe').contentWindow
  function released(event) {
    if (!event.isTrusted || metrics.release) return
    metrics.release = performance.timeOrigin + event.timeStamp
    let last = ''
    const sample = () => {
      const target = screen.document.querySelector('.transcript-panel__answer .answer-rich-text')
      const text = target?.innerText?.trim()
      if (
        text &&
        text !== last &&
        target.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
      ) {
        // Exclude placeholders afterwards by comparing these exact visible prefixes with the final answer.
        const box = target.getBoundingClientRect()
        if (
          box.width > 0 &&
          box.height > 0 &&
          box.bottom > 0 &&
          box.top < screen.innerHeight &&
          box.right > 0 &&
          box.left < screen.innerWidth
        ) {
          metrics.visible.push({ time: now(), text })
          last = text
        }
      }
      if (now() - metrics.release < 90000) requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  }
  // The event timestamp belongs to the document that receives the pointer.
  screen.addEventListener(
    'pointerup',
    (event) =>
      released({
        isTrusted: event.isTrusted,
        timeStamp: event.timeStamp + screen.performance.timeOrigin - performance.timeOrigin
      }),
    { once: true, capture: true }
  )
  window.addEventListener('pointerup', released, { once: true, capture: true })
}
