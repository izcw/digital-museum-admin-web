import axios from 'axios'
import { HttpError } from '@/utils/http/error'
import { ApiStatus } from '@/utils/http/status'
import { ElMessage } from 'element-plus'
import { $t } from '@/locales'
import { mapCurrentUser, type CurrentUser } from './current-user'
import { uiText } from '@/locales/labels'

type ApiServerLoginResponse = {
  status: 'ok' | 'error'
  type: 'account'
  currentAuthority?: string
}

export const apiServerRequest = axios.create({
  baseURL: import.meta.env.VITE_AUTH_API_URL || '/',
  withCredentials: true
})

// HttpOnly 会话在同源标签页间共享，切换账号时也要清空其他标签页内的学校数据。
const sessionChannel =
  typeof window !== 'undefined' && 'BroadcastChannel' in window
    ? new BroadcastChannel('digital-museum:session')
    : undefined
sessionChannel?.addEventListener('message', () => window.location.reload())
export function notifyAccountChange() {
  sessionChannel?.postMessage('changed')
}

let returningToLogin = false
async function returnToLogin(expired = false) {
  const { useUserStore } = await import('@/store/modules/user')
  const { router } = await import('@/router')
  const user = useUserStore()
  if (returningToLogin || !user.isLogin) return
  returningToLogin = true
  try {
    if (expired) ElMessage.error($t('login.expired'))
    user.logOut(false)
    await router.replace({ name: 'Login' })
    notifyAccountChange()
    window.location.reload()
  } finally {
    returningToLogin = false
  }
}

apiServerRequest.interceptors.response.use(undefined, async (error) => {
  if (
    axios.isAxiosError(error) &&
    error.response?.status === ApiStatus.unauthorized &&
    !['/currentUser', '/login/account', '/login/outLogin'].includes(error.config?.url ?? '')
  ) {
    await returnToLogin(true)
  }
  throw error
})

export async function signOutAccount() {
  try {
    await apiServerRequest.post('/login/outLogin', undefined, { timeout: 10000 })
    await returnToLogin()
  } catch {
    ElMessage.error(uiText('退出登录失败，请重试'))
  }
}

/**
 * 登录
 * @param params 登录参数
 * @returns 登录响应
 */
export async function fetchLogin(params: Api.Auth.LoginParams): Promise<void> {
  const { data } = await apiServerRequest.post<ApiServerLoginResponse>('/login/account', {
    portal: params.portal ?? 'teacher',
    email: params.email.trim().toLowerCase(),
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
