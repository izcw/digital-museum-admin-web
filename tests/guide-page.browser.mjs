import { preview } from 'vite'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { testTone } from './guide-audio.mjs'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const server = await preview({
  configFile: false,
  build: { outDir: resolve(process.argv[2]) },
  preview: { host: '127.0.0.1', port: 59916, open: false }
})
let browser
try {
  browser = await chromium.launch({
    channel: 'chrome',
    args: ['--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader']
  })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (r.url().includes('/ai-debug/')) errors.push('unexpected admin call')
  })
  await page.route('**/host.html', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<main style="height:720px"></main>' })
  )
  await page.goto(server.resolvedUrls.local[0] + 'host.html')
  await page.evaluate(async (audio) => {
    const { guidePageVersion, mountGuidePage, guideAccept } = await import(
      '/client-preview/connect.mjs'
    )
    if (!guideAccept.includes('openlipsync=1')) throw Error('missing protocol')
    const turn = {
      turnId: 't1',
      question: '你是谁？',
      answer: '我是阿央。',
      status: 'completed',
      audioReady: true
    }
    const track = await (await fetch('/digital-human/openlipsync/a-yang-idle-01.webm.json')).json()
    const lip = (packet) => ({ type: 'openlipsync', turnId: turn.turnId, segment: 0, packet })
    window.metrics = []
    window.widget = mountGuidePage(document.querySelector('main'), {
      connect(api) {
        const state = {
          guide: {
            id: 'zhi-jin',
            name: '阿央',
            motion: { idle: ['/digital-human/actions/preview/a-yang-idle-01.webm'] }
          },
          mode: 'text',
          turn,
          mediaBase: location.origin + '/'
        }
        api.update(state)
        window.run = () =>
          api.play(
            new Response(
              [
                { type: 'turn', turn },
                lip({ version: 1, neutral: track.neutral }),
                lip({ stepMs: 20, startMs: 0, frames: track.frames.slice(0, 80) }),
                {
                  type: 'audio',
                  index: 0,
                  kind: 'full',
                  text: turn.answer,
                  mime: 'audio/wav',
                  audio
                },
                { type: 'done', turn }
              ]
                .map((e) => JSON.stringify(e))
                .join('\n')
            ),
            state
          )
        return () => {
          window.unsubscribed = true
        }
      },
      action() {},
      metrics: (e) => window.metrics.push(e),
      error: (e) => {
        window.failure = e.message
        console.error(e)
      }
    })
    if (window.widget.version !== guidePageVersion) throw Error('version')
  }, testTone(1.2).toString('base64'))
  await page.waitForFunction(() => window.run || window.failure)
  assert.equal(await page.evaluate(() => window.failure), undefined)
  const f = page.frameLocator('iframe')
  await f.locator('video[data-current=true]').waitFor({ state: 'attached' })
  await page.waitForFunction(() =>
    window.metrics.some((m) => m.type === 'museum-openlipsync-status' && !m.error)
  )
  await page.evaluate(() => window.run())
  await f.getByText('我是阿央。', { exact: false }).first().waitFor()
  await page.waitForFunction(
    () => window.metrics.some((m) => m.voiceOnset !== undefined) || window.failure
  )
  await page.waitForFunction(() => window.metrics.some((m) => m.renderFps > 0), null, {
    timeout: 6000
  })
  const result = await page.evaluate(() => {
    window.widget.destroy()
    return [window.failure, window.unsubscribed, document.querySelectorAll('iframe').length]
  })
  assert.deepEqual(result, [undefined, true, 0])
  assert.deepEqual(errors, [])
  console.log('standalone page OK')
} finally {
  await browser?.close()
  server.httpServer.close()
}
