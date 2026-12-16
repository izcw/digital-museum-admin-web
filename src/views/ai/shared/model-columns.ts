import { TABLE_TIME_WIDTH } from '@/utils/table/columnLayout'
import { uiText } from '@/locales/labels'
import { h } from 'vue'
import { ElButton, ElMessageBox } from 'element-plus'
import type { ConnectionResult } from '@/api/ai-models'
import type { ColumnOption } from '@/types/component'
import { formatDateTime } from '@/utils/date'
import {
  capabilityGroups,
  connectionProtocol,
  orderedCapabilities,
  type LlmModel
} from '../llm/types'
import ModelTags from './ModelTags.vue'
import { connectionStatusColumn } from './model-connection'

const statusLabels = {
  enabled: '启用',
  disabled: '停用',
  pending: '待生效',
  unconfigured: '待配置'
}

export type ModelTableRow = Pick<
  LlmModel,
  | 'name'
  | 'model'
  | 'inputCapabilities'
  | 'outputCapabilities'
  | 'languages'
  | 'baseUrl'
  | 'isDefault'
> & {
  maskedKey?: string
  apiKey?: string
  apiKeyConfigured?: boolean
  status: keyof typeof statusLabels
  createdAt: string | null
  updatedAt: string | null
}

interface ModelColumns<T> {
  references: (row: T) => { count: number; description: string }
  connection: (row: T) => ConnectionResult | 'pending' | undefined
  compact?: boolean
  extra?: ColumnOption<T>[]
}

export function modelColumns<T extends ModelTableRow>(options: ModelColumns<T>): ColumnOption<T>[] {
  const { compact } = options
  return [
    { prop: 'name', label: uiText('配置名称'), minWidth: compact ? 125 : 180, fixed: 'left' },
    { prop: 'model', label: uiText('模型标识'), minWidth: compact ? 170 : 190 },
    ...capabilityGroups.map(({ key, label }) => ({
      prop: key,
      label: uiText(label),
      minWidth: compact ? 90 : 155,
      formatter: (row: T) =>
        h(ModelTags, { tags: orderedCapabilities(row[key]), capabilities: true })
    })),
    {
      prop: 'languages',
      label: uiText('语言标签'),
      minWidth: compact ? 90 : 170,
      formatter: (r) => h(ModelTags, { tags: r.languages })
    },
    {
      prop: 'provider',
      label: uiText('连接协议'),
      minWidth: compact ? 110 : 155,
      formatter: (r) => uiText(connectionProtocol(r.baseUrl) || '—')
    },
    {
      prop: 'apiKeyConfigured',
      label: uiText('凭据'),
      minWidth: 145,
      formatter: (r) =>
        r.maskedKey ||
        (r.apiKey ? uiText('已填写') : r.apiKeyConfigured ? uiText('需重新填写') : uiText('未配置'))
    },
    {
      prop: 'isDefault',
      label: uiText('默认'),
      width: compact ? 60 : 90,
      formatter: (r) => (r.isDefault ? uiText('默认') : '—')
    },
    {
      prop: 'status',
      label: uiText('可用状态'),
      width: compact ? 90 : 100,
      formatter: (r) => uiText(statusLabels[r.status])
    },
    {
      prop: 'references',
      label: uiText('引用'),
      width: compact ? 60 : 90,
      formatter: (r) => {
        const refs = options.references(r)
        if (!Number.isFinite(refs.count)) return '—'
        return h(
          ElButton,
          {
            link: true,
            type: 'primary',
            onClick: () =>
              ElMessageBox.alert(refs.description || uiText('暂无引用'), uiText('引用对象'))
          },
          () => String(refs.count)
        )
      }
    },
    ...(options.extra ?? []),
    {
      prop: 'createdAt',
      label: uiText('创建时间'),
      width: TABLE_TIME_WIDTH,
      formatter: (r) => formatDateTime(r.createdAt)
    },
    {
      prop: 'updatedAt',
      label: uiText('更新时间'),
      width: TABLE_TIME_WIDTH,
      formatter: (r) => formatDateTime(r.updatedAt)
    },
    connectionStatusColumn<T>(options.connection)
  ]
}
