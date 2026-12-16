import type { App } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import { staticRoutes } from './routes/staticRoutes'
import { configureNProgress } from '@/utils/router'
import { setupBeforeEachGuard } from './guards/beforeEach'
import { setupAfterEachGuard } from './guards/afterEach'
import { useUserStore } from '@/store/modules/user'
import { ElMessage } from 'element-plus'

// 创建路由实例
export const router = createRouter({
  history: createWebHashHistory(),
  routes: staticRoutes // 静态路由
})

// 初始化路由
export function initRouter(app: App<Element>): void {
  configureNProgress() // 顶部进度条
  setupBeforeEachGuard(router) // 路由前置守卫
  router.beforeResolve(async (to, from) => {
    const user = useUserStore().getUserInfo
    if (!user?.userId || to.path.startsWith('/auth/')) return
    const scope = user.schoolId ?? 0
    const account = [user.userId, scope].join('/')
    const can = (p: string) => user.buttons?.includes('*') || user.buttons?.includes(p) || false
    if (can('menu:notification-manage') || can('menu:notification-inbox')) {
      try {
        const { loadNotices } = await import('@/views/notification/shared/store')
        await loadNotices(
          account,
          can('menu:notification-manage'),
          to.path.startsWith('/notification/'),
          Boolean(user.schoolId),
          can('menu:notification-inbox')
        )
      } catch {
        ElMessage.error('无法读取通知数据')
        if (to.path.startsWith('/notification/')) return false
      }
    }
    try {
      if (to.path === '/device/alert') {
        const { loadAlerts } = await import('@/views/device/alert/records')
        await loadAlerts(Boolean(user.schoolId))
      }
      if (
        !user.schoolId &&
        to.path.startsWith('/device/') &&
        ['menu:device-type', 'menu:device-list', 'menu:device-monitor', 'menu:device-version'].some(
          can
        )
      ) {
        const { loadDeviceModels } = await import('@/views/device/shared/device-store')
        await loadDeviceModels(can('menu:device-type'))
      }
      if (!to.path.startsWith('/ai/')) return
      if (
        (to.path.startsWith('/ai/digital') || to.path.startsWith('/ai/conversation')) &&
        ['menu:ai-digital-list', 'menu:ai-conversation-record', 'menu:ai-qa-record'].some(can)
      ) {
        const { loadDebugVisits, debugVisitScope } = await import(
          '@/views/ai/digital/detail/debug-visit-directory'
        )
        await loadDebugVisits(
          debugVisitScope(user.userId, user.schoolId),
          can('menu:ai-digital-list')
        )
      }
      if (
        (to.path.startsWith('/ai/knowledge') ||
          to.path.startsWith('/ai/digital') ||
          to.path.startsWith('/ai/dialogue-config')) &&
        (can('menu:ai-knowledge-base') || can('menu:ai-digital-list'))
      ) {
        const { loadKnowledge } = await import('@/views/ai/shared/ai-store')
        await loadKnowledge(account, scope, can('menu:ai-knowledge-base'))
      }
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '后台数据读取失败，请刷新重试')
      return false
    }
    if (
      user.buttons?.some((p) =>
        ['*', 'menu:ai-digital-list', 'menu:ai-model-llm', 'menu:ai-model-tts'].includes(p)
      )
    ) {
      try {
        const { loadModelCatalog } = await import('@/views/ai/shared/ai-store')
        await loadModelCatalog(user.schoolId ?? 0)
      } catch (error) {
        ElMessage.error(error instanceof Error ? error.message : '无法加载数据库模型配置')
        return false
      }
    }
    if (
      !to.path.startsWith('/ai/digital') &&
      !user.buttons?.some(
        (permission) => permission === '*' || permission === 'menu:ai-digital-list'
      )
    )
      return
    try {
      const { loadGuideManagement } = await import('@/views/ai/shared/scene-store')
      await loadGuideManagement(
        [user.userId, user.schoolId ?? 0].join('/'),
        to.path.startsWith('/ai/digital') && !from.path.startsWith('/ai/digital')
      )
    } catch {
      ElMessage.error('无法载入服务端数字人资料，请检查连接和账号权限后重试')
      return false
    }
  })
  setupAfterEachGuard(router) // 路由后置守卫
  app.use(router)
}

// 主页路径，默认使用菜单第一个有效路径，配置后使用此路径
export const HOME_PAGE_PATH = ''
