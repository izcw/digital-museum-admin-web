import { createGuideId } from './guide-uuid'
import { apiServerRequest } from '@/api/auth'
import { ownsLegacyGuideData, readGuideDraft, writeGuideDraft } from '@/api/guide-drafts'
import { isAxiosError } from 'axios'

export interface ActionVideo {
  id: string
  name: string
  description?: string
  direction?: 'left' | 'right'
  peakSeconds?: number
  revision?: string
  fileName?: string
  source: File | string
}

export function actionVideoUrl(video: ActionVideo): string {
  return typeof video.source === 'string'
    ? video.source.startsWith('/')
      ? video.source
      : import.meta.env.BASE_URL + video.source
    : URL.createObjectURL(video.source)
}

export interface ActionGroup {
  id: string
  name: string
  description: string
  videos: ActionVideo[]
  phase?: ActionPhase | 'manual'
  builtin?: boolean
}

export const actionPhases = {
  idle: ['自然待机', '等待提问时，面向观众自然站立。'],
  listening: ['倾听提问', '录音期间，注视观众，保持倾听姿态。'],
  thinking: ['思考准备', '提问结束、准备回答时，短暂停顿或略微凝神。'],
  speaking: ['常规讲解', '连续叙述或说明背景时，配合平缓手势。'],
  greeting: ['开场问候', '致意或自我介绍时，轻抬手向观众问好。'],
  pointing: ['展品指引', '引导观察展品细节时，转向目标并伸手示意。'],
  emphasis: ['强调要点', '解释关键区别或列举要点时，用收束的手势强调。'],
  farewell: ['收尾致谢', '结束讲解、致谢或道别时，点头示意并收回手势。']
} as const
type ActionPhase = keyof typeof actionPhases
export function actionPhase(group: ActionGroup): ActionPhase | undefined {
  if (group.builtin === false || group.phase === 'manual') return undefined
  if (group.phase && Object.hasOwn(actionPhases, group.phase)) return group.phase
  if (group.id === 'idle' || /待机|呼吸/.test(group.name)) return 'idle'
  if (group.id === 'listening' || /聆听|倾听|录音/.test(group.name)) return 'listening'
  if (group.id === 'thinking' || /思考|准备回答/.test(group.name)) return 'thinking'
  if (group.id === 'speaking' || /讲解|讲述|回答|播报/.test(group.name)) return 'speaking'
}
function clipGroup(group: ActionGroup, video: ActionVideo) {
  const phase = actionPhase(group)
  if (phase === 'pointing' && video.direction)
    return video.direction === 'left' ? 'pointingLeft' : 'pointingRight'
  return phase
}
export function actionPeaks(groups: ActionGroup[]) {
  const peaks: Record<string, (number | null)[]> = {}
  for (const group of groups)
    for (const video of group.videos) {
      const key = clipGroup(group, video)
      if (key) (peaks[key] ??= []).push(video.peakSeconds ?? null)
    }
  return peaks
}
export async function actionPlaylist(
  groups: ActionGroup[],
  resolve: (video: ActionVideo) => Promise<string> | string
) {
  const motion: Record<ActionPhase | 'pointingLeft' | 'pointingRight', string[]> = {
    idle: [],
    listening: [],
    thinking: [],
    speaking: [],
    greeting: [],
    pointing: [],
    pointingLeft: [],
    pointingRight: [],
    emphasis: [],
    farewell: []
  }
  for (const group of groups) {
    const phase = actionPhase(group)
    if (!phase) continue
    for (const video of group.videos) motion[clipGroup(group, video)!].push(await resolve(video))
  }
  return motion
}

const ayangGuideId = 'zhi-jin'
const ayangIdle: ActionVideo = {
  id: 'a-yang-idle-01',
  name: '自然站立',
  description: '双手自然垂在身侧，双肩放松，嘴唇轻合，目光平视前方。',
  source: 'digital-human/actions/a-yang-idle-01.webm'
}

const ayangExplain: ActionVideo = {
  id: 'a-yang-explain-01',
  name: '抬手讲解',
  description:
    '固定全身镜头。阿央以参考图中的站姿面向观众，双手自然垂在身侧，嘴唇全程轻合。她的视线先落向右前方，右肩随上身微微转向同一侧，右肘自然弯曲，带动前臂抬至腰胸之间。掌心斜向上，手指自然舒展，短暂停留，像在向观众介绍一件展品。随后右手缓缓落回身侧，上身和视线随之回正。双脚始终停在原位。动作平稳收住，最后一帧的头部朝向、肩线、双手位置和站姿与第一帧一致。',
  source: 'digital-human/actions/a-yang-explain-01.webm'
}

function initialGroups(guideId: string): ActionGroup[] {
  const videos =
    guideId === 'li-qingzhao'
      ? ['01', '02'].map((number) => ({
          id: 'idle-' + number,
          name: '呼吸待机 ' + number,
          source: 'digital-human/actions/li-qingzhao-idle-' + number + '.webm'
        }))
      : guideId === ayangGuideId
        ? [{ ...ayangIdle }]
        : []
  return [
    {
      id: 'idle',
      name: '自然待机组',
      description:
        guideId === ayangGuideId
          ? '阿央面向观众，神情平和，保持站姿，等待观众提问。'
          : actionPhases.idle[1],
      videos
    }
  ]
}

function withBaseGroups(groups: ActionGroup[]): ActionGroup[] {
  const base: ActionGroup[] = (Object.keys(actionPhases) as ActionPhase[]).map((phase) => {
    const existing =
      groups.find((g) => g.builtin && actionPhase(g) === phase) ??
      groups.find((g) => actionPhase(g) === phase)
    if (existing) {
      existing.phase = phase
      existing.builtin = true
      return existing
    }
    const [title, description] = actionPhases[phase]
    return {
      id: groups.some((g) => g.id === phase) ? createGuideId() : phase,
      name: title + '组',
      phase,
      description,
      videos: [],
      builtin: true
    }
  })
  return [...base, ...groups.filter((g) => !base.includes(g))]
}

// IndexedDB is read only during migration. New uploads live on the API server.
function legacyActionGroups(guideId: string): Promise<ActionGroup[] | undefined> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('museum-guide-actions', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('guides')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction('guides')
      const store = tx.objectStore('guides')
      const request = store.get(guideId)
      const idleSeed = store.getKey(['seed', guideId, ayangIdle.id])
      const speakingSeed = store.getKey(['seed', guideId, ayangExplain.id])
      tx.onabort = () => {
        db.close()
        reject(tx.error)
      }
      tx.oncomplete = () => {
        db.close()
        if (!request.result) return resolve(undefined)
        const groups = withBaseGroups(request.result)
        if (guideId === ayangGuideId) {
          for (const video of groups.flatMap((group) => group.videos)) {
            if (
              video.id === ayangIdle.id &&
              video.source === 'digital-human/actions/a-yang-idle-01.mp4'
            )
              video.source = ayangIdle.source
          }
          for (const [seed, clip, phase] of [
            [idleSeed, ayangIdle, 'idle'],
            [speakingSeed, ayangExplain, 'speaking']
          ] as const) {
            if (
              !seed.result &&
              !groups.some((group) => group.videos.some((video) => video.id === clip.id))
            )
              groups.find((group) => group.phase === phase)!.videos.push({ ...clip })
          }
        }
        resolve(groups)
      }
    }
  })
}

async function storeVideos(groups: ActionGroup[]) {
  for (const group of groups) {
    for (const video of group.videos) {
      let file: Blob
      if (typeof video.source === 'string') {
        if (!video.source.startsWith('digital-human/actions/')) continue
        const response = await fetch(actionVideoUrl(video))
        if (!response.ok) throw new Error('无法读取内置动作视频')
        file = await response.blob()
        video.fileName = video.source.split('/').pop()
      } else {
        file = video.source
        video.fileName = video.source.name
      }
      const body = new FormData()
      body.set('file', file, video.fileName)
      const { data } = await apiServerRequest.post<{ url: string }>(
        '/guide-runtime/assets?action=1',
        body,
        {
          timeout: 120000
        }
      )
      video.source = data.url
    }
  }
}

export async function accessActionGroups(
  guideId: string,
  change?: ((groups: ActionGroup[]) => void) | 'delete',
  onGuideUuid?: (uuid: string) => void
): Promise<ActionGroup[]> {
  const key = 'actions-' + guideId
  const draft = await readGuideDraft<ActionGroup[]>(key)
  if (draft.guideUuid) onGuideUuid?.(draft.guideUuid)
  const legacy =
    !draft.revision && ownsLegacyGuideData(draft.scope) && typeof indexedDB !== 'undefined'
      ? await legacyActionGroups(guideId)
      : undefined
  const groups = draft.content ?? legacy ?? withBaseGroups(initialGroups(guideId))
  if (!draft.content && !legacy) {
    for (const group of groups) {
      const preset = draft.baseGroups?.find((item) => item.phase === group.phase)
      if (preset) group.description = preset.description
    }
  }
  if (!draft.content && !legacy && guideId === ayangGuideId)
    groups.find((g) => g.phase === 'speaking')!.videos.push({ ...ayangExplain })
  if (change === 'delete') groups.length = 0
  else if (change) change(groups)
  const bundled =
    draft.revision > 0 &&
    groups.some((group) =>
      group.videos.some(
        (video) =>
          typeof video.source === 'string' && video.source.startsWith('digital-human/actions/')
      )
    )
  if (
    change ||
    legacy ||
    bundled ||
    (!draft.revision && groups.some((group) => group.videos.length))
  ) {
    await storeVideos(groups)
    try {
      await writeGuideDraft(key, draft.scope, draft.revision, groups)
    } catch (error) {
      if (!change && isAxiosError(error) && error.response?.status === 409)
        return (await readGuideDraft<ActionGroup[]>(key)).content ?? []
      throw error
    }
  }
  return groups
}

export async function migrateStoredActions(scope: number) {
  if (!ownsLegacyGuideData(scope) || typeof indexedDB === 'undefined') return
  const ids = await new Promise<IDBValidKey[]>((resolve, reject) => {
    const open = indexedDB.open('museum-guide-actions', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('guides')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const request = db.transaction('guides').objectStore('guides').getAllKeys()
      request.onsuccess = () => {
        db.close()
        resolve(request.result)
      }
      request.onerror = () => {
        db.close()
        reject(request.error)
      }
    }
  })
  for (const id of ids) {
    if (typeof id === 'string') await accessActionGroups(id)
  }
}
