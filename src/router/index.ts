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
    if (!to.path.startsWith('/ai/')) return
    const user = useUserStore().getUserInfo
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
