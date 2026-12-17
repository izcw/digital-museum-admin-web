import assert from 'node:assert/strict'
import { join } from 'node:path'
import { mkdir, writeFile } from 'node:fs/promises'

const speech = '妈妈带我去博物馆，我们一起看看这件展品吧。'
const explain = '66914f05ab465bf5ccac8d0c3049003557aa60fa4ddb6823de002d12c29ed9a1'
const folder = process.env.OPENLIPSYNC_SCREENSHOTS
const recording = process.env.OPENLIPSYNC_FRAMES

// Optional evidence for the first narration. Both halves come from the stage's
// comparison canvas. Align the images to the answer clock for muxing with the fixture MP3.
async function prepareRecording(page) {
  await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 240
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#142238'
    ctx.fillRect(0, 0, 640, 240)
    ctx.textAlign = 'center'
    ctx.font = '500 17px "Microsoft YaHei", sans-serif'
    ctx.fillStyle = '#f3f6fb'
    ctx.fillText('原动作', 160, 223)
    ctx.fillStyle = '#68ead4'
    ctx.fillText('OpenLipSync · 精细渲染', 480, 223)
    function onPlaying({ target: answer }) {
      if (!(answer instanceof HTMLAudioElement) || !answer.matches('audio[aria-label="回答语音"]'))
        return
      document.removeEventListener('playing', onPlaying, true)
      window.recordedPair = []
      const draw = () => {
        if (answer.ended) return
        // Index by the same media time that drives the lip poses. Recording
        // costs nothing in regular runs and cannot capture other page content.
        const index = Math.floor(answer.currentTime * 30)
        if (!window.recordedPair[index]) {
          const pair = document
            .querySelector('iframe')
            .contentDocument.querySelector('.lip-compare canvas')
          ctx.drawImage(pair, 0, 0)
          ctx.fillStyle = '#142238'
          ctx.fillRect(319, 0, 2, 192)
          window.recordedPair[index] = canvas.toDataURL('image/webp', 0.98).split(',')[1]
        }
        requestAnimationFrame(draw)
      }
      draw()
    }
    document.addEventListener('playing', onPlaying, true)
  })
}

export async function verifyOpenLipSync(browser, origin) {
  if (folder) await mkdir(folder, { recursive: true })
  const context = await browser.newContext({
    viewport: { width: 1600, height: 900 },
    permissions: ['microphone']
  })
  const page = await context.newPage()
  page.setDefaultTimeout(45000)
  const errors = []
  if (process.env.OPENLIPSYNC_DIST === '1') {
    await page.route(
      /\/(client-preview\/index\.html|assets\/[\w.-]+\.(js|css))(\?|$)/,
      async (route) => {
        const path = new URL(route.request().url()).pathname
        if (!/^\/(client-preview\/index\.html|assets\/[\w.-]+\.(js|css))$/.test(path))
          return route.fallback()
        return route.fulfill({ path: join('dist', path) })
      }
    )
  }
  const metrics = {}
  const continuity = []
  const requests = []
  let draft = 'bundled'
  page.on('request', (r) => requests.push(new URL(r.url()).pathname))
  page.on('request', (r) => {
    if (!r.url().endsWith('/playback')) return
    const { mouthDriveStart, mouthFrameReady, voiceOnset, mouthFirstOpen, firstSound } =
      r.postDataJSON()
    const row = (metrics[r.url().split('/').at(-2)] ??= {})
    for (const [key, value] of Object.entries(r.postDataJSON())) {
      if (key.startsWith('lip')) row[key] = value
    }
    for (const [key, value] of Object.entries({
      mouthDriveStart,
      mouthFrameReady,
      voiceOnset,
      mouthFirstOpen,
      firstSound
    }))
      if (Number.isFinite(value)) row[key] = value
  })
  page.on('pageerror', (e) => {
    console.error('uncaught', e.message)
    errors.push(e.message)
  })
  page.on('console', (msg) => {
    if (['error', 'warning'].includes(msg.type())) console.log('console', msg.text().slice(0, 230))
  })
  page.on('response', (r) => {
    const path = new URL(r.url()).pathname
    if (r.status() >= 400) console.log(r.status(), r.request().method(), path)
  })
  await page.route('**/guide-runtime/drafts/actions-zhi-jin', (route) => {
    if (draft === 'bundled') return route.continue()
    return route.fulfill({
      json: {
        revision: 1,
        scope: 17,
        content:
          draft === 'empty'
            ? []
            : [
                ['idle', draft],
                ['speaking', explain]
              ].map(([phase, digest]) => ({
                id: phase,
                phase,
                builtin: true,
                name: phase,
                videos: [{ id: phase, name: phase, source: '/guide-runtime/assets/' + digest }]
              }))
      }
    })
  })
  await page.addInitScript(() => {
    window.events = []
    window.audioEvents = []
    for (const type of [
      'play',
      'canplay',
      'playing',
      'waiting',
      'stalled',
      'ended',
      'pause',
      'error',
      'abort',
      'emptied'
    ]) {
      document.addEventListener(
        type,
        (e) => {
          const a = e.target
          if (!(a instanceof HTMLAudioElement)) return
          window.audioEvents.push({
            type: e.type,
            time: a.currentTime,
            duration: a.duration,
            error: a.error?.code,
            ready: a.readyState,
            paused: a.paused,
            ended: a.ended,
            at: Math.round(performance.now())
          })
        },
        true
      )
    }
    const draw = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      draw.call(this, image, ...args)
      // Read the actual WebGL back buffer during presentation. Do not force
      // preserveDrawingBuffer or alter the renderer for the test.
      if (!window.arm || !this.canvas.closest('.lip-compare')) return
      const out = image.dataset.driver === 'OpenLipSync'
      if (!out && args[4] !== 0) return
      const tmp = document.createElement('canvas')
      tmp.width = image.videoWidth || image.naturalWidth || image.width
      tmp.height = image.videoHeight || image.naturalHeight || image.height
      draw.call(tmp.getContext('2d'), image, 0, 0)
      if (out) {
        window.result = tmp
        window.arm = false
        window.pair = this.canvas.toDataURL()
      } else window.source = tmp
    }
    addEventListener('message', ({ data, origin }) => {
      if (!data || origin !== location.origin) return
      if (data.type === 'museum-guide-mouth-v1') {
        const { run, kind, value, packet, turnId } = data
        window.events.push({
          run,
          kind,
          turnId,
          time: value?.timeMs,
          pose: !!value?.pose,
          count: packet?.frames?.length,
          segment: value?.segment ?? data.segment,
          at: performance.now()
        })
      }
      if (['museum-mouth-painted', 'museum-openlipsync-status', 'museum-openlipsync-meter'].includes(data.type))
        window.events.push(data)
    })
  })
  const frame = page.frameLocator('iframe')
  const output = frame.locator('canvas[data-driver=OpenLipSync]')
  const audio = page.locator('audio[aria-label="回答语音"]')
  const capture = async (name) => {
    if (folder) await page.screenshot({ path: join(folder, name + '.png') })
  }
  const comparisons = {}
  const measure = async (name) => {
    await output.evaluate(() => {
      window.arm = true
    })
    await page.waitForFunction(
      () => document.querySelector('iframe').contentWindow.arm === false,
      undefined,
      { timeout: 2400 }
    )
    const { image, ...stats } = await output.evaluate((canvas) => {
      const source = document.querySelector('video[data-current="true"]')
      const [w, h] = [canvas.width, canvas.height]
      const tmp = document.createElement('canvas')
      tmp.width = w
      tmp.height = h
      const ctx = tmp.getContext('2d', { willReadFrequently: true })
      const imageData = (element) => {
        ctx.clearRect(0, 0, w, h)
        ctx.drawImage(element, 0, 0)
        return ctx.getImageData(0, 0, w, h).data
      }
      const a = imageData(window.source),
        b = imageData(window.result)
      let alpha = 0,
        changed = 0,
        delta = 0,
        body = 0,
        max = 0
      for (let i = 0; i < a.length; i += 4) {
        alpha += Math.abs(a[i + 3] - b[i + 3])
        const d = Math.max(...[0, 1, 2].map((c) => Math.abs(a[i + c] - b[i + c])))
        if (i / 4 / w > 0.27 * h && d > 9) body++
        if (d > 9) changed++
        max = Math.max(max, d)
        delta += d
      }
      const pos = source.getBoundingClientRect(),
        rect = canvas.getBoundingClientRect()
      return {
        visible: getComputedStyle(canvas).visibility,
        w,
        h,
        quality: canvas.dataset.quality,
        alpha,
        changed,
        delta,
        body,
        max,
        offset: Math.max(...['x', 'y', 'width', 'height'].map((k) => Math.abs(pos[k] - rect[k]))),
        image: window.pair
      }
    })
    if (folder)
      await writeFile(join(folder, name + '.png'), Buffer.from(image.split(',')[1], 'base64'))
    console.log('measure', name, JSON.stringify(stats))
    assert.equal(stats.alpha, 0)
    assert.equal(stats.body, 0)
    assert.ok(stats.offset < 0.1)
    comparisons[name] = stats
    return stats
  }
  const archive = frame.getByRole('button', { name: '重新播报整段回答' })
  const generate = page.getByRole('button', { name: '生成讲解' })
  const quality = page.getByLabel('口型合成方案')
  const group = page.getByLabel('播报动作')
  const compare = page.getByRole('button', { name: '嘴部对比' })
  const cancel = page.getByRole('button', { name: '取消', exact: true })
  const warm = async (inspect = true, restoredId) => {
    const ready = page
      .waitForResponse((r) => r.url().endsWith('/mouth/driver'), { timeout: 60000 })
      .catch(() => null)
    const url = origin + '/debug-test/zhi-jin?section=debug'
    if (restoredId) {
      // Simulate a cold player with a fast session response on refresh.
      let release
      const loaded = new Promise((resolve) => {
        release = resolve
      })
      await page.route(
        /\/(?:client-preview\/assets\/index|assets\/kioskPreview)-[\w-]+\.js$/,
        async (route) => {
          await loaded
          await route.fallback()
        },
        { times: 1 }
      )
      try {
        const session = page.waitForResponse(/\/ai-debug\/sessions\/[\da-f-]+$/i)
        await page.goto(url, { waitUntil: 'domcontentloaded' })
        assert.equal((await (await session).json()).turns.at(-1).turnId, restoredId)
        await page.locator('.preview-status').waitFor()
        await page.evaluate(
          () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        )
        assert.equal(
          (await page.locator('.preview-status').innerText()).trim(),
          '正在加载一体机预览…'
        )
        if (folder) {
          // A regular Playwright screenshot waits for fonts in the still-blocked iframe.
          const client = await context.newCDPSession(page)
          try {
            const { data } = await client.send('Page.captureScreenshot')
            await writeFile(join(folder, '刷新时.png'), Buffer.from(data, 'base64'))
          } finally {
            await client.detach()
          }
        }
        assert.equal(await page.locator('.preview-status button').count(), 0)
      } finally {
        release()
      }
    } else await page.goto(url)
    await page
      .getByRole('navigation', { name: '数字人详情菜单' })
      .getByRole('link', { name: '调试' })
      .waitFor()
    await page.getByText('调试设置', { exact: true }).waitFor()
    const driver = await (await ready).json()
    assert.equal(driver.ready, true)
    assert.equal(driver.version, 1)
    assert.match(driver.engineVersion, /^\d+\.\d+\.\d+$/)
    if (draft === 'empty') {
      await frame.getByText('请先在「动作」中添加视频').waitFor()
      assert.equal(await page.locator('.lip-controls').count(), 0)
      return
    }
    await output.waitFor({ state: 'attached' })
    const title = page.locator('.lip-title[data-state="ready"]')
    await title.waitFor()
    await title.getByText('v' + driver.engineVersion, { exact: true }).waitFor()
    assert.equal(await output.getAttribute('data-version'), driver.engineVersion)
    assert.equal(await page.locator('.lip-rates').count(), 0)
    if (!inspect) return
    await compare.click()
    await frame.locator('.lip-compare').waitFor({ state: 'visible' })
  }
  const run = async (line = speech, lang = 'zh-CN', expectTrack = true) => {
    await page.getByRole('button', { name: '合成讲解', exact: true }).click()
    await page.getByRole('textbox', { name: '讲解稿' }).fill(line)
    const [res] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().endsWith('/ai-debug/turns') && r.request().method() === 'POST'
      ),
      generate.click()
    ])
    assert.equal(res.status(), 200)
    const events = (await res.text())
      .trim()
      .split('\n')
      .map((s) => JSON.parse(s))
    const packets = events.filter((e) => e.type === 'openlipsync').map((e) => e.packet)
    const turn = events.at(-1).turn
    assert.equal(turn?.status, 'completed', events.at(-1).message)
    assert.equal(turn.answer, line)
    if (!expectTrack) {
      assert.equal(packets.length, 0)
      return turn.turnId
    }
    // The next clip may be queued before the worker has emitted the first
    // clip's header. Validate ordering within each segment.
    const clips = events.filter((e) => e.type === 'audio')
    assert.ok(clips.length > 0)
    for (const clip of clips) {
      const blocks = events
        .filter((e) => e.type === 'openlipsync' && e.segment === clip.index)
        .map((e) => e.packet)
      assert.ok(blocks[0]?.pending)
      assert.equal(blocks[1]?.language, lang)
      assert.ok(blocks.at(-1)?.done)
      assert.ok(blocks.some((p) => p.frames?.length))
    }
    const frames = packets.flatMap((p) => p.frames || [])
    assert.ok(frames.length > 5)
    assert.ok(
      frames.every((f) => f.language === lang && f.p.length === 40 && f.tongue.length === 4)
    )
    console.log(
      'narration',
      lang,
      frames.length,
      'frames',
      packets.filter((p) => p.version === 1).every((p) => p.phonetics)
    )
    return turn.turnId
  }
  async function end() {
    await page.waitForFunction(
      () => document.querySelector('audio[aria-label="回答语音"]')?.ended,
      undefined,
      { timeout: 14000 }
    )
    await output.waitFor({ state: 'hidden' })
  }
  async function visible() {
    await output.waitFor({ state: 'visible', timeout: 6500 })
  }
  async function assertMeters() {
    await page.waitForFunction(
      () => window.events.some((e) => e.type === 'museum-openlipsync-meter' &&
        e.renderFps >= e.sampleFps && e.sampleFps > 0 && Number.isFinite(e.firstMs)),
      null,
      { timeout: 6000 }
    )
  }
  async function assertRendered(turnId) {
    const painted = await page.evaluate(
      (id) => window.events.filter((e) => e.type === 'museum-mouth-painted' && e.turnId === id),
      turnId
    )
    assert.equal(painted.length, 1)
    const samples = await output.evaluate(
      (_, id) =>
        window.events.filter(
          (e) => e.turnId === id && e.kind === 'sample' && Number.isFinite(e.time)
        ),
      turnId
    )
    assert.ok(samples.some((e) => !e.pose))
    const duration = await audio.evaluate((el) => el.duration * 1000)
    const tail = duration - samples.at(-1).time
    const gap = Math.max(0, ...samples.slice(1).map((s, i) => s.time - samples[i].time))
    const record = {
      frames: samples.length,
      estimated: samples.filter((e) => e.pose).length,
      durationMs: Math.round(duration),
      firstMs: Math.round(samples[0].time),
      lastMs: Math.round(samples.at(-1).time),
      longestStepMs: Math.round(gap)
    }
    continuity.push(record)
    assert.ok(tail < 250, 'lip updates stopped before audio ended: ' + JSON.stringify(record))
    return record
  }
  try {
    await warm()
    assert.equal(await quality.inputValue(), 'detail')
    await group.selectOption('speaking')
    if (recording) {
      await mkdir(recording, { recursive: true })
      await prepareRecording(page)
    }
    // A short answer may have finished by the time the last response packet
    // arrives. Observe the canvas while the server is still streaming.
    const [id] = await Promise.all([
      run(),
      (async () => {
        await visible()
        await page.waitForTimeout(680)
        const detail = await measure('讲解对比')
        assert.equal(detail.quality, 'detail')
        assert.ok(detail.changed > 12)
        await assertMeters()
        const controlsBox = await page.locator('.lip-controls').boundingBox()
        const compareBox = await frame.locator('.lip-compare').boundingBox()
        assert.ok(
          compareBox.x + compareBox.width <= controlsBox.x || compareBox.y >= controlsBox.y + controlsBox.height,
          'lip controls overlap comparison'
        )
        await capture('阿央调试页')
      })()
    ])
    await end()
    if (recording) {
      const frames = await page.evaluate(() => window.recordedPair)
      let last = frames.find(Boolean)
      assert.ok(last && frames.length > 60)
      console.log(
        'recorded',
        frames.filter(Boolean).length,
        'of',
        frames.length,
        'frames at 30 fps'
      )
      for (let i = 0; i < frames.length; i++) {
        last = frames[i] || last
        await writeFile(join(recording, i + '.webp'), Buffer.from(last, 'base64'))
      }
    }
    const direct = await assertRendered(id)
    assert.equal(
      await frame.locator('video[data-current="true"]').evaluate((el) => el.style.opacity),
      ''
    )
    assert.equal(requests.filter((s) => s.endsWith('/mouth/render')).length, 0)
    console.log('first', direct, metrics[id])
    const timing = []
    const timingOf = (turnId) => {
      const row = metrics[turnId]
      assert.ok(row && Number.isFinite(row.mouthFirstOpen) && Number.isFinite(row.voiceOnset))
      assert.equal(row.lipRendererVersion, row.lipDriverVersion)
      assert.match(row.lipRendererVersion, /^\d+\.\d+\.\d+$/)
      assert.ok(row.lipRenderFps > 0 && row.lipSampleFps > 0 && row.lipFirstMs >= 0)
      assert.ok(['auto', 'idle', 'speaking'].includes(row.lipMotion))
      assert.ok(['basic', 'balanced', 'detail'].includes(row.lipQuality))
      assert.ok(['on', 'off'].includes(row.lipCompare))
      timing.push({
        firstBlockMs: row.mouthFrameReady - row.mouthDriveStart,
        voiceMs: row.voiceOnset,
        mouthMs: row.mouthFirstOpen,
        gapMs: row.mouthFirstOpen - row.voiceOnset
      })
    }
    timingOf(id)

    const originalSize = page.viewportSize()
    await page.setViewportSize({ width: 920, height: 860 })
    await page.waitForFunction(
      () => {
        const controls = document.querySelector('.lip-controls')
        const stage = document.querySelector('iframe')
        const comparison = stage?.contentDocument?.querySelector('.lip-compare')
        if (!controls || !comparison || controls.scrollWidth > controls.clientWidth + 1)
          return false
        const rect = controls.getBoundingClientRect()
        const point = document.querySelector('.lip-toolbar')?.getBoundingClientRect()
        return (
          point &&
          controls.contains(
            document.elementFromPoint(point.left + point.width / 2, point.top + 8)
          ) &&
          rect.left >= 0 &&
          rect.right <= window.innerWidth &&
          controls.closest('.mode-panel[open]') !== null
        )
      },
      null,
      { timeout: 5000 }
    )
    await capture('阿央调试页-窄屏')
    await page.setViewportSize(originalSize)

    // Reload to verify persisted motion, then repeat with an audio-only archive.
    await warm(false, id)
    await archive.waitFor()
    await frame.locator('video[data-current="true"]').waitFor()
    await capture('历史回答已恢复')
    await compare.click()
    await frame.locator('.lip-compare').waitFor({ state: 'visible' })
    const playSaved = async () => {
      await archive.click()
      await visible()
      await page.waitForTimeout(570)
    }
    await playSaved()
    await assertMeters()
    assert.equal(await frame.locator('.guide-motion-player.is-replaying').count(), 1)
    await measure('回播对比')
    await frame.locator('.guide-motion-player.is-replaying').waitFor({ state: 'detached' })
    await output.waitFor({ state: 'hidden' })
    assert.equal(requests.filter((s) => s.endsWith('/mouth/render')).length, 0)
    await page.evaluate(
      (id) =>
        new Promise((resolve, reject) => {
          const req = indexedDB.open('museum-debug-performance', 1)
          req.onerror = reject
          req.onsuccess = () => {
            const db = req.result
            const tx = db.transaction('turns', 'readwrite')
            tx.objectStore('turns').delete(id)
            tx.oncomplete = () => {
              db.close()
              resolve()
            }
            tx.onabort = reject
          }
        }),
      id
    )
    await warm()
    await playSaved()
    await measure('归档语音恢复')
    assert.equal(requests.filter((s) => s.endsWith('/mouth/render')).length, 1)
    assert.equal(requests.filter((s) => s.endsWith('/ai-debug/turns')).length, 1)
    await page.waitForFunction(
      () =>
        document.querySelector('iframe')?.contentDocument.querySelector('.answer-speaker')
          ?.disabled === false,
      undefined,
      { timeout: 7000 }
    )
    await output.waitFor({ state: 'hidden', timeout: 7000 })
    await playSaved()
    await page.waitForFunction(
      () =>
        document.querySelector('iframe')?.contentDocument.querySelector('.answer-speaker')
          ?.disabled === false,
      undefined,
      { timeout: 7000 }
    )
    await output.waitFor({ state: 'hidden', timeout: 7000 })
    assert.equal(
      requests.filter((s) => s.endsWith('/mouth/render')).length,
      1,
      'replayed motion should now be cached'
    )
    const iterations = Number(process.env.OPENLIPSYNC_REPEAT || 1)
    assert.ok(Number.isInteger(iterations) && iterations >= 1 && iterations <= 10)
    for (let i = 1; i < iterations; i++) {
      // Exercise both restored pages and subsequent turns in the same player.
      if (i % 2) await warm()
      await quality.selectOption('detail')
      await group.selectOption('speaking')
      if (i % 2 === 0) await compare.click()
      const [repeated] = await Promise.all([run(), visible()])
      await end()
      await assertRendered(repeated)
      timingOf(repeated)
    }
    console.log('first-frame timings', JSON.stringify(timing))
    console.log('continuity', JSON.stringify(continuity))
    if ((await compare.getAttribute('aria-pressed')) !== 'true') await compare.click()
    await group.selectOption('idle')
    await quality.selectOption('basic')
    await run()
    await visible()
    await page.waitForTimeout(810)
    assert.equal((await measure('站立对比')).quality, 'basic')
    await quality.selectOption('balanced')
    await page.waitForTimeout(320)
    assert.equal((await measure('融合对比')).quality, 'balanced')
    await cancel.click()
    await output.waitFor({ state: 'hidden', timeout: 1000 })
    await page.waitForTimeout(160)
    assert.equal(await audio.count(), 0)
    console.log('archive, recovery, strategy switch and cancellation OK')
    // Real synthesis plan, locally recorded responses. Each segment has its own t=0.
    const sustained = process.env.OPENLIPSYNC_LONG === '1'
    const multiple = await run(speech.repeat(sustained ? 8 : 2))
    // The player swaps the finished playlist for one seekable archive.
    await page.waitForFunction(
      (id) => document.querySelector('audio[aria-label="回答语音"]')?.src.endsWith(id + '/speech'),
      multiple,
      { timeout: sustained ? 48000 : 18000 }
    )
    await output.waitFor({ state: 'hidden' })
    const timeline = await output.evaluate(
      (_, key) =>
        window.events.filter(
          (e) => e.turnId === key && e.kind === 'sample' && Number.isFinite(e.time)
        ),
      multiple
    )
    const segments = [...new Set(timeline.map((e) => e.segment))]
    assert.deepEqual(segments, sustained ? [0, 1, 2] : [0, 1])
    const clocks = segments.map((index) => {
      const samples = timeline.filter((e) => e.segment === index)
      const tracked = samples.filter((e) => !e.pose)
      assert.ok(tracked.length > 5 && tracked[0].time < 600)
      assert.ok(tracked.at(-1).time > 3200)
      return {
        segment: index,
        frames: samples.length,
        estimated: samples.length - tracked.length,
        firstMs: Math.round(tracked[0].time),
        lastMs: Math.round(tracked.at(-1).time),
        longestStepMs: Math.round(
          Math.max(...samples.slice(1).map((s, i) => s.time - samples[i].time))
        )
      }
    })
    const totalTrackedMs = clocks.reduce((sum, item) => sum + item.lastMs, 0)
    assert.ok(
      totalTrackedMs > (sustained ? 27200 : 6600),
      'missing speech segment tail: ' + JSON.stringify(clocks)
    )
    console.log('separate media clocks', JSON.stringify(clocks))
    // A full replay is a single decoded recording. Each saved clip must
    // still animate after its own local clock restarts from zero.
    const recoveries = requests.filter((path) => path.endsWith('/mouth/render')).length
    await archive.click()
    await visible()
    const replayCoverage = await output.evaluate(
      async (canvas, lengths) => {
        const start = performance.now()
        const counts = lengths.map(() => 0)
        while (document.querySelector('.guide-motion-player.is-replaying')) {
          const elapsed = performance.now() - start
          if (elapsed > lengths.reduce((sum, value) => sum + value, 0) + 3000) break
          if (getComputedStyle(canvas).visibility === 'visible') {
            let offset = 0
            for (const [i, length] of lengths.entries()) {
              if (elapsed >= offset + 400 && elapsed <= offset + length - 400) counts[i]++
              offset += length
            }
          }
          await new Promise(requestAnimationFrame)
        }
        return counts
      },
      clocks.map((item) => item.lastMs)
    )
    assert.ok(
      replayCoverage.every((count) => count > 5),
      JSON.stringify(replayCoverage)
    )
    assert.equal(requests.filter((path) => path.endsWith('/mouth/render')).length, recoveries)
    await frame
      .locator('.guide-motion-player.is-replaying')
      .waitFor({ state: 'detached', timeout: 2000 })
    console.log('cached multi-clip replay', replayCoverage)
    for (const [title, lang, line] of [
      ['粤语', 'yue-HK', '八'],
      ['英语', 'en-US', 'teacher']
    ]) {
      await page.getByRole('radio', { name: title, exact: true }).first().check()
      const turn = await run(line, lang)
      await end()
      console.log(title, await assertRendered(turn))
    }
    draft = 'empty'
    // A configured portrait is an asset, never a playback source.
    await page.route('**/guides/zhi-jin/mouth/profile', (route) => route.fulfill({ status: 204 }))
    const expectNoActor = async () => {
      await frame.getByText('请先在「动作」中添加视频').waitFor()
      assert.equal(
        await frame.locator('.guide-decoder, .selected-portrait, .mouth-overlay').count(),
        0
      )
    }
    await warm(false)
    for (let i = 0; i < iterations; i++) {
      const count = await page.evaluate(() => window.audioEvents.length)
      await run()
      await page.waitForFunction(
        (n) => window.audioEvents.slice(n).some((event) => event.type === 'playing'),
        count
      )
      await expectNoActor()
      if (!i) await capture('未配置动作')
      await end()
      await page.waitForFunction(
        (n) => window.audioEvents.slice(n).some((event) => event.type === 'ended'),
        count
      )
    }
    await archive.click()
    await frame.locator('.answer-speaker:disabled').waitFor({ timeout: 3000 })
    await expectNoActor()
    await frame.locator('.answer-speaker:enabled').waitFor({ timeout: 8000 })
    assert.ok(!requests.some((path) => path.endsWith('/openlipsync/portraits.json')))
    console.log('Audio-only turns completed without a portrait, including replay', iterations)

    draft = 'c166322043a952df56a8efcc79630374465c3182e2b4b2996a13dab18302ff1d'
    await warm()
    assert.ok(requests.some((path) => path.endsWith('/openlipsync/profile.json')))
    await group.selectOption('idle')
    const [uploaded, webm] = await Promise.all([
      run(),
      (async () => {
        await visible()
        await page.waitForTimeout(620)
        return measure('已上传视频')
      })()
    ])
    assert.ok(webm.changed > 0)
    await end()
    await assertRendered(uploaded)
    assert.ok(requests.some((path) => path.includes(draft + '/mouth-track')))
    assert.equal(errors.length, 0)
    assert.equal(await page.getByText(/口型提示/).count(), 0)
    // A server without a worker or a recorded motion can still play the original
    // speech. The optional fallback derives a pose from this same decoded MP3.
    const muteTrack = async (route) => {
      const headers = route.request().headers()
      headers.accept = headers.accept.replace('; openlipsync=1', '')
      await route.continue({ headers })
    }
    await page.route('**/ai-debug/turns', muteTrack)
    await page.route('**/mouth/render', (route) => route.fulfill({ status: 503, body: '' }))
    draft = 'bundled'
    await warm()
    const recovered = await run(speech, 'zh-CN', false)
    await page.locator('.lip-title[data-state="fallback"]').waitFor()
    await visible()
    await page.locator('.lip-controls small').filter({ hasText: '按音频估算开口' }).waitFor()
    await page.waitForTimeout(550)
    assert.ok((await measure('音频降级')).changed > 0)
    await end()
    const poses = await output.evaluate(
      (_, id) =>
        window.events.filter((e) => e.turnId === id && e.kind === 'sample' && e.pose).length,
      recovered
    )
    assert.ok(poses > 3)
    await page.unroute('**/ai-debug/turns', muteTrack)
    await page.unroute('**/mouth/render')
    console.log('PCM fallback', poses)
    // A browser without WebGL must keep the original actor visible and audio running.
    await page.addInitScript(() => {
      if (window === parent) return
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type.includes('webgl') ? null : get.call(this, type, ...args)
      }
    })
    await warm(false)
    await page.locator('.lip-controls small').filter({ hasText: 'WebGL' }).waitFor()
    await run()
    await page.waitForFunction(
      () => document.querySelector('audio[aria-label="回答语音"]')?.currentTime > 0.3
    )
    assert.equal(await output.isVisible(), false)
    assert.equal(
      await frame
        .locator('video[data-current="true"]')
        .evaluate((el) => getComputedStyle(el).opacity),
      '1'
    )
    await end()
    assert.deepEqual(errors, [])
    console.log('WebGL fallback OK')
    if (folder)
      await writeFile(
        join(folder, '浏览器测量.json'),
        JSON.stringify(
          { direct, timing, segments, clocks, metrics, continuity, comparisons },
          null,
          2
        )
      )
    console.log('OpenLipSync browser verification passed')
  } catch (e) {
    console.log(
      'audio events',
      await page.evaluate(() => JSON.stringify(window.audioEvents?.slice(-14)))
    )
    console.log('host', (await page.locator('body').innerText()).slice(0, 440))
    if (await output.count())
      console.log(
        'last',
        await output.evaluate((el) => [
          el.width,
          el.height,
          el.style.visibility,
          window.events.slice(-2)
        ]),
        await page.evaluate(() => window.events.slice(-3))
      )
    await capture('诊断')
    throw e
  } finally {
    await context.close()
  }
}
