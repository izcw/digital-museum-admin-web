export interface ActionVideo {
  id: string
  name: string
  source: File | string
}

export function actionVideoUrl(video: ActionVideo): string {
  return typeof video.source === 'string'
    ? import.meta.env.BASE_URL + video.source
    : URL.createObjectURL(video.source)
}

export interface ActionGroup {
  id: string
  name: string
  description: string
  videos: ActionVideo[]
  phase?: ActionPhase
}

export const actionPhases = {
  manual: '手动预览',
  idle: '待机时',
  listening: '录音时',
  speaking: '回答时'
} as const
type ActionPhase = keyof typeof actionPhases
export function actionPhase(group: ActionGroup): ActionPhase {
  if (group.phase) return group.phase
  if (group.id === 'idle' || /待机|呼吸/.test(group.name)) return 'idle'
  if (group.id === 'listening' || /聆听|倾听|录音/.test(group.name)) return 'listening'
  if (group.id === 'speaking' || /讲解|讲述|回答|播报/.test(group.name)) return 'speaking'
  return 'manual'
}
export async function actionPlaylist(
  groups: ActionGroup[],
  resolve: (video: ActionVideo) => Promise<string> | string
) {
  const motion = { idle: [] as string[], listening: [] as string[], speaking: [] as string[] }
  for (const group of groups) {
    const phase = actionPhase(group)
    if (phase === 'manual') continue
    for (const video of group.videos) motion[phase].push(await resolve(video))
  }
  return motion
}

function initialGroups(guideId: string): ActionGroup[] {
  const videos =
    guideId === 'li-qingzhao'
      ? ['01', '02'].map((number) => ({
          id: 'idle-' + number,
          name: '呼吸待机 ' + number,
          source: 'digital-human/actions/li-qingzhao-idle-' + number + '.webm'
        }))
      : []
  return [
    {
      id: 'idle',
      name: '呼吸待机组',
      description: '等待观众提问时，展示自然呼吸和轻微的身体动作。',
      videos
    }
  ]
}

// Keep each guide's ordered groups and local video files in the same transaction.
export function accessActionGroups(
  guideId: string,
  change?: ((groups: ActionGroup[]) => void) | 'delete'
): Promise<ActionGroup[]> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('museum-guide-actions', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('guides')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const database = open.result
      const transaction = database.transaction('guides', change ? 'readwrite' : 'readonly')
      const store = transaction.objectStore('guides')
      let groups: ActionGroup[] = []
      let changeError: unknown
      transaction.oncomplete = () => {
        database.close()
        resolve(groups)
      }
      transaction.onabort = () => {
        database.close()
        reject(changeError || transaction.error)
      }
      if (change === 'delete') {
        store.delete(guideId)
        return
      }
      const request = store.get(guideId)
      request.onsuccess = () => {
        groups = request.result ?? initialGroups(guideId)
        if (!change) return
        try {
          change(groups)
          store.put(groups, guideId)
        } catch (error) {
          changeError = error
          transaction.abort()
        }
      }
    }
  })
}
