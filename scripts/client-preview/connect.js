import { createPlayback } from './play'
import { guideSpeechAccept } from '../../src/guide-sdk/speech-sequence'
import { guidePageVersion, guidePageProtocol } from '../../src/guide-sdk/version'
export { guidePageVersion, guidePageProtocol }
export const guideAccept = guideSpeechAccept + '; openlipsync=1'

// Only the host talks to its authenticated service. The page receives presentation data.
export function mountGuidePage(container, api) {
  if (location.origin === 'null' || new URL(import.meta.url).origin !== location.origin)
    throw Error('数字人页面需要同源托管')
  const frame = document.createElement('iframe')
  frame.title = '数字人交互'
  frame.style.cssText = 'display:block;width:100%;height:100%;border:none'
  const controller = new AbortController()
  const { signal } = controller
  let unsubscribe
  let ready = false
  const post = (type, data) => {
    if (ready && !signal.aborted)
      frame.contentWindow.postMessage({ ...data, type }, location.origin)
  }
  const page = {
    update: (state) => post('museum-guide-preview', state),
    mouth: (packet) => post('museum-guide-mouth-v1', packet),
    readAlong: (range) => post('museum-guide-readalong', range),
    volume: (level) => post('museum-guide-volume', { level }),
    saveReplay: (turnId) => post('museum-replay-save', { turnId })
  }
  const playback = createPlayback(page, api)
  page.play = (response, state, startedAt) => {
    signal.throwIfAborted()
    return playback.play(response, state, startedAt)
  }
  page.stop = playback.stop
  function destroy() {
    if (signal.aborted) return
    controller.abort()
    playback.stop()
    clearTimeout(timer)
    frame.remove()
    unsubscribe?.()
  }
  function fail(error) {
    destroy()
    api.error(error)
  }
  const timer = setTimeout(() => fail(Error('数字人页面启动超时')), 15000)
  window.addEventListener(
    'message',
    async (event) => {
      if (event.source !== frame.contentWindow || event.origin !== location.origin) return
      const data = event.data
      if (data?.type === 'museum-guide-preview-ready') {
        if (data.protocol !== guidePageProtocol || data.version !== guidePageVersion)
          return fail(Error('数字人页面版本不一致'))
        clearTimeout(timer)
        try {
          playback.stop()
          unsubscribe?.()
          ready = true
          unsubscribe = api.connect(page, signal)
        } catch (error) {
          fail(error)
        }
        return
      }
      if (!ready) return
      if (
        ['museum-openlipsync-status', 'museum-openlipsync-meter', 'museum-mouth-painted'].includes(
          data?.type
        )
      ) {
        api.metrics?.(data)
        return
      }
      if (data?.type !== 'museum-guide-preview-action') return
      const { requestId } = data
      try {
        await api.action(data, signal)
        if (requestId) post('museum-guide-action-result', { requestId, ok: true })
      } catch (error) {
        if (signal.aborted) return
        if (requestId)
          post('museum-guide-action-result', {
            requestId,
            ok: false,
            message: '操作未完成，请重试'
          })
        else api.error(error)
      }
    },
    { signal }
  )
  frame.src = new URL('./index.html?device=1&version=' + guidePageVersion, import.meta.url).href
  container.append(frame)
  return { destroy, version: guidePageVersion }
}
