# 开发验证与排障

[项目入口](../README.md)

## 检查命令

在 admin-web 执行：

```powershell
pnpm exec vue-tsc --noEmit
pnpm exec eslint src/views/device/version/index.vue  # 替换为实际变更文件
pnpm build
node scripts/test-ai-admin.cjs
node scripts/test-ai-scenes.cjs
pnpm exec tsx --test tests/collection-order.test.ts
```

没有统一 `pnpm test` 脚本；不要将不存在的命令写入交付流程。AI 两项回归仅验证本地配置模型。`pnpm build` 包含类型检查。

藏品拖拽浏览器专项：运行 `node scripts/test-collection-drag.mjs`，打开其输出的隔离地址，验证跟手、重排、保存和失败回退；脚本替换藏品 API，不写真实藏品，结束后关闭服务。正常开发不会加载该替身。

`pnpm lint:prettier`、`pnpm lint:stylelint`、`pnpm fix` 会修改文件；只读检查可使用 `pnpm exec prettier --check <文件>`。Husky/lint-staged 在提交时可能修复暂存文件，提交前检查差异。

## 手工联调

- 登录、退出、会话过期及权限变更后重新登录。
- 学校/账号增删改、学校停用与权限范围；使用专用测试数据。
- 设备列表、标签、身份、学校关联、断网后遥测恢复和 WebSocket。
- 藏品导入、发布/下架、图片及模型、完整排序保存、客户端刷新；G-code 上传不等于真实打印。
- OTA 草稿上传、范围选择、预约时间、任务控制与目标版本首屏确认；安装验收见客户端测试指南。

## 排障

| 现象                   | 检查                                                         |
| ---------------------- | ------------------------------------------------------------ |
| 登录失败/刷新后 401    | API、Redis、请求基础地址、Cookie、HTTPS 与 CORS              |
| 菜单不可见             | 当前角色、服务端导航、VITE_ACCESS_MODE、路由组件映射         |
| 身份接口返回 HTML/404  | vite.config.ts 未代理 /device-identities，见架构说明         |
| 设备监控不更新         | HTTP 查询与 /device-events 鉴权、代理 Upgrade、设备上报      |
| 数字人另一浏览器不可见 | 当前只存 localStorage，无服务端同步                          |
| 文件预览刷新失效       | 本地 object URL 不是持久资源地址                             |
| 预约发布时间不同       | 浏览器按本地时区展示，核对系统时区和实际时间值               |
| 藏品拖拽失败           | 当前是否自定义排序、完整 ID 集合、服务端响应，失败应恢复顺序 |

只改 Markdown 时核对链接、目录、命令与源码即可；不要据此声称业务测试、部署或硬件验收已经通过。
