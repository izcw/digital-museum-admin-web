import assert from 'node:assert/strict'
import test from 'node:test'
import { mapCurrentUser, syncCurrentAccount } from '../src/api/current-user'
import { LanguageEnum } from '../src/enums/appEnum'
import { displayLanguage } from '../src/locales/languages'
import { uiText } from '../src/locales/labels'
import {
  linkedDeviceGrant,
  needsSchool,
  permissionTree,
  roleTitle,
  roleUnavailable
} from '../src/views/system/user/accounts'

test('学校管理员和教师须绑定学校，不能与平台角色或另一学校角色混用', () => {
  for (const code of ['teacher', 'school_admin']) {
    assert.equal(needsSchool([code]), true)
    assert.equal(roleUnavailable(['admin'], code, true), true)
    assert.equal(roleUnavailable([code], 'admin', true), true)
    assert.equal(roleUnavailable([code], code, false), false)
  }
  assert.equal(roleUnavailable(['teacher'], 'school_admin', true), true)
  assert.equal(roleUnavailable([], 'school_admin', false), true)
  assert.equal(needsSchool(['editor', 'reviewer']), false)
  assert.equal(roleUnavailable(['editor'], 'reviewer', true), false)
})

type Menu = Api.SystemManage.MenuListItem
const node = (menuId: number, permissionCode: string, children: Menu[] = []): Menu =>
  ({ menuId, permissionCode, children }) as Menu
const list = node(4, 'menu:device-list')
const monitor = node(5, 'menu:device-monitor')
const devices = node(3, '', [list, monitor, node(6, 'menu:device-type')])
const tree = [node(1, 'menu:dashboard'), devices, node(7, '', [node(8, 'system:user')])]

test('学校角色树仅保留授权项和不可选的父目录，管理员权限只读', () => {
  const visible = permissionTree(tree, new Set([4, 5]), false)
  assert.deepEqual(
    visible.map((n) => [n.menuId, n.disabled]),
    [[3, true]]
  )
  assert.deepEqual(
    visible[0].children?.map((n) => n.menuId),
    [4, 5]
  )
  assert.equal(permissionTree(tree, new Set([1]), true)[0].disabled, true)
  assert.equal(devices.children?.length, 3)
})

test('勾选监控时保留设备列表，取消列表时同步取消监控', () => {
  assert.deepEqual(linkedDeviceGrant(tree, [5], monitor), { id: 4, selected: true })
  assert.deepEqual(linkedDeviceGrant(tree, [5], list), { id: 5, selected: false })
  assert.equal(linkedDeviceGrant(tree, [4], list), undefined)
})

test('仅本人头像更新同步到登录资料，移除后清除旧头像', () => {
  const source = {
    userid: '9',
    nickname: 'teacher',
    email: 'teacher@example.com',
    avatar: 'photo-a'
  }
  const current = mapCurrentUser(source)
  const saved = { nickName: 'teacher', userEmail: source.email, avatar: 'photo-b' }
  syncCurrentAccount(current, { ...saved, id: 10 })
  assert.equal(current.avatar, 'photo-a')
  syncCurrentAccount(current, { ...saved, id: 9 })
  assert.equal(current.avatar, 'photo-b')
  syncCurrentAccount(current, { ...saved, id: 9, avatar: null })
  assert.equal(current.avatar, undefined)
})

test('登录标签、头像操作和内置角色随语言切换，自定义角色保留原名', () => {
  const previous = displayLanguage.value
  try {
    displayLanguage.value = LanguageEnum.YUE
    assert.equal(uiText('教师端'), '教師端')
    assert.equal(roleTitle('teacher', 'Teacher'), '教師')
    assert.equal(uiText('上传头像'), '上載頭像')
    assert.equal(uiText('头像'), '頭像')
    assert.equal(uiText('昵称'), '昵稱')
    displayLanguage.value = LanguageEnum.EN
    assert.equal(uiText('头像'), 'Avatar')
    assert.equal(uiText('昵称'), 'Nickname')
    assert.equal(uiText('管理员'), 'Administrator')
    assert.equal(roleTitle('school_admin', '学校管理员'), 'School admins')
    assert.equal(roleTitle('teacher', '博物馆教师'), '博物馆教师')
  } finally {
    displayLanguage.value = previous
  }
})
