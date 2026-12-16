declare namespace Api {
  namespace SystemManage {
    interface UserOptions {
      roles: Array<{ code: string; name: string; status: 'enabled' | 'disabled' }>
      schools: Array<{ id: number; name: string; code: string; status: 'enabled' | 'disabled' }>
    }

    interface UserMutation {
      schoolId?: number | null
      avatar?: string | null
      userEmail: string
      password?: string
      nickName: string
      userGender: 'unknown' | 'male' | 'female'
      status: 'enabled' | 'disabled'
      userRoles: string[]
    }
  }
}
