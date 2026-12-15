import { known, duration as originalDuration } from '@/guide-sdk/analysis'
import { uiText } from '@/locales/labels'

export * from '@/guide-sdk/analysis'

/** 仅调整管理后台的显示单位，保留共享分析模块的原始数值与协议。 */
export function duration(ms: unknown) {
  return known(ms) && ms >= 1000 ? uiText('{0} 秒', (ms / 1000).toFixed(2)) : originalDuration(ms)
}
