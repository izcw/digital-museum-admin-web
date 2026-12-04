import type { TurnRecord } from '@/api/conversation-records'
import aYang from '@/assets/images/guide-faces/a-yang.webp'
import duFu from '@/assets/images/guide-faces/du-fu.webp'
import huaMulan from '@/assets/images/guide-faces/hua-mulan.webp'
import liBai from '@/assets/images/guide-faces/li-bai.webp'
import liQingzhao from '@/assets/images/guide-faces/li-qingzhao.webp'
import wangWei from '@/assets/images/guide-faces/wang-wei.webp'
import { sceneState } from '../../shared/scene-store'

const portraits = [
  { id: 'zhi-jin', name: '阿央', image: aYang },
  { id: 'du-fu', name: '杜甫', image: duFu },
  { id: 'hua-mulan', name: '花木兰', image: huaMulan },
  { id: 'li-bai', name: '李白', image: liBai },
  { id: 'li-qingzhao', name: '李清照', image: liQingzhao },
  { id: 'shu-heng', name: '王维', image: wangWei }
]

export function guideFace({ guideId, guideName }: Pick<TurnRecord, 'guideId' | 'guideName'>) {
  const candidates = sceneState.identities.filter((guide) =>
    guideId ? guide.id === guideId : guide.name === guideName
  )
  if (candidates.length > 1) return ''
  if (candidates[0]?.faceCloseup) return candidates[0].faceCloseup
  const catalogId = guideId || candidates[0]?.id
  const portrait =
    portraits.find((item) => item.id === catalogId) ||
    portraits.find((item) => item.name === guideName)
  return portrait?.image || ''
}
