import { uiText } from '@/locales/labels'

export const needsSchool = (codes: string[]) =>
  codes.includes('teacher') || codes.includes('school_admin')

export function roleUnavailable(codes: string[], code: string, enabled: boolean) {
  if (codes.includes(code)) return false
  return !enabled || (codes.length > 0 && (needsSchool(codes) || needsSchool([code])))
}

export function roleTitle(code: string, name?: string) {
  if (code === 'admin' && (name === 'Administrator' || name === '平台管理员'))
    return uiText('平台管理员')
  if (code === 'teacher' && (name === 'Teacher' || name === '教师')) return uiText('教师')
  if (code === 'school_admin' && name === '学校管理员') return uiText('学校管理员')
  return name || code
}

// A monitor refresh reads the school's device list. Keep the two checkboxes consistent.
export function linkedDeviceGrant(
  tree: Api.SystemManage.MenuListItem[],
  checked: number[],
  changed: Api.SystemManage.MenuListItem
) {
  const findId = (nodes: Api.SystemManage.MenuListItem[], code: string): number | undefined => {
    for (const node of nodes) {
      if (node.permissionCode === code) return node.menuId
      const id = findId(node.children ?? [], code)
      if (id !== undefined) return id
    }
  }
  if (changed.permissionCode === 'menu:device-monitor' && checked.includes(changed.menuId)) {
    return { id: findId(tree, 'menu:device-list'), selected: true }
  }
  if (changed.permissionCode === 'menu:device-list' && !checked.includes(changed.menuId)) {
    return { id: findId(tree, 'menu:device-monitor'), selected: false }
  }
}

export function permissionTree(
  nodes: Api.SystemManage.MenuListItem[],
  selectable: Set<number>,
  readOnly: boolean
): Array<Api.SystemManage.MenuListItem & { disabled: boolean }> {
  return nodes.flatMap((node) => {
    const children = permissionTree(node.children ?? [], selectable, readOnly)
    if (!selectable.has(node.menuId) && !children.length) return []
    return [{ ...node, disabled: readOnly || !selectable.has(node.menuId), children }]
  })
}
