# 管理端架构与开发规范

[项目入口](README.md) · [测试与排障](docs/development.md)

## 数据流

Vue 页面通过 src/api 或领域请求模块访问 API；Axios 请求封装负责基础地址、Cookie 与失败处理。Pinia 保存用户、菜单、界面设置及监控等共享状态。后端导航与权限映射进入路由，实际授权仍由服务端执行，按钮隐藏不能代替权限检查。

`src/router/index.ts` 使用 hash history；`routesAlias.ts` 和路由管理模块将服务端菜单组件映射为实际页面。模板页面可以存在于源码但不代表当前账号菜单可访问，也不代表后端具备相同能力。

设备实时状态由 `src/views/device/shared/device-realtime.ts` 及 device-monitor store 消费 `/device-events`。初始列表、详情和失败恢复仍通过 HTTP；不要只验证 WebSocket 已建立就认为数据完整。

## 数据源与持久化

| 数据                                    | 来源                                         |
| --------------------------------------- | -------------------------------------------- |
| 用户、学校、设备、标签、日志、OTA、藏品 | 服务端 API / PostgreSQL 与文件存储           |
| 登录身份                                | HttpOnly 会话 Cookie；前端状态用于展示和路由 |
| AI 配置与版本                           | ai-store / scene-store 的 localStorage       |
| 通知等演示                              | 页面/领域模块内存中的样例状态                |
| 系统外观、工作标签等                    | 对应 Pinia 持久化配置                        |

AI 中读取真实学校候选不会把本地快照自动上传到服务端。二进制预览 object URL 仅当前会话有效，不能作为持久资源地址。

## 生产部署

构建 dist 后由静态服务器托管，推荐同源 HTTPS 代理。API 路径没有统一 `/api` 前缀；代理至少覆盖实际使用的 `/login`、`/currentUser`、`/users`、`/roles`、`/menus`、`/schools`、`/school-admins`、`/devices`、`/device-tags`、`/device-identities`、`/collections`、`/ota`、`/operation-logs`、`/login-logs`，以及文档 `/api`。客户端注册遥测另使用 `/device-client`。完整清单见[接口索引](../api-server/docs/api.md)。

`/device-events` 和数字人实时转写的 `/ai-debug/live-asr` 使用 WebSocket，反代需保留浏览器 Host、Cookie、Origin，并转发 Upgrade 和 Connection。数字人调试的其他 `/ai-debug` 请求使用同一 API 的 HTTP 代理。麦克风采集使用 HTTPS 或 localhost。上传限制至少容纳 500 MiB 文件及 multipart 开销，超时覆盖服务端解包校验；不要把 upload 目录直接公开映射。

本地开发通过 vite.config.ts 将 `/device-identities` 与其他设备管理请求转发到 `VITE_AUTH_API_PROXY_URL`。设备白名单和黑名单依赖此路径。客户端使用的 `/device-client` 仍由设备直连服务端。

跨来源部署设置 VITE_API_URL/VITE_AUTH_API_URL 与服务端 CORS_ORIGIN，保留凭据。后端 Cookie 为 SameSite=Lax、production 下 Secure；跨站部署不能只改 CORS 就假定登录有效。应实际验证 Cookie 与 WebSocket 鉴权，同源部署可减少此类差异。

### 数字人调试播报

Electron 首页和后台调试使用 `src/guide-sdk/GuideConversationStage.vue` 与 `GuideInteractionSettings.vue`。舞台复用客户端的字幕、手势、选区、引用及会话控件；采集、播放器及本轮分析也在 SDK 中维护。后台通过带登录态的接口调试草稿，Electron 主进程以设备身份加载发布目录并转发问答事件。测试方案切换由客户端宿主提供。

后台预览的访客续聊码按当前账户和学校保存在本浏览器。目录只关联续聊码与调试会话 ID，恢复正文时重新调用带登录态的会话接口。刷新时，舞台加载期间只显示加载状态，待预览就绪后再由对话卡片展示已恢复的问答。结束对话会清空舞台与输入草稿，保留原续聊码供同一账户、学校和浏览器恢复。

管理端构建在完整工作区编译 `client-preview`，独立签出管理端时使用随仓预编译的舞台。修改共享交互后，运行管理端构建及 `npm run test:guide-debug`，并同步客户端的 SDK 副本。发布数字人、学校范围、设备认证及问答流协议见 API 工程的 `docs/api.md`。

在数字人「动作」中可将动作组设为待机、录音、回答或手动预览。后台调试只从当前动作草稿选取可播放的视频。实时问答和整段回播共用一个动作播放器，已移除的动作不会因恢复历史记录而重新播放。「形象」图片仅作为素材。未配置动作或视频加载失败时，舞台显示提示，仍可查看问答和收听语音。发布时上传素材并冻结播放顺序，终端按当前对话状态播放该角色的动作。

阿央调试页以原声时钟驱动回播。有本地记录时按录制的动作时间切换，只有归档音频时按当前动作组和动作计划播放。备用视频提前解码下一段的首帧，并预取对应的口型标定。同一动作需要循环时也在备用视频上回到开头。交接时只显示当前视频或其合成画面，轻微的时差通过调整静音动作视频的播放速度消化，原声保持正常语速。

调试面板通过同一 HTTP 请求接收已审核的回答、按顺序到达的音频段及最终轮次分析。反向代理应允许 `application/x-ndjson` 逐行传输，并遵循接口的 `X-Accel-Buffering: no`。首段到达即可播放，余段按原文接续。整轮播放完成后可以收听服务端归档。离开调试或开始下一轮会取消旧请求并释放临时音频。

「本轮分析」跟随当前问答，汇总服务端记录及浏览器观察到的播放事件。未采集到的指标保持为空，完整记录通过已有的对话记录权限查看。

## 开发约定

- Vue 组件使用 Composition API、script setup、明确 Props/Emits；页面组合放 views，跨领域复用放 components。
- 复用现有 ArtSearchBar、ArtTable、表格 hooks、表单校验与请求错误处理，不为新页面另建一套 UI 规范。
- API 字段与后端 DTO/运行时校验一致；加载、空状态、失败、重复提交及权限拒绝都需明确处理。
- 藏品筛选排序与持久化自定义排序分开：时间排序只影响后台查看；自定义拖拽向服务端提交完整顺序，失败回退。
- AI 保存与发布分开；修改草稿不能改变历史快照，不保存模型密钥，不把模拟连接/预演提示成真实成功。
- 不直接编辑生成的自动导入类型，不将 .env、本地密钥、dist、node_modules 或临时证据作为源码提交。
- 保留锁文件和模板许可证。依赖或规则变更应说明用途，避免为文档修改触发全库自动格式化。

`pnpm lint:prettier` 与 `lint:stylelint` 会写文件，不是只读检查；提交钩子也可能修复文件。检查入口见测试指南。
