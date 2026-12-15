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
  roles: ['school_admin'],
  permissions: ['menu:school-list']
}

test('登录名、姓名和昵称分别读取，保留学校和权限信息', () => {
  assert.deepEqual(mapCurrentUser(account), {
    userId: 7,
    userName: 'museum-admin',
    realName: '张三',
    nickName: '管理员',
    email: account.email,
    schoolId: 12,
    roles: account.roles,
    buttons: account.permissions
  })
})

test('旧会话缺少登录名时优先显示该账号的邮箱', () => {
  assert.equal(mapCurrentUser({ ...account, username: undefined }).userName, account.email)
})

test('编辑其他用户不影响当前账号，编辑本人后同步最新用户名、昵称和邮箱', () => {
  const current = mapCurrentUser(account)
  const saved = { id: 8, userName: 'renamed', nickName: '新昵称', userEmail: 'new@example.com' }
  syncCurrentAccount(current, saved)
  assert.deepEqual(current, mapCurrentUser(account))
  syncCurrentAccount(current, { ...saved, id: current.userId })
  assert.deepEqual(current, {
    ...mapCurrentUser(account),
    userName: saved.userName,
    nickName: saved.nickName,
    email: saved.userEmail
  })
})

test('关闭顶部聊天入口，保留通知和系统设置', () => {
  assert.equal(headerBarConfig.chat.enabled, false)
  assert.equal(headerBarConfig.notification.enabled, true)
  assert.equal(headerBarConfig.settings.enabled, true)
})
