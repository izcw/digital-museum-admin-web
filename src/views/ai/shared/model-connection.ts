import { h } from 'vue'
import { ElTag } from 'element-plus'
import type { ConnectionResult } from '@/api/ai-models'
import type { ColumnOption } from '@/types/component'

export function connectionLabel(result: ConnectionResult) {
  const elapsed = result.latencyMs == null ? '' : ' · ' + result.latencyMs + ' ms'
  return (result.ok ? '成功' : '失败') + elapsed
}

export function connectionStatusColumn<T>(
  getResult: (row: T) => ConnectionResult | 'pending' | undefined
): ColumnOption<T> {
  return {
    prop: 'connection',
    label: '连接状态',
    width: 140,
    fixed: 'right',
    formatter: (row) => {
      const result = getResult(row)
      if (!result) return '-'
      if (result === 'pending') return '测试中…'
      return h(ElTag, { type: result.ok ? 'success' : 'danger', title: result.message }, () =>
        connectionLabel(result)
      )
    }
  }
}
