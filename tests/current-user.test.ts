import assert from 'node:assert/strict'
import test from 'node:test'
import { mapCurrentUser, syncCurrentAccount } from '../src/api/current-user'
import { headerBarConfig } from '../src/config/modules/headerBar'

const account = {
  userid: '7',
  username: 'museum-admin',
  name: '张三',
  nickname: '管理员',
  email: 'museum@example.com',
  schoolId: 12,
  schoolName: '博物馆小学',
  roles: ['school_admin'],
  permissions: ['menu:school-list']
}

test('显示账号昵称并忽略历史用户名与姓名，保留学校和权限信息', () => {
  assert.deepEqual(mapCurrentUser(account), {
    userId: 7,
    userName: '管理员',
    nickName: '管理员',
    email: account.email,
    schoolId: 12,
    schoolName: account.schoolName,
    roles: account.roles,
    buttons: account.permissions
  })
})

test('无学校关联时不沿用之前的校名', () => {
  assert.equal(mapCurrentUser({ ...account, schoolId: undefined }).schoolName, undefined)
})

test('旧会话缺少昵称时仅使用邮箱', () => {
  assert.equal(mapCurrentUser({ ...account, nickname: undefined }).nickName, account.email)
})

test('编辑其他用户不影响当前账号，编辑本人后同步最新昵称和邮箱', () => {
  const current = mapCurrentUser(account)
  const saved = { id: 8, nickName: '新昵称', userEmail: 'new@example.com' }
  syncCurrentAccount(current, saved)
  assert.deepEqual(current, mapCurrentUser(account))
  syncCurrentAccount(current, { ...saved, id: current.userId })
  assert.deepEqual(current, {
    ...mapCurrentUser(account),
    userName: saved.nickName,
    nickName: saved.nickName,
    email: saved.userEmail
  })
})

test('关闭顶部聊天入口，保留通知和系统设置', () => {
  assert.equal(headerBarConfig.chat.enabled, false)
  assert.equal(headerBarConfig.notification.enabled, true)
  assert.equal(headerBarConfig.settings.enabled, true)
})
