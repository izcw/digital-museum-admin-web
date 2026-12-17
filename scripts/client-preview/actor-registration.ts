import { parseTrack, type Track } from 'openlipsync-browser'

const base = new URL(import.meta.env.MODE === 'kiosk' ? './digital-human/openlipsync/' : '../digital-human/openlipsync/', location.href)
export const materials = new URL('profile.json', base)

interface Registration {
  width: number
  height: number
  motion: Track
}
type Entry = { width: number; height: number; track: string }

async function json(url: URL, signal: AbortSignal, method = 'GET') {
  const response = await fetch(url, { method, signal, credentials: 'include' })
  if (!response.ok) throw Error('无法读取动作标定')
  return response.json()
}

function wait(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel)
      resolve()
    }, 1500)
    function cancel() {
      clearTimeout(timer)
      reject(signal.reason)
    }
    signal.addEventListener('abort', cancel, { once: true })
  })
}

export function registrations(signal: AbortSignal, mediaBase: string) {
  let manifest: Promise<Record<string, Entry>> | undefined
  const cache = new Map<string, Promise<Registration>>()
  async function load(src: string): Promise<Registration> {
    const url = new URL(src, location.href)
    if (url.protocol === 'museum-asset:' && url.host === 'guides') {
      if (/^\/[a-f0-9]{64}$/.test(url.pathname)) {
        const raw = await json(new URL(url.pathname.slice(1) + '.json', base), signal)
        return {width:raw.width, height:raw.height, motion:parseTrack(raw)}
      }
      throw Error('未标定的动作视频')
    }
    const asset = url.pathname.match(/\/guide-runtime\/assets\/([a-f0-9]{64})$/)
    if (asset) {
      const endpoint = new URL(
        'guide-runtime/assets/' + asset[1] + '/mouth-track?openlipsync=1',
        mediaBase
      )
      for (let i = 0; i < 200; i++) {
        signal.throwIfAborted()
        const result = await json(endpoint, signal, i ? 'GET' : 'POST')
        // POST schedules work and returns status only. GET carries the actual track.
        if (!i && result.status === 'ready' && !result.track) continue
        if (result.status === 'ready') {
          const { width, height } = result.track
          return { width, height, motion: parseTrack(result.track) }
        }
        if (result.status !== 'processing') break
        await wait(signal)
      }
      throw Error('请在动作页重新识别口型')
    }
    if (url.origin !== location.origin) throw Error('未标定的人物素材')
    const action = url.pathname.split('/digital-human/actions/preview/')[1]
    if (!action) throw Error('未标定的动作视频')
    manifest ??= json(new URL('actions.json', base), signal)
    const file = (await manifest)[action]
    if (!file) throw Error('未知动作')
    const motion = parseTrack(await json(new URL(file.track, base), signal))
    return { width: file.width, height: file.height, motion }
  }
  return (src: string) => {
    const prior = cache.get(src)
    if (prior) return prior
    const current = load(src)
    cache.set(src, current)
    void current.catch(() => cache.delete(src))
    return current
  }
}
