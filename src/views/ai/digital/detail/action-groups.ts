export interface ActionVideo {
  id: string
  name: string
  description?: string
  revision?: string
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
  phase?: ActionPhase | 'manual'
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
  if (group.phase === 'manual') return undefined
  if (group.phase && Object.hasOwn(actionPhases, group.phase)) return group.phase
  if (group.id === 'idle' || /待机|呼吸/.test(group.name)) return 'idle'
  if (group.id === 'listening' || /聆听|倾听|录音/.test(group.name)) return 'listening'
  if (group.id === 'speaking' || /讲解|讲述|回答|播报/.test(group.name)) return 'speaking'
}
export async function actionPlaylist(
  groups: ActionGroup[],
  resolve: (video: ActionVideo) => Promise<string> | string
) {
  const motion: Record<ActionPhase, string[]> = {
    idle: [],
    listening: [],
    thinking: [],
    speaking: [],
    greeting: [],
    pointing: [],
    emphasis: [],
    farewell: []
  }
  for (const group of groups) {
    const phase = actionPhase(group)
    if (!phase) continue
    for (const video of group.videos) motion[phase].push(await resolve(video))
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
      name: guideId === ayangGuideId ? '自然待机组' : '呼吸待机组',
      description:
        guideId === ayangGuideId
          ? '阿央面向观众，神情平和，保持站姿，等待观众提问。'
          : '等待观众提问时，展示自然呼吸和轻微的身体动作。',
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
      const transaction = database.transaction(
        'guides',
        change || guideId === ayangGuideId ? 'readwrite' : 'readonly'
      )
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
      const seedKey = ['seed', guideId, ayangIdle.id]
      const explainKey = ['seed', guideId, ayangExplain.id]
      if (change === 'delete') {
        if (guideId === ayangGuideId) {
          store.delete(seedKey)
          store.delete(explainKey)
        }
        store.delete(guideId)
        return
      }
      const seeded = guideId === ayangGuideId ? store.getKey(seedKey) : undefined
      const explainSeeded = guideId === ayangGuideId ? store.getKey(explainKey) : undefined
      const request = store.get(guideId)
      request.onsuccess = () => {
        groups = request.result ?? initialGroups(guideId)
        try {
          let sourceUpdated = false
          if (guideId === ayangGuideId) {
            for (const group of groups) {
              const previous = group.videos.find(
                (video) =>
                  video.id === ayangIdle.id &&
                  video.source === 'digital-human/actions/a-yang-idle-01.mp4'
              )
              if (previous) {
                previous.source = ayangIdle.source
                sourceUpdated = true
              }
            }
          }
          const addSeed = seeded && seeded.result === undefined
          if (addSeed) {
            if (
              !groups.some((group) =>
                group.videos.some(
                  (video) => video.id === ayangIdle.id || video.source === ayangIdle.source
                )
              )
            ) {
              const idle = groups.find((group) => actionPhase(group) === 'idle')
              if (idle) idle.videos.push({ ...ayangIdle })
              else {
                const [group] = initialGroups(guideId)
                if (groups.some((item) => item.id === group.id)) group.id = crypto.randomUUID()
                groups.push(group)
              }
            }
            store.put(true, seedKey)
          }
          const addExplain = explainSeeded && explainSeeded.result === undefined
          if (addExplain) {
            if (
              !groups.some((group) =>
                group.videos.some(
                  (video) => video.id === ayangExplain.id || video.source === ayangExplain.source
                )
              )
            ) {
              let target = groups.find((group) => actionPhase(group) === 'speaking')
              if (!target) {
                target = {
                  id: crypto.randomUUID(),
                  name: '讲解动作组',
                  phase: 'speaking',
                  description: '介绍展品、举例或说明重点时，阿央用舒展的单手手势引导观众留意细节。',
                  videos: []
                }
                groups.push(target)
              }
              target.videos.push({ ...ayangExplain })
            }
            store.put(true, explainKey)
          }
          if (!change && !addSeed && !addExplain && !sourceUpdated) return
          change?.(groups)
          store.put(groups, guideId)
        } catch (error) {
          changeError = error
          transaction.abort()
        }
      }
    }
  })
}
