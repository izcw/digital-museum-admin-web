import axios from 'axios'
import { HttpError } from '@/utils/http/error'
import { ApiStatus } from '@/utils/http/status'
import { ElMessage } from 'element-plus'
import { $t } from '@/locales'
import { mapCurrentUser, type CurrentUser } from './current-user'

type ApiServerLoginResponse = {
  status: 'ok' | 'error'
  type: 'account'
  currentAuthority?: string
}

export const apiServerRequest = axios.create({
  baseURL: import.meta.env.VITE_AUTH_API_URL || '/',
  withCredentials: true
})

/**
 * 登录
 * @param params 登录参数
 * @returns 登录响应
 */
export async function fetchLogin(params: Api.Auth.LoginParams): Promise<void> {
  const { data } = await apiServerRequest.post<ApiServerLoginResponse>('/login/account', {
    username: params.userName,
    password: params.password,
    type: 'account'
  })

  if (data.status !== 'ok') {
    throw new Error($t('login.invalid'))
  }
}

/**
 * 获取用户信息
 * @returns 用户信息
 */
export async function fetchGetUserInfo(): Promise<Api.Auth.UserInfo> {
  try {
    const { data } = await apiServerRequest.get<{ data: CurrentUser }>('/currentUser')
    return mapCurrentUser(data.data)
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === ApiStatus.unauthorized) {
      const message = $t('login.expired')
      ElMessage.error(message)
      throw new HttpError(message, ApiStatus.unauthorized)
    }
    throw error
  }
}
