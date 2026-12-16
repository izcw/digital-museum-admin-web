declare namespace Api {
  namespace SystemManage {
    interface UserOptions {
      roles: Array<{ code: string; name: string; status: 'enabled' | 'disabled' }>
      schools: Array<{ id: number; name: string; code: string; status: 'enabled' | 'disabled' }>
    }

    interface UserMutation {
      realName?: string
      schoolId?: number | null
      avatar?: string | null
      userName: string
      userEmail: string
      password?: string
      nickName?: string
      userPhone?: string
      userGender: 'unknown' | 'male' | 'female'
      status: 'enabled' | 'disabled'
      userRoles: string[]
    }
  }
}
