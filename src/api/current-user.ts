export interface CurrentUser {
  userid: string
  username?: string
  name?: string
  nickname?: string
  email: string
  roles?: string[]
  permissions?: string[]
  schoolId?: number
}

export function mapCurrentUser(user: CurrentUser): Api.Auth.UserInfo {
  return {
    buttons: user.permissions ?? [],
    roles: user.roles ?? [],
    schoolId: user.schoolId,
    userId: Number(user.userid),
    userName: user.username?.trim() || user.email || user.name || '',
    realName: user.name,
    nickName: user.nickname,
    email: user.email
  }
}

export function syncCurrentAccount(
  current: Partial<Api.Auth.UserInfo>,
  saved: Pick<Api.SystemManage.UserListItem, 'id' | 'userName' | 'nickName' | 'userEmail'>
) {
  if (current.userId !== saved.id) return
  current.userName = saved.userName
  current.nickName = saved.nickName
  current.email = saved.userEmail
}
