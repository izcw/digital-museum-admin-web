import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { testTone } from './guide-audio.mjs'
import { verifyGuideStage } from './guide-stage.browser.mjs'
import { verifyGuideVisitors } from './guide-visitors.browser.mjs'
import { publishingEntry, verifyGuidePublication } from './guide-publishing.browser.mjs'
import { measureSpeechRelease, armSpeechRelease } from './guide-speech-latency.browser.mjs'

// Run against the isolated Nest fixture by setting GUIDE_DEBUG_TEST_API_URL to its loopback URL.
// For live latency comparisons also supply GUIDE_DEBUG_PROVIDER_WAV and pass
// --speech-benchmark. GUIDE_DEBUG_BENCH_RUNS controls fresh browser sessions.
const require = createRequire(import.meta.url)
const { chromium } = process.env.PLAYWRIGHT_MODULE
  ? require(process.env.PLAYWRIGHT_MODULE)
  : require(
      require.resolve('playwright', { paths: [process.cwd(), '../../../tools/tm-digicol-dpm'] })
    )
const liveApi =
  process.env.GUIDE_DEBUG_TEST_API_URL && new URL(process.env.GUIDE_DEBUG_TEST_API_URL)
const providerWav = process.env.GUIDE_DEBUG_PROVIDER_WAV
const benchmark = process.argv.includes('--speech-benchmark')
if (benchmark && !providerWav)
  throw new Error('Provide the same reference WAV for each latency run.')
let segmentedFixture
if (providerWav && !liveApi) throw new Error('A local isolated provider fixture is required.')
if (
  liveApi &&
  (liveApi.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(liveApi.hostname))
) {
  throw new Error('The browser regression requires a local isolated Nest fixture.')
}
const useLipSync = process.argv.includes('--openlipsync')
if (useLipSync) {
  // A first visit imports the actual action groups. Never write them to a live server.
  const check =
    liveApi && (await fetch(new URL('/__test/openlipsync', liveApi), { redirect: 'error' }))
  const fixture = check?.ok && (await check.json())
  if (!fixture?.disposable || fixture.driver !== 'OpenLipSync')
    throw Error('Start the isolated Nest fixture with OPENLIPSYNC_TEST_ASSETS=1 first.')
}
const html = useLipSync
  ? '<style>body{margin:0;font:14px system-ui}#app{width:100%;height:100vh;box-sizing:border-box;padding:12px;--art-full-height:calc(100vh - 24px)}a{text-decoration:none;color:#46618b}</style><main id="app"></main><script type="module" src="/@id/debug-test-entry"></script>'
  : '<main id="app" style="width:1200px;height:720px;container-type:size"></main><script type="module" src="/@id/debug-test-entry"></script>'
const entry = `
import {createApp,h} from 'vue'
import {createPinia} from 'pinia'
import {createRouter,createWebHistory} from 'vue-router'
import 'element-plus/dist/index.css'
import Panel from '/src/views/ai/digital/detail/${useLipSync ? 'index' : 'GuideDebugPanel'}.vue'
import {useUserStore} from '/src/store/modules/user.ts'
import {guideConfiguration} from '/src/views/ai/shared/scene-store.ts'
import {aiState} from '/src/views/ai/shared/ai-store.ts'
const pinia=createPinia()
const router=createRouter({history:createWebHistory(),routes:[
 {path:'/debug-test',name:'AiDigitalList',component:{render:()=>null}},
 {path:'/debug-test/:id',name:'AiDigitalDetail',component:Panel},
 {path:'/ai/conversation',name:'AiConversationRecords',meta:{conversationAccess:['sessions','turns']},component:{render:()=>null}}
]})
const guideId=new URLSearchParams(location.search).get('guide')==='li-bai'?'li-bai':'zhi-jin'
const app=createApp({render:()=>${useLipSync} ? h(Panel) : h(Panel,{guideId})})
app.use(pinia);app.use(router)
useUserStore().setUserInfo({userId:42,schoolId:7,userName:'fixture'})
window.fixtureVisitScope=(userId,schoolId)=>useUserStore().setUserInfo({userId,schoolId,userName:'fixture'})
guideConfiguration(guideId).speech={modelId:0,language:'Chinese',voiceId:${JSON.stringify(process.env.GUIDE_DEBUG_TEST_VOICE || 'fixture')},voiceName:'测试音色'}
if(${useLipSync}) guideConfiguration(guideId).speech.voicesByLanguage=Object.fromEntries(
  ['Chinese','Chinese,Yue','English'].map(locale=>[locale,{voiceId:'fixture',voiceName:'测试音色'}])
)
const library=aiState.knowledge.find(base=>aiState.resourcesByBase[base.id]?.some(f=>f.segments?.length))
if(library) {
  const emptyId=Math.max(...aiState.knowledge.map(b=>b.id))+1
  aiState.knowledge.push({...library,id:emptyId,name:'空白测试知识库'})
  guideConfiguration('zhi-jin').scenes[0].knowledgeIds=[library.id,emptyId]
}
await router.isReady()
app.mount('#app')`
process.env.VITE_AUTH_API_URL = '/'
const vite = await createServer({
  server: {
    // Stable fixture even when a developer is editing the running admin app.
    watch: null,
    hmr: false,
    port: 0,
    strictPort: false,
    host: '127.0.0.1',
    open: false,
    ...(liveApi && {
      proxy: {
        '/guide-runtime': { target: liveApi.origin, changeOrigin: true },
        '/dialogue-policy': { target: liveApi.origin, changeOrigin: true },
        '/conversation-records': { target: liveApi.origin, changeOrigin: true },
        '/content-vectors': { target: liveApi.origin, changeOrigin: true },
        '/ai-debug/live-asr': { target: liveApi.origin, changeOrigin: false, ws: true },
        '/ai-debug': { target: liveApi.origin, changeOrigin: true }
      }
    })
  },
  plugins: [
    {
      name: 'debug-test-fixture',
      resolveId: (id) => (['debug-test-entry', 'guide-publishing-entry'].includes(id) ? id : null),
      load: (id) =>
        id === 'debug-test-entry'
          ? entry
          : id === 'guide-publishing-entry'
            ? publishingEntry
            : null,
      configureServer(server) {
        if (!liveApi) {
          // A regression session must never read or mutate the developer's saved action playlists.
          server.middlewares.use((req, res, next) => {
            const path = req.url.split('?')[0]
            if (path.startsWith('/guide-runtime/drafts/') && req.method === 'GET') {
              res.setHeader('Content-Type', 'application/json')
              return res.end(JSON.stringify({ scope: 7, revision: 1, content: [] }))
            }
            if (path === '/dialogue-policy/debug-error-scripts') {
              res.setHeader('Content-Type', 'application/json')
              return res.end('[]')
            }
            if (path.startsWith('/conversation-records/records/')) {
              res.writeHead(404).end()
              return
            }
            next()
          })
        }
        server.middlewares.use('/ai-debug/turns', (req, res, next) => {
          if (segmentedFixture && req.method === 'POST' && req.url === '/')
            segmentedFixture(req, res)
          else next()
        })
        server.middlewares.use('/debug-test', (_req, res) => {
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(html)
        })
      }
    }
  ]
})
let browser
async function run() {
  await vite.listen()
  const origin = 'http://127.0.0.1:' + vite.httpServer.address().port
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']
  })
  if (useLipSync) {
    if (!liveApi) throw new Error('The OpenLipSync test requires the isolated local Nest fixture.')
    const { verifyOpenLipSync } = await import('./guide-lipsync.browser.mjs')
    return verifyOpenLipSync(browser, origin)
  }
  if (process.argv.includes('--visitors-only')) return verifyGuideVisitors(browser, origin)
  if (!providerWav) await verifyGuidePublication(browser, origin)
  if (process.argv.includes('--publish-only')) return
  if (!providerWav) await verifyGuideStage(browser, origin)
  if (!providerWav && !liveApi) await verifyGuideVisitors(browser, origin)
  if (benchmark) {
    const runs = Number(process.env.GUIDE_DEBUG_BENCH_RUNS || 3)
    assert.ok(Number.isSafeInteger(runs) && runs > 0 && runs <= 20)
    for (let n = 1; n <= runs; n++) {
      const context = await browser.newContext({
        permissions: ['microphone'],
        viewport: { width: 1440, height: 900 }
      })
      try {
        const page = await context.newPage()
        page.setDefaultTimeout(30000)
        page.setDefaultNavigationTimeout(60000)
        await verifySpeechProvider(page, origin, providerWav, n)
      } finally {
        await context.close()
      }
    }
    return
  }
  const page = await browser.newPage({
    permissions: ['microphone'],
    viewport: { width: 1440, height: 900 }
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.setDefaultTimeout(30000)
  page.setDefaultNavigationTimeout(60000)
  if (providerWav) {
    await verifySpeechProvider(page, origin, providerWav)
    assert.deepEqual(errors, [])
  } else if (liveApi) {
    await verifyNest(page, origin)
    assert.deepEqual(errors, [])
    console.log(
      'Passed Nest/browser integration for all four modes, playback, cached replay and memory across guides.'
    )
  } else {
    const requests = [],
      reports = [],
      cancellations = [],
      sessions = new Map()
    let socketStart,
      pcmParts = [],
      currentCaption = '',
      liveUnavailable = false
    await page.route('**/content-vectors/libraries/*', (route) =>
      route.fulfill({ json: { revision: 'indexed' } })
    )
    await page.routeWebSocket('**/ai-debug/live-asr', (socket) => {
      socket.onMessage((raw) => {
        if (typeof raw === 'string') {
          const event = JSON.parse(raw)
          if (event.type === 'start') {
            socketStart = event
            pcmParts = []
            if (liveUnavailable)
              socket.send(JSON.stringify({ type: 'error', message: '转写服务不可用' }))
            else socket.send(JSON.stringify({ type: 'ready' }))
          }
          if (event.type === 'finish')
            socket.send(
              JSON.stringify({ type: 'final', text: '陶器有多重', receipt: 'fixture-ticket' })
            )
        } else {
          pcmParts.push(raw)
          socket.send(
            JSON.stringify({
              type: 'caption',
              text: currentCaption || (pcmParts.length < 2 ? '陶器' : '陶器有多重'),
              confirmedLength: 2
            })
          )
        }
      })
    })
    await page.addInitScript(() => {
      if (window.parent !== window) return
      navigator.mediaDevices.enumerateDevices = async () => [
        { kind: 'audioinput', label: '默认输入', deviceId: 'default' },
        { kind: 'audioinput', label: '通讯输入', deviceId: 'communications' },
        { kind: 'audioinput', label: 'WordForum USB', deviceId: 'usb-fixture' },
        { kind: 'audiooutput', label: '扬声器', deviceId: 'speaker-fixture' }
      ]
      navigator.mediaDevices.getUserMedia = async (constraints) => {
        window.microphoneConstraint = constraints.audio.deviceId
        if (window.deferMic) {
          await new Promise((resolve) => (window.grantMic = resolve))
          window.deferMic = false
        }
        const context = new AudioContext(),
          tone = context.createOscillator(),
          gain = context.createGain(),
          sink = context.createMediaStreamDestination()
        gain.gain.value = window.muteMic ? 0 : 0.003
        window.fixtureVolume = (value) => (gain.gain.value = value)
        tone.connect(gain).connect(sink)
        tone.start()
        await context.resume()
        return sink.stream
      }
    })
    const wav = testTone()
    await page.route('**/conversation-records/records/*/*', async (route) => {
      const [sessionId, id] = new URL(route.request().url()).pathname.split('/').slice(-2)
      const turn = sessions.get(sessionId)?.find((item) => item.turnId === id)
      await route.fulfill({
        json: turn
          ? {
              ...turn,
              sessionId,
              id,
              schoolName: '测试学校',
              deviceCode: '调试机',
              guideName: '阿央',
              sessionStartedAt: ''
            }
          : {}
      })
    })
    await page.route('**/ai-debug/**', async (route) => {
      const req = route.request(),
        url = new URL(req.url())
      if (url.pathname.startsWith('/ai-debug/guides/zhi-jin/mouth/'))
        return route.fulfill({ status: 404, json: { message: '测试环境没有口型服务' } })
      if (segmentedFixture && req.method() === 'POST' && url.pathname === '/ai-debug/turns')
        return route.continue()
      if (url.pathname.endsWith('/speech')) {
        await route.fulfill({ contentType: 'audio/wav', body: wav })
      } else if (url.pathname.endsWith('/playback')) {
        reports.push({ ...req.postDataJSON(), turnId: url.pathname.split('/').at(-2) })
        await route.fulfill({ json: { ok: true } })
      } else if (url.pathname.endsWith('/cancel')) {
        const id = url.pathname.split('/').at(-2)
        cancellations.push(id)
        for (const turns of sessions.values()) {
          const turn = turns.find((t) => t.turnId === id)
          if (turn)
            Object.assign(turn, { status: 'failed', errorMessage: '本轮已取消。', answer: '' })
        }
        await route.fulfill({ json: { cancelled: true } })
      } else if (url.pathname.includes('/sessions/')) {
        await route.fulfill({ json: { turns: sessions.get(url.pathname.split('/').at(-1)) || [] } })
      } else {
        const type = req.headers()['content-type']
        let input, file, recognitionAudio
        if (type.includes('multipart/form-data')) {
          const form = await new Response(req.postDataBuffer(), {
            headers: { 'Content-Type': type }
          }).formData()
          input = JSON.parse(form.get('request'))
          file = form.get('audio')
          recognitionAudio = form.get('asrAudio')
        } else input = req.postDataJSON().request
        requests.push({ input, file, recognitionAudio })
        const turns = sessions.get(input.sessionId) || []
        const number = turns.find((t) => t.turnId === input.turnId)?.number || turns.length + 1
        const failed = input.text === '请重试' && !input.retry
        const turn = {
          turnId: input.turnId,
          sessionId: input.sessionId,
          number,
          status: failed ? 'failed' : 'completed',
          question: input.text || '录音转写',
          answer: failed ? '' : '已核实：' + (input.text || '录音提问'),
          audioReady: false,
          userMessage: failed ? '暂时无法回答，请重试。' : undefined,
          errorMessage: failed ? '模型暂不可用' : undefined
        }
        sessions.set(input.sessionId, [...turns.filter((t) => t.turnId !== input.turnId), turn])
        if (input.text === '请取消') await new Promise((resolve) => setTimeout(resolve, 800))
        await route.fulfill({ json: turn }).catch(() => {})
      }
    })
    await page.goto(origin + '/debug-test')
    await page.getByText('调试设置', { exact: true }).waitFor()
    const iframe = page.frameLocator('iframe')
    assert.equal(
      await page.locator('.mode-panel').getByRole('button', { name: '开始录音' }).count(),
      0
    )
    const microphones = page.getByRole('combobox', { name: '录音麦克风' })
    await microphones.selectOption({ label: 'WordForum USB' })
    assert.deepEqual(await microphones.locator('option').allTextContents(), [
      '浏览器默认麦克风',
      'WordForum USB'
    ])
    await iframe.getByRole('button', { name: '开始录音' }).click()
    try {
      await iframe.getByRole('button', { name: '结束录音' }).waitFor()
    } catch (error) {
      throw new Error(
        '启动录音后的面板状态：' +
          (await page.locator('body').innerText()) +
          '；页面错误：' +
          errors.join('、'),
        { cause: error }
      )
    }
    await iframe.getByText('陶器有多重', { exact: true }).waitFor()
    assert.deepEqual(await page.evaluate(() => window.microphoneConstraint), {
      exact: 'usb-fixture'
    })
    await page.getByRole('meter', { name: '麦克风输入电平' }).waitFor()
    const activeFlow = page.getByRole('region', { name: '整轮流程耗时' })
    await activeFlow.getByRole('button', { name: '录音', exact: true }).waitFor()
    const elapsedHeader = await activeFlow.locator('header').first().innerText()
    await page.waitForFunction(
      (previous) => document.querySelector('.flow header')?.innerText !== previous,
      elapsedHeader
    )
    assert.equal(await activeFlow.locator('.zero-label').count(), 0)
    const bars = iframe.locator('.is-recording .recording-wave i')
    const scale = () =>
      bars.nth(2).evaluate((el) => el.offsetHeight / el.parentElement.offsetHeight)
    assert.ok(
      await bars.evaluateAll(
        (items) => items.length === 5 && items.every((el) => el.offsetHeight >= el.offsetWidth)
      )
    )
    const quiet = await scale()
    await page.evaluate(() => window.fixtureVolume(0.4))
    const changed = Date.now() + 3000
    while ((await scale()) < quiet + 0.25 && Date.now() < changed) await page.waitForTimeout(50)
    assert.ok((await scale()) > quiet + 0.25, 'wave height must follow actual PCM energy')
    const subtitles = [iframe.locator('.voice-transcript'), page.locator('.live-caption')]
    const passage = '博物馆的藏品记录着不同时代的故事。'
    for (const [text, overflowing] of [
      [passage.repeat(16), true],
      [passage.repeat(24) + '刚刚补充的内容。', true],
      ['陶器有多重', false]
    ]) {
      currentCaption = text
      await Promise.all(
        subtitles.map((subtitle) => verifyCaptionViewport(subtitle, text, overflowing))
      )
    }
    await activeFlow.getByRole('button', { name: '实时转写', exact: true }).waitFor()
    await activeFlow.getByRole('button', { name: '字幕纠正', exact: true }).waitFor()
    await iframe.getByRole('button', { name: '结束录音' }).click()
    await iframe.getByText('已核实：录音提问', { exact: true }).first().waitFor()
    assert.equal(requests[0].input.mode, 'voice')
    assert.ok(requests[0].file.size > 0 && requests[0].input.durationMs >= 250)
    assert.equal(requests[0].file.type, 'audio/wav')
    const submitted = Buffer.from(await requests[0].file.arrayBuffer())
    assert.equal(submitted.readUInt32LE(24), 16000)
    assert.deepEqual(submitted.subarray(44), Buffer.concat(pcmParts))
    assert.equal(requests[0].input.liveAsrReceipt, 'fixture-ticket')
    assert.equal(socketStart.turnId, requests[0].input.turnId)
    assert.equal(socketStart.sessionId, requests[0].input.sessionId)
    await activeFlow.locator('.zero-label').waitFor()
    await page.waitForFunction(() => document.querySelector('audio[aria-label="回答语音"]')?.ended)
    await page.waitForFunction(
      () => !document.querySelector('.flow header')?.textContent.includes('进行中')
    )
    const finalElapsed = await activeFlow.locator('header').first().innerText()
    await page.waitForTimeout(250)
    assert.equal(await activeFlow.locator('header').first().innerText(), finalElapsed)
    const session = requests[0].input.sessionId
    await page.getByText('文本问答', { exact: true }).click()
    await page.getByRole('radio', { name: '英语', exact: true }).check()
    await page.getByRole('textbox', { name: '文字提问' }).fill('之前聊了什么？')
    await page.getByRole('textbox', { name: '文字提问' }).press('Enter')
    await iframe.getByText('已核实：之前聊了什么？', { exact: true }).first().waitFor()
    assert.equal(requests.at(-1).input.sessionId, session)
    assert.equal(requests.at(-1).input.language, 'en-US')
    assert.equal(requests.at(-1).input.knowledge, undefined)
    assert.equal(await page.getByRole('link', { name: '查看本轮记录' }).count(), 0)
    const settingsHeight = () =>
      page.locator('.question-settings').evaluate((el) => el.offsetHeight)
    const textModeHeight = await settingsHeight()
    assert.equal(requests.at(-1).input.collectionIds, undefined)
    await page.getByText('合成讲解', { exact: true }).click()
    assert.equal(await settingsHeight(), textModeHeight)
    await page.getByRole('textbox', { name: '讲解稿' }).fill('欢迎参观。')
    await page.getByRole('button', { name: '生成讲解' }).click()
    await iframe.getByText('已核实：欢迎参观。', { exact: true }).first().waitFor()
    assert.equal(requests.at(-1).input.mode, 'narration')
    await page.getByText('上传录音', { exact: true }).click()
    assert.equal(await settingsHeight(), textModeHeight)
    await page
      .locator('input[type=file]')
      .setInputFiles({ name: '录音.wav', mimeType: 'audio/wav', buffer: wav })
    await page.getByRole('button', { name: '提交录音提问' }).click()
    await iframe.getByText('已核实：录音提问', { exact: true }).first().waitFor()
    assert.equal(requests.at(-1).input.mode, 'upload')
    assert.equal(requests.at(-1).file.size, wav.length)
    const normalizedUpload = requests.at(-1).recognitionAudio
    assert.equal(normalizedUpload.type, 'audio/wav')
    assert.equal(Buffer.from(await normalizedUpload.arrayBuffer()).readUInt32LE(24), 16000)
    await page.getByText('文本问答', { exact: true }).click()
    const text = page.getByRole('textbox', { name: '文字提问' })
    await text.fill('请重试')
    await text.press('Enter')
    await page.getByRole('alert').filter({ hasText: '暂时无法回答，请重试。' }).waitFor()
    assert.equal(await page.getByText('模型暂不可用', { exact: true }).isVisible(), false)
    await page.getByText('查看错误详情', { exact: true }).click()
    await page.getByText('模型暂不可用', { exact: true }).waitFor()
    await page.getByRole('button', { name: '重试本轮' }).click()
    await iframe.getByText('已核实：请重试', { exact: true }).first().waitFor()
    assert.deepEqual(
      requests.slice(-2).map((r) => r.input.turnId),
      [requests.at(-1).input.turnId, requests.at(-1).input.turnId]
    )
    assert.equal(requests.at(-1).input.retry, true)
    await text.fill('请取消')
    await text.press('Enter')
    await page.getByRole('button', { name: '取消', exact: true }).click()
    await page.getByText('本轮已取消。', { exact: true }).waitFor()
    assert.equal(cancellations.length, 1)
    await page.reload()
    await iframe.getByText('本轮已取消。', { exact: true }).first().waitFor()
    await page.getByRole('button', { name: '新对话' }).click()
    await page.getByText('文本问答', { exact: true }).click()
    await text.fill('新的访客')
    await text.press('Enter')
    await iframe.getByText('已核实：新的访客', { exact: true }).first().waitFor()
    assert.notEqual(requests.at(-1).input.sessionId, session)
    assert.ok(reports.some((r) => Number.isFinite(r.firstSoundMs)))
    assert.ok(reports.some((r) => Number.isFinite(r.firstAnswerText)))
    await page.getByText('语音交互', { exact: true }).click()
    const voiceKey = iframe.getByRole('button', { name: '开始录音' })
    const box = await voiceKey.boundingBox()
    const initialCount = requests.length
    await page.evaluate(() => (window.deferMic = true))
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.waitForFunction(() => typeof window.grantMic === 'function')
    await page.mouse.up()
    await page.getByText('已松开语音键，等待麦克风就绪。').filter({ visible: true }).waitFor()
    await page.evaluate(() => window.grantMic())
    await page
      .getByText('麦克风已就绪，请再次按住说话，或轻点舞台麦克风录音。')
      .filter({ visible: true })
      .waitFor()
    assert.equal(requests.length, initialCount, 'consent alone must not submit a released press')
    await page.mouse.down()
    await iframe.getByText('陶器有多重', { exact: true }).waitFor()
    await page.waitForTimeout(300)
    await page.mouse.move(box.x - 20, box.y)
    await page.mouse.up()
    await iframe.getByText('已核实：录音提问', { exact: true }).first().waitFor()
    assert.equal(requests.length, initialCount + 1, 'release outside the key must submit once')
    await page.waitForFunction(() => document.querySelector('audio[aria-label="回答语音"]')?.ended)
    await voiceKey.waitFor()
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
    const touchBox = await voiceKey.boundingBox()
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: touchBox.x + touchBox.width / 2, y: touchBox.y + touchBox.height / 2 }]
    })
    await iframe.getByText('陶器有多重', { exact: true }).waitFor()
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
    await page
      .getByText('录音已中断，请再次按住说话，或轻点舞台麦克风录音。')
      .filter({ visible: true })
      .waitFor()
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false })
    await cdp.detach()
    assert.equal(requests.length, initialCount + 1, 'an interrupted hold must not submit audio')
    await page.evaluate(() => (window.muteMic = true))
    const before = requests.length
    await iframe.getByRole('button', { name: '开始录音' }).click()
    await iframe.getByRole('button', { name: '结束录音' }).waitFor()
    await page.waitForTimeout(500)
    await iframe.getByRole('button', { name: '结束录音' }).click()
    await page.getByRole('alert').filter({ hasText: '没有检测到麦克风声音' }).waitFor()
    assert.equal(requests.length, before)
    const settings = page.locator('.mode-panel > summary')
    await settings.click()
    await page
      .locator('.collapsed-mic-status')
      .filter({ hasText: '没有检测到麦克风声音' })
      .waitFor()
    await settings.click()
    liveUnavailable = true
    await page.evaluate(() => (window.muteMic = false))
    await iframe.getByRole('button', { name: '开始录音' }).click()
    await page
      .getByText('转写服务不可用。停止后将使用录音转写。')
      .waitFor()
      .catch(async (cause) => {
        throw new Error(
          '实时转写降级时的面板状态：' + (await page.locator('.mode-panel').innerText()),
          { cause }
        )
      })
    await page.waitForTimeout(500)
    await iframe.getByRole('button', { name: '结束录音' }).click()
    await iframe.getByText('已核实：录音提问', { exact: true }).first().waitFor()
    assert.equal(requests.at(-1).input.liveAsrReceipt, undefined)
    const activeSession = requests.at(-1).input.sessionId
    const savedTurns = sessions.get(activeSession)
    const partialSpeech = {
      turnId: 'historical-partial-speech',
      sessionId: activeSession,
      number: savedTurns.length + 1,
      status: 'completed',
      question: '分段播报记录',
      answer: '第一段。第二段。',
      audioReady: false,
      trace: {
        inputMode: 'text',
        analytics: {
          timelineOriginAt: 1000,
          stageRanges: { understanding: { start: 1010, end: 1050 } },
          speechError: '余文合成失败。',
          firstSound: 368,
          answerTextParts: [
            { kind: 'opening', readyMs: 50, chars: 4 },
            { kind: 'remainder', readyMs: 180, chars: 4 }
          ],
          synthesisParts: [
            { kind: 'opening', status: 'success', durationMs: 200 },
            { kind: 'remainder', status: 'failed' }
          ],
          usage: { total: 0 }
        }
      }
    }
    const recordedSpeech = {
      ...partialSpeech,
      turnId: 'voice-release-timeline',
      trace: {
        ...partialSpeech.trace,
        inputMode: 'voice',
        analytics: { ...partialSpeech.trace.analytics, audioMs: 2000 }
      }
    }
    savedTurns.push(recordedSpeech, partialSpeech)
    savedTurns.push({
      turnId: 'old-recognition-failure',
      sessionId: activeSession,
      number: savedTurns.length + 1,
      status: 'failed',
      question: '等待语音转写',
      errorMessage: '调试语音识别模型尚未配置。',
      userMessage: '今次未能完成回答，請等一陣再試。'
    })
    // History can arrive before the player. Only the actual player may show it.
    let allowPreview
    const previewGate = new Promise((resolve) => {
      allowPreview = resolve
    })
    await page.route(
      '**/client-preview/index.html*',
      async (route) => {
        await previewGate
        await route.continue()
      },
      { times: 1 }
    )
    const historicalNotice = '上次录音未能转写，可以使用当前的模型重新录制。'
    try {
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.getByRole('alert').filter({ hasText: historicalNotice }).waitFor()
      assert.equal(
        (await page.locator('.preview-status').innerText()).trim(),
        '正在加载一体机预览…'
      )
      assert.equal(await page.locator('.fallback-transcript').count(), 0)
    } finally {
      allowPreview()
    }
    await iframe.getByText(historicalNotice, { exact: true }).first().waitFor()
    const originalMessage = page.getByText('调试语音识别模型尚未配置。', { exact: true })
    assert.equal(await originalMessage.isVisible(), false)
    await page.getByText('查看错误详情', { exact: true }).click()
    await originalMessage.waitFor()
    await page.evaluate(() => (window.muteMic = true))
    await page.getByRole('button', { name: '重新录制' }).click()
    await iframe.getByRole('button', { name: '结束录音' }).waitFor()
    await page.waitForTimeout(450)
    await iframe.getByRole('button', { name: '结束录音' }).click()
    await page.getByRole('alert').filter({ hasText: '没有检测到麦克风声音' }).waitFor()
    assert.equal(
      await originalMessage.count(),
      0,
      'do not show a previous failure under a new recording'
    )
    assert.equal(await iframe.getByText(historicalNotice, { exact: true }).count(), 0)
    await page.getByLabel('本次调试记录').selectOption(savedTurns.at(-1).turnId)
    await page.getByRole('alert').filter({ hasText: historicalNotice }).waitFor()
    const analysis = page.getByRole('region', { name: '本轮问答详情' })
    const tabs = analysis.getByRole('tab')
    assert.deepEqual(await tabs.allTextContents(), [
      '本轮分析',
      '问答与引用',
      '录音转写',
      '调用链路'
    ])
    await page.getByLabel('本次调试记录').selectOption(recordedSpeech.turnId)
    await analysis.locator('.release').waitFor()
    assert.equal(await analysis.locator('.zero-label').innerText(), '0 s')
    const grouped = await page.evaluate(async () => {
      const { turnTimeline } = await import('/src/guide-sdk/turnTimeline.ts')
      const step = (stage, time) => ({
        stage,
        startedAt: new Date(time).toISOString(),
        durationMs: 3
      })
      return turnTimeline({
        startedAt: new Date(1020).toISOString(),
        steps: [step('读取对话配置', 1030), step('保存提问记录', 1090)],
        analytics: {
          timelineOriginAt: 1000,
          firstSound: 120,
          answerTextParts: [
            { kind: 'opening', readyMs: 35 },
            { kind: 'remainder', readyMs: 88 }
          ],
          playSegment1StartMs: 120,
          playSegment1EndMs: 180,
          playSegment2StartMs: 180,
          playSegment2EndMs: 230
        }
      }).rows.map((row) => [row.label, row.spans[0].start])
    })
    assert.deepEqual(grouped, [
      ['读取对话配置', 30],
      ['首段文字', 55],
      ['其余文字', 108],
      ['保存提问记录', 90],
      ['播放 · 第1段', 120],
      ['播放 · 第2段', 180]
    ])
    const currentCode = await page.locator('.visit-controls output').innerText()
    assert.match(currentCode, /^[A-Z0-9]{12}$/)
    await analysis.locator('.session-info').getByText(currentCode, { exact: true }).waitFor()
    await analysis.locator('.session-info').getByText(activeSession, { exact: true }).waitFor()
    const voiceStage = analysis.getByRole('button', { name: '首次出声', exact: true })
    await voiceStage.hover()
    await page.mouse.wheel(0, -240)
    await voiceStage.click()
    const stagePanel = page.getByRole('dialog', { name: '首次出声详情' })
    await stagePanel.getByText(/发生于 368 毫秒/).waitFor()
    await stagePanel.getByRole('button', { name: '关闭阶段详情' }).click()
    assert.equal(await analysis.getByRole('button', { name: '显示全部' }).count(), 0)
    await page.getByLabel('本次调试记录').selectOption(partialSpeech.turnId)
    const activeTab = analysis.getByRole('tab', { selected: true })
    assert.equal(await activeTab.innerText(), '本轮分析')
    await analysis.getByRole('tab', { name: '问答与引用' }).click()
    await analysis.getByText(partialSpeech.question, { exact: true }).waitFor()
    await analysis.getByRole('tab', { name: '录音转写' }).click()
    await analysis.getByRole('heading', { name: '原始录音' }).waitFor()
    await analysis.getByRole('tab', { name: '调用链路' }).click()
    await analysis.getByRole('tab', { name: '本轮分析' }).click()
    assert.equal(
      await analysis.locator('.kpis div').filter({ hasText: '首次出声' }).locator('dd').innerText(),
      '368 ms'
    )
    const timeline = analysis.getByRole('region', { name: '整轮流程耗时' })
    const stageRows = timeline.locator('.stage-row')
    assert.deepEqual(await stageRows.locator('.stage-label').allTextContents(), [
      '模型响应',
      '首段文字',
      '其余文字',
      '首次出声'
    ])
    assert.equal(await stageRows.locator('.stage-label svg').count(), 4)
    assert.ok(
      await stageRows.evaluateAll((rows) => {
        const colors = rows.map((row) => getComputedStyle(row.querySelector('.stage-label')).color)
        return (
          new Set(colors).size === rows.length &&
          rows.every((row, i) => {
            const bar = getComputedStyle(row.querySelector('.track button'))
            return (
              bar.borderRadius === '0px' &&
              bar.transform === 'none' &&
              bar.backgroundColor === colors[i]
            )
          })
        )
      })
    )
    const modelSpan = timeline.getByRole('button', { name: /模型响应.*耗时 40 毫秒/ })
    await modelSpan.hover()
    {
      const tip = page.getByRole('tooltip')
      await tip.filter({ hasText: '10 毫秒 → 50 毫秒，耗时 40 毫秒' }).waitFor()
      const plot = timeline.locator('.plot')
      const area = await plot.boundingBox(),
        box = await tip.boundingBox()
      assert.ok(
        box.x + box.width <= area.x ||
          box.x >= area.x + area.width ||
          box.y + box.height <= area.y ||
          box.y >= area.y + area.height
      )
      await timeline.locator('.cursor').waitFor()
      const horizontal = timeline.locator('.cursor-horizontal')
      await horizontal.waitFor()
      const barBounds = await modelSpan.boundingBox()
      const lineBounds = await horizontal.boundingBox()
      assert.ok(Math.abs(lineBounds.y - (barBounds.y + barBounds.height / 2)) <= 2)
      await modelSpan.focus()
      await modelSpan.press('Escape')
      await tip.waitFor({ state: 'hidden' })
      await horizontal.waitFor({ state: 'hidden' })
      const ticks = timeline.locator('.axis i')
      const full = await ticks.allTextContents()
      await page.mouse.wheel(0, -240)
      await timeline.getByRole('button', { name: '显示全部' }).waitFor()
      const zoom = await ticks.allTextContents()
      assert.notDeepEqual(zoom, full)
      const tickValue = (text) => Number(text.replace(/[^0-9.]/g, ''))
      await page.keyboard.down('Control')
      await page.mouse.wheel(0, 100)
      await page.keyboard.up('Control')
      await page.waitForFunction(
        (v) => document.querySelector('.debug-turn-detail .axis i')?.textContent !== v,
        zoom[0]
      )
      const pan = await ticks.allTextContents()
      assert.ok(tickValue(pan[0]) > tickValue(zoom[0]))
      assert.ok(
        Math.abs(tickValue(pan[2]) - tickValue(pan[0]) - tickValue(zoom[2]) + tickValue(zoom[0])) <=
          1
      )
      const laneBounds = await timeline.locator('.lanes').first().boundingBox()
      const x = laneBounds.x + laneBounds.width / 2,
        y = laneBounds.y + laneBounds.height / 2
      await page.mouse.move(x, y)
      await page.mouse.down({ button: 'right' })
      await tip.waitFor({ state: 'hidden' })
      await page.mouse.move(x + laneBounds.width / 5, y, { steps: 4 })
      await page.mouse.up({ button: 'right' })
      const dragged = await ticks.allTextContents()
      assert.ok(
        tickValue(dragged[0]) < tickValue(pan[0]),
        'right drag pans opposite pointer motion'
      )
      await timeline.getByRole('button', { name: '显示全部' }).click()
      assert.deepEqual(await ticks.allTextContents(), full)
    }
    await page.getByRole('button', { name: '重新合成' }).waitFor()
    await page
      .getByRole('alert')
      .filter({ hasText: partialSpeech.trace.analytics.speechError })
      .waitFor()
    await page.waitForFunction(() => {
      const bounds = document.querySelector('.preview-stage').getBoundingClientRect()
      const panel = document.querySelector('.mode-panel').getBoundingClientRect()
      return Math.abs(panel.top - bounds.top - (bounds.bottom - panel.bottom)) <= 1
    })
    await page.locator('#app').evaluate((host) => {
      host.style.width = '540px'
      host.style.height = '304px'
    })
    await page.waitForFunction(() => {
      const bounds = document.querySelector('.preview-stage').getBoundingClientRect()
      const panel = document.querySelector('.mode-panel').getBoundingClientRect()
      const question = document.querySelector('.question-settings').getBoundingClientRect()
      const details = document.querySelector('.session-analysis').getBoundingClientRect()
      const analysis = document.querySelector('.debug-turn-detail')
      return (
        panel.left >= bounds.left &&
        Math.abs(panel.top - bounds.top - (bounds.bottom - panel.bottom)) <= 1 &&
        question.right < details.left &&
        analysis.scrollWidth <= analysis.clientWidth + 1
      )
    })
    await page.getByRole('button', { name: '新对话' }).click()
    await analysis.getByText('提交提问或讲解稿后可查看本轮分析。').waitFor()
    assert.equal(await analysis.locator('.key-metrics').count(), 0)
    assert.deepEqual(errors, [])
    console.log(
      'Passed browser checks for four modes, knowledge, language, archive, audio metrics, retry, cancel and session recovery.'
    )
    await verifyEarlyPlayback(page, wav, reports)
    await verifyIncompletePlayback(page, wav, reports)
    assert.deepEqual(errors, [])
  }
}
try {
  await run()
} finally {
  await browser?.close()
  await vite.close()
}

async function verifyCaptionViewport(locator, text, overflowing) {
  await locator.filter({ hasText: text }).waitFor({ timeout: 5000 })
  const metrics = await locator.evaluate(async (el) => {
    const deadline = performance.now() + 3000
    while (el.scrollHeight - el.clientHeight - el.scrollTop > 1 && performance.now() < deadline) {
      await new Promise(requestAnimationFrame)
    }
    const style = getComputedStyle(el)
    return {
      scrollTop: el.scrollTop,
      range: el.scrollHeight - el.clientHeight,
      height: el.clientHeight,
      horizontalRange: el.scrollWidth - el.clientWidth,
      text: el.textContent.trim(),
      hidesScrollbar:
        style.scrollbarWidth === 'none' ||
        getComputedStyle(el, '::-webkit-scrollbar').display === 'none' ||
        style.overflowY === 'hidden',
      hasBorder: [
        style.borderTopWidth,
        style.borderBottomWidth,
        style.borderLeftWidth,
        style.borderRightWidth
      ].some((width) => parseFloat(width) > 0)
    }
  })
  assert.equal(metrics.text, text, 'keep the complete provider caption, including its beginning')
  assert.equal(
    metrics.range > 1,
    overflowing,
    `only long captions exceed the viewport (range ${metrics.range}px, height ${metrics.height}px)`
  )
  assert.ok(Math.abs(metrics.scrollTop - metrics.range) <= 1, 'the latest line must remain visible')
  assert.ok(metrics.horizontalRange <= 1, 'the caption must wrap inside the viewport')
  assert.ok(metrics.hidesScrollbar && !metrics.hasBorder, 'subtitle chrome must stay hidden')
}

async function verifyEarlyPlayback(page, wav, reports) {
  let releaseTail
  const tail = new Promise((resolve) => {
    releaseTail = resolve
  })
  const question = '验证分段播报。'
  segmentedFixture = async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const { request } = JSON.parse(Buffer.concat(chunks))
    const turn = {
      turnId: request.turnId,
      sessionId: request.sessionId,
      status: 'completed',
      question,
      answer: '前半段。后半段。',
      audioReady: false
    }
    res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' })
    const send = (event) => res.write(JSON.stringify(event) + '\n')
    const audio = (index) => ({
      type: 'audio',
      index,
      kind: index ? 'remainder' : 'opening',
      text: index ? '后半段。' : '前半段。',
      mime: 'audio/wav',
      audio: wav.toString('base64')
    })
    send({ type: 'turn', turn })
    send(audio(0))
    await tail
    send(audio(1))
    send({ type: 'done', turn: { ...turn, audioReady: true } })
    res.end()
  }
  try {
    const before = reports.length
    await page.getByText('文本问答', { exact: true }).click()
    const box = page.getByRole('textbox', { name: '文字提问' })
    await box.fill(question)
    await box.press('Enter')
    const media = page.locator('audio[aria-label="回答语音"]')
    await media.waitFor()
    await page.waitForFunction(
      () => {
        const el = document.querySelector('audio[aria-label="回答语音"]')
        return el?.currentTime > 0 || el?.ended
      },
      undefined,
      { timeout: 10000 }
    )
    const first = await media.getAttribute('src')
    assert.ok(first.startsWith('blob:'))
    assert.ok(
      !reports.slice(before).some((r) => r.readyMs !== undefined),
      'first segment is not full audio readiness'
    )
    await page.evaluate(() => {
      window.testPlayingClips = []
      document.querySelector('audio[aria-label="回答语音"]').addEventListener('playing', (e) => {
        window.testPlayingClips.push(e.target.currentSrc)
      })
    })
    const durationReport = page.waitForRequest(
      (req) => req.url().endsWith('/playback') && Number.isFinite(req.postDataJSON()?.durationMs)
    )
    releaseTail()
    await page.waitForFunction(
      (firstUrl) =>
        window.testPlayingClips.some((url) => url.startsWith('blob:') && url !== firstUrl),
      first
    )
    await page.waitForFunction(() =>
      document.querySelector('audio[aria-label="回答语音"]')?.src.endsWith('/speech')
    )
    assert.equal(
      (await durationReport).postDataJSON().durationMs,
      1000,
      'the two half-second WAV segments must report their combined duration'
    )
    const flow = page.getByRole('region', { name: '整轮流程耗时' })
    for (const n of [1, 2])
      await flow.getByRole('button', { name: '播放 · 第' + n + '段', exact: true }).waitFor()
    assert.equal(await flow.locator('.stage-label').filter({ hasText: '首次出声' }).count(), 0)
    console.log('Verified ordered playback before the remaining audio was available.')
  } finally {
    releaseTail()
    segmentedFixture = undefined
  }
}

async function verifyIncompletePlayback(page, wav, reports) {
  const reason = '后续分段合成失败。'
  let turnId
  segmentedFixture = async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const { request } = JSON.parse(Buffer.concat(chunks))
    turnId = request.turnId
    const turn = {
      turnId,
      sessionId: request.sessionId,
      status: 'completed',
      question: request.text,
      answer: '第一段。第二段。',
      audioReady: false
    }
    // Deliver the failure in the same network frame as the playable opening.
    const events = [
      { type: 'turn', turn },
      {
        type: 'audio',
        index: 0,
        kind: 'opening',
        text: '第一段。',
        mime: 'audio/wav',
        audio: wav.toString('base64')
      },
      { type: 'done', turn: { ...turn, trace: { analytics: { speechError: reason } } } }
    ]
    res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' })
    res.end(events.map((event) => JSON.stringify(event)).join('\n') + '\n')
  }
  try {
    await page.evaluate((message) => {
      function observeCanPlay(event) {
        if (
          !event.target.matches?.('audio[aria-label="回答语音"]') ||
          !event.target.currentSrc.startsWith('blob:')
        )
          return
        window.failureVisibleAtCanPlay = [...document.querySelectorAll('[role="alert"]')].some(
          (alert) => alert.textContent.includes(message)
        )
        document.removeEventListener('canplay', observeCanPlay, true)
      }
      document.addEventListener('canplay', observeCanPlay, true)
    }, reason)
    const box = page.getByRole('textbox', { name: '文字提问' })
    await box.fill('验证尾段合成失败。')
    const played = page.waitForResponse(
      (res) =>
        res.url().endsWith('/' + turnId + '/playback') &&
        res.request().postDataJSON()?.playbackMs > 0
    )
    await box.press('Enter')
    await page.getByRole('alert').filter({ hasText: reason }).waitFor()
    await played
    assert.equal(
      await page.evaluate(() => window.failureVisibleAtCanPlay),
      true,
      'the incomplete result was already known when the opening became playable'
    )
    const metrics = reports.filter((report) => report.turnId === turnId)
    assert.ok(
      metrics.some((report) => Number.isFinite(report.firstSoundMs)),
      'the opening really played, so its first sound remains measurable'
    )
    assert.ok(
      metrics.every((report) => report.readyMs === undefined && report.durationMs === undefined),
      'an incomplete recording cannot report full readiness or full duration'
    )
    await page.getByRole('button', { name: '重新合成' }).waitFor()
  } finally {
    segmentedFixture = undefined
  }
}

async function streamedTurn(response) {
  assert.ok(response.ok(), 'turn HTTP ' + response.status())
  assert.match(response.headers()['content-type'], /application\/x-ndjson/)
  const events = (await response.text())
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
  assert.equal(events.at(-1).type, 'done', events.at(-1).message)
  const clips = events.filter((event) => event.type === 'audio')
  assert.deepEqual(
    clips.map((clip) => clip.index),
    clips.map((_, index) => index)
  )
  return {
    turn: events.at(-1).turn,
    clips,
    textFrames: events.filter((event) => event.type === 'text')
  }
}

// Opt-in only. The dedicated loopback API owns the model configuration.
async function verifySpeechProvider(page, origin, file, benchmarkRun) {
  if (benchmarkRun) await page.addInitScript(measureSpeechRelease)
  if (process.env.GUIDE_DEBUG_TEST_COOKIE_FILE) {
    const cookie = JSON.parse(await readFile(process.env.GUIDE_DEBUG_TEST_COOKIE_FILE, 'utf8'))
    await page
      .context()
      .addCookies([
        { name: cookie.name, value: cookie.value, url: origin, httpOnly: true, sameSite: 'Lax' }
      ])
  }
  await page.route('**/__test/public-speech.wav', (r) =>
    r.fulfill({ path: file, contentType: 'audio/wav' })
  )
  await page.addInitScript(() => {
    if (window.parent !== window) return
    navigator.mediaDevices.getUserMedia = async () => {
      const context = new AudioContext()
      const buffer = await context.decodeAudioData(
        await (await fetch('/__test/public-speech.wav')).arrayBuffer()
      )
      const source = context.createBufferSource(),
        sink = context.createMediaStreamDestination()
      source.buffer = buffer
      source.connect(sink)
      await context.resume()
      source.onended = () => {
        window.publicSpeechFinished = true
      }
      source.start(context.currentTime + 0.6)
      return sink.stream
    }
  })
  await page.goto(origin + '/debug-test')
  const frame = page.frameLocator('iframe')
  const captions = []
  page.on('websocket', (socket) => {
    if (!socket.url().endsWith('/ai-debug/live-asr')) return
    socket.on('framereceived', ({ payload }) => {
      const event = JSON.parse(String(payload))
      if (event.type === 'caption' && event.text.trim()) captions.push(event.text.trim())
    })
  })
  const recorded = page.waitForResponse(
    (r) => r.url().endsWith('/ai-debug/turns') && r.request().method() === 'POST',
    { timeout: 150000 }
  )
  // A caption check can fail before the real turn exists. Keep waiters from masking that assertion.
  recorded.catch(() => {})
  const start = Date.now()
  const micButton = frame.getByRole('button', { name: '开始录音' })
  if (benchmarkRun) {
    // The stage appears before the administration adapter finishes mounting.
    await page.locator('iframe.client-screen.ready').waitFor()
    await page.getByRole('combobox', { name: '录音麦克风' }).waitFor()
    await micButton.hover()
    await page.mouse.down()
  } else await micButton.click()
  const subtitle = frame.locator('.voice-transcript')
  let caption = ''
  while (!benchmarkRun && Date.now() - start < 15000) {
    const visible = (await subtitle.allTextContents()).join('')
    caption = captions.find((text) => visible.includes(text)) || ''
    if (caption) break
    await page.waitForTimeout(40)
  }
  if (!benchmarkRun)
    assert.ok(
      caption,
      'the stage must display actual ASR text while the microphone is still recording'
    )
  const firstCaptionMs = Date.now() - start
  await page.waitForFunction(() => window.publicSpeechFinished)
  if (benchmarkRun) {
    await page.evaluate(armSpeechRelease)
    await page.mouse.up()
  } else await frame.getByRole('button', { name: '结束录音' }).click()
  const response = await recorded
  assert.ok(response.ok(), 'turn status ' + response.status())
  const { turn, clips, textFrames } = await streamedTurn(response)
  assert.equal(turn.status, 'completed', turn.errorMessage)
  assert.ok(turn.question && !turn.question.includes('等待语音转写'))
  assert.ok(turn.answer)
  assert.equal(textFrames.at(-1)?.text, turn.answer)
  const request = response.request()
  const form = await new Response(request.postDataBuffer(), {
    headers: { 'Content-Type': request.headers()['content-type'] }
  }).formData()
  const submitted = JSON.parse(form.get('request'))
  assert.ok(submitted.liveAsrReceipt, 'confirmed live transcription must reach the turn')
  assert.ok(!submitted.chatCredential && !submitted.speechCredential)
  assert.ok(turn.trace?.steps.some((step) => step.detail === '已采用本轮实时转写终稿'))
  const bytes = clips.reduce((sum, clip) => sum + Buffer.from(clip.audio, 'base64').length, 0)
  assert.ok(bytes > 44)
  await page.waitForFunction(
    () => {
      const audio = document.querySelector('audio[aria-label="回答语音"]')
      return audio && !audio.error && (audio.currentTime > 0 || audio.ended)
    },
    undefined,
    { timeout: 15000 }
  )
  await frame.locator('.answer-rich-text').filter({ hasText: turn.answer }).waitFor()
  if (benchmarkRun) {
    await page.waitForFunction(() => Boolean(window.speechReleaseMetrics.ended), undefined, {
      timeout: 120000
    })
    const m = await page.evaluate(() => window.speechReleaseMetrics)
    const firstVisible = m.visible.find(({ text }) => text && turn.answer.startsWith(text))
    assert.ok(
      m.release && firstVisible && m.playing && m.canplay,
      'missing browser timing ' + JSON.stringify(m)
    )
    const ms = (value) => (value == null ? null : Math.round(value - m.release))
    const analytics = turn.trace?.analytics || {}
    console.log(
      'SPEECH_LATENCY ' +
        JSON.stringify({
          run: benchmarkRun,
          accept: request.headers()['accept'],
          question: turn.question,
          answerLength: [...turn.answer].length,
          firstVisibleMs: ms(firstVisible.time),
          firstPlayingMs: ms(m.playing),
          playbackStalls: m.stalls.length,
          readyMs: ms(m.canplay),
          postMs: ms(m.post),
          finalAsrMs: ms(m.asrFinal),
          clipCount: clips.length,
          textFrames: textFrames.length,
          wire: m.wire.map((e) => ({ ...e, time: ms(e.time) })),
          providerFirstTextMs: analytics.providerFirstTextMs,
          inputReviewed: analytics.inputReviewEndMs,
          candidateMs: analytics.openingCandidateMs,
          approvedMs: analytics.openingApprovedMs,
          fullReviewEndMs: analytics.fullReviewEndMs,
          speechQueueMs: analytics.speechQueueMs,
          firstSynthesisMs: analytics.synthesisParts?.[0]?.durationMs
        })
    )
    return
  }
  console.log(
    JSON.stringify({
      firstCaptionMs,
      caption,
      question: turn.question,
      answer: turn.answer,
      replyLocale: turn.trace.answerLanguage,
      visibleTextFrames: textFrames.length,
      models: turn.trace?.steps
        ?.filter((s) => s.model)
        .map((s) => ({ stage: s.stage, model: s.model })),
      ttsType: clips[0].mime,
      audioBytes: bytes
    })
  )
}

async function verifyNest(page, origin) {
  const iframe = page.frameLocator('iframe')
  const until = (suffix, method) =>
    page.waitForResponse(
      (r) => new URL(r.url()).pathname.endsWith(suffix) && r.request().method() === method,
      { timeout: 45000 }
    )
  async function ask(text) {
    await page.getByRole('button', { name: '文本问答', exact: true }).click()
    const box = page.getByRole('textbox', { name: '文字提问' })
    await box.fill(text)
    const [result] = await Promise.all([until('/ai-debug/turns', 'POST'), box.press('Enter')])
    assert.equal(result.status(), 200, await result.text())
    const { turn, clips } = await streamedTurn(result)
    assert.equal(turn.status, 'completed', turn.errorMessage)
    await iframe.getByText(turn.answer, { exact: true }).first().waitFor()
    return { turn, clips }
  }
  async function answerAudio(response) {
    if (!response.ok())
      assert.fail('Speech HTTP ' + response.status() + ' ' + (await response.text()))
    assert.match(response.headers()['content-type'], /^audio\//)
    const data = await response.body()
    assert.ok(data.length > 44)
    await page.waitForFunction(() => {
      const audio = document.querySelector('audio[aria-label="回答语音"]')
      return audio?.readyState >= 2 && !audio.error
    })
    return data
  }
  await page.goto(origin + '/debug-test')
  const prompt = '陶器上的纹饰是什么样的？'
  const { turn: first, clips } = await ask(prompt)
  assert.equal(first.guideName, '阿央')
  assert.equal(first.answer, '这是一件刻有纹饰的陶器。')
  assert.equal(clips.length, 1, 'short reply should be synthesized once')
  const original = Buffer.from(clips[0].audio, 'base64')
  assert.ok(original.length > 44)
  await page.goto(origin + '/debug-test?guide=li-bai')
  await page.getByRole('button', { name: '播放回答' }).waitFor()
  const [cached] = await Promise.all([
    until('/speech', 'GET'),
    page.getByRole('button', { name: '播放回答' }).click()
  ])
  assert.deepEqual(await answerAudio(cached), original)
  const { turn: recall } = await ask('我第一次问的是什么？')
  assert.equal(recall.sessionId, first.sessionId)
  assert.equal(recall.number, first.number + 1)
  assert.equal(recall.guideName, '李白')
  assert.ok(recall.answer.includes(prompt), recall.answer)
  await page.getByRole('button', { name: '语音交互', exact: true }).click()
  await iframe.getByRole('button', { name: '开始录音' }).click()
  await iframe.getByRole('button', { name: '结束录音' }).waitFor()
  await page.waitForTimeout(500)
  const [recorded] = await Promise.all([
    until('/ai-debug/turns', 'POST'),
    iframe.getByRole('button', { name: '结束录音' }).click()
  ])
  const { turn: voice } = await streamedTurn(recorded)
  assert.ok(voice.question?.trim())
  assert.equal(voice.status, 'completed', voice.errorMessage)
  await page.getByRole('button', { name: '合成讲解', exact: true }).click()
  await page.getByRole('textbox', { name: '讲解稿' }).fill('欢迎参观陶器展。')
  const [narrated] = await Promise.all([
    until('/ai-debug/turns', 'POST'),
    page.getByRole('button', { name: '生成讲解' }).click()
  ])
  const { turn: narration } = await streamedTurn(narrated)
  assert.equal(narration.answer, '欢迎参观陶器展。')
  await page.getByRole('button', { name: '上传录音', exact: true }).click()
  await page.locator('input[type=file]').setInputFiles({
    name: clips[0].mime === 'audio/mpeg' ? '陶器.mp3' : '陶器.wav',
    mimeType: clips[0].mime,
    buffer: original
  })
  const [uploaded] = await Promise.all([
    until('/ai-debug/turns', 'POST'),
    page.getByRole('button', { name: '提交录音提问' }).click()
  ])
  const { turn: upload } = await streamedTurn(uploaded)
  assert.equal(upload.status, 'completed', upload.errorMessage)
  assert.equal(upload.question, voice.question)
  assert.equal(upload.sessionId, recall.sessionId)
}
