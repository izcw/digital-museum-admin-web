import type { ColumnOption } from '@/types/component'

/** 19 位日期时间（YYYY-MM-DD HH:mm:ss），包含单元格两侧留白。 */
export const TABLE_TIME_WIDTH = 172

/** 34px 图标按钮，间隔 10px。两项操作沿用用户管理的 120px 列宽。 */
export function actionColumnWidth(count: number): number {
  return 32 + 44 * count
}

/** 两侧固定列之间至少能显示一列完整的日期时间。 */
function hasScrollingSpace(fixedWidth: number, tableWidth: number) {
  return tableWidth - fixedWidth >= TABLE_TIME_WIDTH + 8
}

/** 多列固定时优先保留操作列，避免型号名称、连接状态等列遮住可滚动区域。 */
export function fixedColumnLayout(columns: readonly ColumnOption[], tableWidth: number) {
  let fixedWidth = 0
  let actionWidth = 0
  for (const column of columns) {
    if (!column.fixed) continue
    const width = Number.parseFloat(String(column.width ?? column.minWidth)) || 80
    fixedWidth += width
    if (column.prop === 'operation' && column.fixed === 'right') actionWidth = width
  }
  if (hasScrollingSpace(fixedWidth, tableWidth)) return 'all'
  if (actionWidth && hasScrollingSpace(actionWidth, tableWidth)) return 'operation'
  return 'none'
}
/** 列显隐与顺序按表格独立保存，条件列只在业务允许时才参与渲染。 */
export function orderedColumnChecks(available: ColumnOption[], preferences: ColumnOption[]) {
  const saved = new Map(preferences.map((column, index) => [column.prop, { column, index }]))
  const movable = available
    .filter((column) => column.label && !column.fixed)
    .sort((a, b) => (saved.get(a.prop)?.index ?? Infinity) - (saved.get(b.prop)?.index ?? Infinity))
  let next = 0
  return available.map((column) => {
    const current = column.label && !column.fixed ? movable[next++] : column
    return { ...current, visible: saved.get(current.prop)?.column.visible ?? true }
  })
}
