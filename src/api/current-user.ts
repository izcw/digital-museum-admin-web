export interface CurrentUser {
  userid: string
  nickname?: string
  email: string
  roles?: string[]
  permissions?: string[]
  schoolId?: number
  schoolName?: string
  avatar?: string | null
}

export function mapCurrentUser(user: CurrentUser): Api.Auth.UserInfo {
  const nickName = user.nickname?.trim() || user.email
  return {
    buttons: user.permissions ?? [],
    roles: user.roles ?? [],
    schoolId: user.schoolId,
    ...(user.schoolId && user.schoolName ? { schoolName: user.schoolName } : {}),
    ...(user.avatar ? { avatar: user.avatar } : {}),
    userId: Number(user.userid),
    userName: nickName,
    nickName,
    email: user.email
  }
}

export function syncCurrentAccount(
  current: Partial<Api.Auth.UserInfo>,
  saved: Pick<Api.SystemManage.UserListItem, 'id' | 'nickName' | 'userEmail' | 'avatar'>
) {
  if (current.userId !== saved.id) return
  current.nickName = saved.nickName.trim() || saved.userEmail
  current.userName = current.nickName
  current.email = saved.userEmail
  if ('avatar' in saved) current.avatar = saved.avatar ?? undefined
}
