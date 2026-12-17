# 数字博物馆管理后台

基于 Art Design Pro 扩展的 Vue 3 / TypeScript Web 管理端，使用 Vite 7、Element Plus、Pinia、Vue Router、Axios、Tailwind CSS 与 ECharts。服务 API 由相邻 api-server 提供；依赖版本以 package.json 和锁文件为准。

## 核心功能与实现边界

| 领域 | 当前状态 |
| --- | --- |
| 系统 | 登录、用户、角色、菜单、登录/操作日志对接 API |
| 学校与设备 | 学校及管理员、学校关联、设备标签、身份黑名单、遥测与实时刷新对接 API |
| 藏品 | 资料和资源编辑、DMC ZIP 导入、藏宝、排序、发布/下架、模型与 G-code 管理对接 API |
| OTA | 单 EXE 上传、下载、按学校/灰度发布、定时任务、暂停/恢复/取消和结果查看对接 API |
| AI 与数字人 | 本地草稿、模型/知识/提示词/话术配置、按学校发布快照和固定情境预演；尚无真实推理、服务端发布存储或客户端下发 |
| 通知中心 | 读取设备离线状态、非示例告警及客户端反馈，支持按账号标记已读。补货、打印异常和安全告警依赖实际设备上报 |
| 部分设备/模板页 | 存在本地演示状态与模板页面，不应当作已接通后端或实际硬件能力 |

AI 配置保存在当前浏览器，不支持多人数据同步；学校候选使用真实接口，也不等于 AI 发布已形成设备分发链路。

## 本地开发

package.json 要求 Node.js >=20.19.0、pnpm >=8.8.0；安装时还须满足锁定依赖的版本要求，可使用 Node 24。此工程未声明 packageManager，不应套用 Client 的固定版本来改写锁文件。

```powershell
pnpm install --frozen-lockfile
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
pnpm dev
```

命令在 `CloudService/admin-web/` 执行。默认地址 `http://localhost:3636`，实际以 Vite 输出为准。先按[服务端说明](../api-server/README.md)准备 API、数据库、Redis、管理员和菜单数据。

## 配置与构建

Vite 读取 `.env` 及 `.env.development` / `.env.production`；本机覆盖使用对应 `.local` 文件。修改开发配置后重启，生产配置变更后重新构建。

| 变量                                             | 用途                                     |
| ------------------------------------------------ | ---------------------------------------- |
| `VITE_PORT`                                      | 开发端口，现有配置 3636                  |
| `VITE_BASE_URL`                                  | 静态资源部署路径，默认 /                 |
| `VITE_ACCESS_MODE`                               | 当前 backend 权限导航                    |
| `VITE_API_URL` / `VITE_AUTH_API_URL`             | 浏览器请求基础地址，当前使用同源相对路径 |
| `VITE_API_PROXY_URL` / `VITE_AUTH_API_PROXY_URL` | 开发代理上游，默认 http://127.0.0.1:3535 |
| `VITE_VERSION`                                   | 构建显示版本                             |

VITE 变量会进入浏览器产物，不保存数据库密码或服务端密钥。锁屏加密字段不应作为秘密保护机制。

```powershell
pnpm build   # vue-tsc + vite build，输出 dist/
pnpm serve   # 本地预览，不是生产代理
```

生产将 dist 发布到静态服务器，业务 API 与 `/device-events` 转发至 API 服务。当前使用 `createWebHashHistory()`，`#` 后路由不由服务器解析，无需按 history 模式为每个业务页面重写 URL；部署子目录仍需正确配置 base 和静态文件路径。代理路径、Cookie 与现存开发代理缺口见[架构与部署](ARCHITECTURE.md)。

## 目录结构

```text
src/api/                  请求封装（含 collections）
src/router/               路由、别名、动态权限导航
src/store/                Pinia 全局状态
src/utils/http/           通用请求与错误处理
src/views/system/         用户、权限、日志
src/views/school/         学校与管理员
src/views/device/         设备、身份、标签、监控与 OTA
src/views/content/collect/ 藏品与资源编辑
src/views/ai/shared/       AI 本地状态、场景与发布规则
src/views/notification/   客户端事件通知中心
src/components/           复用基础及业务组件
scripts/、tests/          回归与开发工具
docs/                     领域说明与测试指南
```

## 文档导航

- [架构、开发规范与生产部署](ARCHITECTURE.md)
- [AI 配置与当前边界](docs/ai-admin-design.md)
- [测试与排障](docs/development.md)
- [API 索引](../api-server/docs/api.md)、[藏品规则](../api-server/docs/collections.md)、[OTA 发布](../api-server/docs/ota-exe-upload.md)

## 许可

保留 Art Design Pro 的 [MIT 许可证](LICENSE) 与原有版权声明。模板更新日志不作为本项目版本历史或功能依据。
