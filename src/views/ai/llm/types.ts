import { defineComponent, h } from 'vue'
import { Microphone, Picture, Film } from '@element-plus/icons-vue'

export type LlmStatus = 'enabled' | 'disabled'

const TextIcon = defineComponent({
  name: 'TextCapabilityIcon',
  setup: () => () =>
    h(
      'svg',
      { viewBox: '0 0 24 24', width: '1em', height: '1em', fill: 'none', 'aria-hidden': true },
      [
        h('path', {
          d: 'M4 7V4.5h16V7M12 4.5v15M8.5 19.5h7',
          stroke: 'currentColor',
          'stroke-width': 1.8,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round'
        })
      ]
    )
})
export const capabilityIcons = { 文本: TextIcon, 图像: Picture, 音频: Microphone, 视频: Film }
const capabilityOrder = Object.keys(capabilityIcons)
export function orderedCapabilities(selected: string[]) {
  return [
    ...capabilityOrder.filter((tag) => selected.includes(tag)),
    ...selected.filter((tag) => !capabilityOrder.includes(tag))
  ]
}
export const capabilityGroups = [
  { key: 'inputCapabilities', label: '输入能力' },
  { key: 'outputCapabilities', label: '输出能力' }
] as const
export function connectionProtocol(address: string): string {
  try {
    const url = new URL(address)
    if (!url.hostname) return ''
    if (url.protocol === 'wss:' || url.protocol === 'ws:') return 'WebSocket 实时连接'
    if (url.protocol === 'https:') return 'HTTPS 请求'
    if (url.protocol === 'http:') return 'HTTP 请求'
  } catch {
    // The address can be incomplete while the user is typing.
  }
  return ''
}

export interface LlmModel {
  inputCapabilities: string[]
  outputCapabilities: string[]
  languages: string[]
  purpose?: string
  provider?: string
  maskedKey?: string
  credentialToken?: string
  apiKeyConfigured?: boolean
  id: number
  name: string
  model: string
  baseUrl: string
  apiKey: string
  maxTokens: number
  temperature: number
  topP: number
  timeout: number
  stream: boolean
  isDefault: boolean
  status: LlmStatus
  remark: string
  createdAt: string
  updatedAt: string
}

export type LlmModelMutation = Omit<LlmModel, 'id' | 'createdAt' | 'updatedAt'>

export interface LlmSearchParams {
  model?: string
  status?: LlmStatus
}
