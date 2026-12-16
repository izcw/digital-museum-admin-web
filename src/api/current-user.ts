export interface CurrentUser {
  userid: string
  username?: string
  name?: string
  nickname?: string
  email: string
  roles?: string[]
  permissions?: string[]
  schoolId?: number
  avatar?: string | null
}

export function mapCurrentUser(user: CurrentUser): Api.Auth.UserInfo {
  return {
    buttons: user.permissions ?? [],
    roles: user.roles ?? [],
    schoolId: user.schoolId,
    ...(user.avatar ? { avatar: user.avatar } : {}),
    userId: Number(user.userid),
    userName: user.username?.trim() || user.email || user.name || '',
    realName: user.name,
    nickName: user.nickname,
    email: user.email
  }
}

export function syncCurrentAccount(
  current: Partial<Api.Auth.UserInfo>,
  saved: Pick<
    Api.SystemManage.UserListItem,
    'id' | 'userName' | 'nickName' | 'userEmail' | 'avatar'
  > & { realName?: string }
) {
  if (current.userId !== saved.id) return
  current.userName = saved.userName
  current.nickName = saved.nickName
  current.email = saved.userEmail
  if ('avatar' in saved) current.avatar = saved.avatar ?? undefined
  if ('realName' in saved) current.realName = saved.realName || saved.userName
}
