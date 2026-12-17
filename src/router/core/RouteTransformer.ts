/**
 * 路由转换器
 *
 * 负责将菜单数据转换为 Vue Router 路由配置
 *
 * @module router/core/RouteTransformer
 * @author Art Design Pro Team
 */

import type { RouteRecordRaw } from 'vue-router'
import type { AppRouteRecord } from '@/types/router'
import type { ComponentLoader } from './ComponentLoader'
import { IframeRouteManager } from './IframeRouteManager'
import { conversationRecordRedirects, usageStatsRedirects } from './ai-navigation'

interface ConvertedRoute extends Omit<RouteRecordRaw, 'children'> {
  id?: number
  children?: ConvertedRoute[]
  component?: RouteRecordRaw['component'] | (() => Promise<any>)
}

export class RouteTransformer {
  private componentLoader: ComponentLoader
  private iframeManager: IframeRouteManager

  constructor(componentLoader: ComponentLoader) {
    this.componentLoader = componentLoader
    this.iframeManager = IframeRouteManager.getInstance()
  }

  /**
   * 转换路由配置
   */
  transform(route: AppRouteRecord, depth = 0): ConvertedRoute {
    const { component, children, ...routeConfig } = route

    // 基础路由配置
    const converted: ConvertedRoute = {
      ...routeConfig,
      component: undefined
    }

    // 处理不同类型的路由
    if (route.meta.isIframe) {
      this.handleIframeRoute(converted, route, depth)
    } else if (this.isFirstLevelRoute(route, depth)) {
      this.handleFirstLevelRoute(converted, route, component as string)
    } else {
      this.handleNormalRoute(converted, component as string)
    }

    // 递归处理子路由
    if (children?.length) {
      converted.children = children.flatMap((child) => {
        const routes = [this.transform(child, depth + 1)]
        if (child.name === 'AiConversationRecords') {
          routes.push(...conversationRecordRedirects(child.meta.conversationAccess))
        }
        if (child.name === 'AiUsageStats') {
          routes.push(...usageStatsRedirects(child.meta.usageStatsAccess))
        }
        if (child.name === 'AiKnowledgeBase') {
          routes.push(
            { path: '/ai/knowledge/base', redirect: { name: 'AiKnowledgeBase' } },
            {
              path: '/ai/knowledge/tag',
              name: 'AiKnowledgeTag',
              redirect: (to) => ({ name: 'AiKnowledgeBase', query: { ...to.query, panel: 'tags' } })
            }
          )
        }
        if (child.name === 'AiDialogueConfig') {
          for (const tab of child.meta.dialogueTabs || []) {
            const rules = tab === 'rules'
            routes.push({
              path: rules ? '/ai/knowledge/prompt' : '/ai/knowledge/script',
              name: rules ? 'AiPromptTemplate' : 'AiDialogueScript',
              redirect: (to) => ({ name: 'AiDialogueConfig', query: { ...to.query, tab } })
            })
          }
          if (!children.some((item) => item.name === 'AiKnowledgeBase')) {
            routes.push({ path: '/ai/knowledge', redirect: { name: 'AiDialogueConfig' } })
          }
        }
        if (child.name === 'AiDigitalList') {
          for (const path of [
            '/ai/digital',
            '/ai/digital/avatar',
            '/ai/digital/voice',
            '/ai/digital/dialogue'
          ]) {
            routes.push({ path, redirect: { name: 'AiDigitalList' } })
          }
          routes.push(
            this.transform(
              {
                ...child,
                name: 'AiDigitalDetail',
                path: `${child.path}/:id`,
                children: undefined,
                meta: {
                  ...child.meta,
                  title: '数字人详情',
                  isHide: true,
                  keepAlive: false,
                  activePath: child.path
                }
              },
              depth + 1
            )
          )
        }
        // 详情页随设备监控菜单一起注册，沿用该菜单的访问权限。
        if (child.name === 'DeviceMonitor') {
          routes.push(
            this.transform(
              {
                ...child,
                path: `${child.path}/detail`,
                name: 'DeviceMonitorDetail',
                children: undefined,
                meta: {
                  ...child.meta,
                  title: '设备监控详情',
                  isHide: true,
                  keepAlive: false,
                  activePath: child.path
                }
              },
              depth + 1
            )
          )
        }
        // 兼容已有的藏品编辑链接，仍由列表打开弹窗，沿用原有权限。
        if (child.name === 'Collect' && !child.meta?.schoolReadOnly) {
          routes.push(
            this.transform(
              {
                ...child,
                path: `${child.path}/editor/:id?`,
                name: 'CollectEditor',
                children: undefined,
                meta: {
                  ...child.meta,
                  title: '藏品资料',
                  isHide: true,
                  keepAlive: false,
                  activePath: child.path
                }
              },
              depth + 1
            )
          )
        }
        return routes
      })
    }

    return converted
  }

  /**
   * 判断是否为一级路由（需要 Layout 包裹）
   */
  private isFirstLevelRoute(route: AppRouteRecord, depth: number): boolean {
    return depth === 0 && (!route.children || route.children.length === 0)
  }

  /**
   * 处理 iframe 类型路由
   */
  private handleIframeRoute(
    targetRoute: ConvertedRoute,
    sourceRoute: AppRouteRecord,
    depth: number
  ): void {
    if (depth === 0) {
      // 顶级 iframe：用 Layout 包裹
      targetRoute.component = this.componentLoader.loadLayout()
      targetRoute.path = this.extractFirstSegment(sourceRoute.path || '')
      targetRoute.name = ''

      targetRoute.children = [
        {
          ...sourceRoute,
          component: this.componentLoader.loadIframe()
        } as ConvertedRoute
      ]
    } else {
      // 非顶级（嵌套）iframe：直接使用 Iframe.vue
      targetRoute.component = this.componentLoader.loadIframe()
    }

    // 记录 iframe 路由
    this.iframeManager.add(sourceRoute)
  }

  /**
   * 处理一级菜单路由
   */
  private handleFirstLevelRoute(
    converted: ConvertedRoute,
    route: AppRouteRecord,
    component: string | undefined
  ): void {
    converted.component = this.componentLoader.loadLayout()
    converted.path = this.extractFirstSegment(route.path || '')
    converted.name = ''
    route.meta.isFirstLevel = true

    converted.children = [
      {
        ...route,
        component: component ? this.componentLoader.load(component) : undefined
      } as ConvertedRoute
    ]
    if (route.name === 'NotificationInbox' && route.path === '/notification') {
      for (const path of ['inbox', 'manage']) {
        converted.children.push({ path, redirect: { name: 'NotificationInbox' } })
      }
    }
    if (route.name === 'Dashboard' && route.path === '/dashboard') {
      for (const path of ['console', 'analysis', 'ecommerce']) {
        converted.children.push({ path, redirect: { name: 'Dashboard' } })
      }
    }
  }

  /**
   * 处理普通路由
   */
  private handleNormalRoute(converted: ConvertedRoute, component: string | undefined): void {
    if (component) {
      converted.component = this.componentLoader.load(component)
    }
  }

  /**
   * 提取路径的第一段
   */
  private extractFirstSegment(path: string): string {
    const segments = path.split('/').filter(Boolean)
    return segments.length > 0 ? `/${segments[0]}` : '/'
  }
}
