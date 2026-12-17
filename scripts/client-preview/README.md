# 数字人页面接入

将 client-preview 和 digital-human 放到同一站点的同级目录，保留目录结构。入口是 client-preview/connect.mjs。容器需要有宽高。页面需要同源 HTTP 或 HTTPS，禁止通过 file 协议加载。页面无需安装管理后台、Vue 或 OpenLipSync。版本见 version.json，程序可读取 guidePageVersion。

## 接入示例

宿主提供设备 API 适配器。下例的 device 是宿主对象，负责设备鉴权、会话、取消及音频输入，不把密钥传入页面。askStream 返回原始 Response，不能先消费响应体。

```js
import { mountGuidePage, guideAccept } from './client-preview/connect.mjs'

const widget = mountGuidePage(document.querySelector('#guide'), {
  connect(page, signal) {
    const initial = {
      guide: device.guide,
      mediaBase: new URL('/', location.href).href,
      mode: 'text', phase: 'idle', replyLocale: 'yue-HK'
    }
    page.update(initial)
    return device.onQuestion(async text => {
      const turnId = crypto.randomUUID()
      const startedAt = performance.timeOrigin + performance.now()
      try {
        const response = await device.askStream({text, turnId, accept: guideAccept, signal})
        await page.play(response, {...initial, turn: {turnId, question: text}}, startedAt)
      } catch (error) {
        if (!signal.aborted) console.error(error)
      }
    }) // 返回取消订阅函数
  },
  action: (event, signal) => device.handleAction(event, signal),
  metrics: event => device.report(event),
  error: error => console.error(error)
})
// 离开页面时执行 widget.destroy()
```

guide 包含 id、name、motion，后者按 idle、speaking 等动作组提供可播放 URL 数组。阿央 id 为 zhi-jin。内置标定可用 /digital-human/actions/preview/a-yang-idle-01.webm 和 /digital-human/actions/preview/a-yang-explain-01.webm。其他视频需要相应口型标定和素材读取权限。设备模式使用内置口型素材，不调用管理端的口型接口。

## 服务端约定

- 基础路径 /device-client/guide-runtime。使用已登记设备的访问通道，通过 GET 获取已发布角色。沿用原有设备与访客会话校验。
- POST /turns 使用 request 包含 sessionId、sessionSecret、expectedSchoolId、guideId、turnId、mode、language 以及文本 text 或录音。重合成使用 POST /turns/{id}/speech。携带 guideAccept 请求逐行 JSON，整段交给 page.play。流结束返回本轮结果，音频可能仍在播放。
- 只对当前有效问题调用 play。宿主取消上一轮网络请求并调用 page.stop()，必要时调用 DELETE /turns/{id}/cancel。不要在宿主重复播放音频。action 接收 start、stop、cancel-recording、cancel、compose、feedback、replay-start，反馈失败时拒绝 Promise。metrics 是本地观测事件，按服务端允许的字段映射后上报，禁止原样转发未知字段。
- 已有播放器的宿主改用 page.update、mouth、readAlong、volume 和 saveReplay 发送状态。两种播放方式互斥。设备与后台的登录、录音、访问授权由各自宿主处理。
