import assert from 'node:assert/strict'
import { testTone } from './guide-audio.mjs'

/** Exercise the SDK built from the device homepage in an actual scaled iframe. */
export async function verifyGuideStage(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.setDefaultTimeout(30000)
  try {
    await page.route('**/guide-stage-fixture', (route) =>
      route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: `<body style="margin:0"><iframe style="border:0;width:100vw;height:100vh" src="/client-preview/index.html"></iframe>
      <script>window.events=[];addEventListener('message',e=>{if(e.source===frames[0] && e.origin===location.origin)events.push(e.data)})</script>`
      })
    )
    await page.goto(origin + '/guide-stage-fixture', { waitUntil: 'domcontentloaded' })
    const frame = page.frameLocator('iframe')
    const state = {
      type: 'museum-guide-preview',
      mode: 'text',
      phase: 'asking',
      sessionId: 'test',
      guide: {
        name: '测试讲解员',
        avatar: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='
      },
      turns: [{ turnId: 't1', question: '宫灯是什么？', number: 1, status: 'completed' }],
      turn: { turnId: 't1', question: '宫灯是什么？', reply: '宫灯的灯体中空。' }
    }
    async function sync() {
      await page.evaluate((s) => frames[0].postMessage(s, location.origin), state)
    }
    await page.waitForFunction(() =>
      window.events.some((e) => e.type === 'museum-guide-preview-ready')
    )
    const surface = await frame.locator('main').elementHandle()
    await surface.evaluate((el) => {
      const lengths = (window.typingLengths = [])
      const observer = new MutationObserver(() => {
        const size = [...el.querySelectorAll('.answer-rich-text__segment')].reduce(
          (sum, part) => sum + part.textContent.length,
          0
        )
        if (size && size !== lengths.at(-1)) lengths.push(size)
      })
      observer.observe(el, { childList: true, subtree: true, characterData: true })
      window.stopSamplingText = () => observer.disconnect()
    })
    await sync()
    const ready = await page.evaluate(() =>
      window.events.find((e) => e.type === 'museum-guide-preview-ready')
    )
    assert.equal(ready.protocol, 1)
    assert.match(ready.version, /^\d+\.\d+\.\d+$/)
    await frame.locator('[data-guide-version="' + ready.version + '"]').waitFor()
    await frame
      .locator('.answer-rich-text__segment')
      .filter({ hasText: state.turn.reply })
      .waitFor()
    const lengths = await surface.evaluate(() => {
      window.stopSamplingText()
      return window.typingLengths
    })
    assert.ok(
      lengths.some((n) => n > 0 && n < state.turn.reply.length),
      'live text types by character'
    )
    async function setSpoken(range) {
      await page.evaluate(
        (range) =>
          frames[0].postMessage(
            {
              type: 'museum-guide-readalong',
              turnId: 't1',
              range
            },
            location.origin
          ),
        range
      )
    }
    await setSpoken({ start: 0, end: 2, progress: 0.25 })
    const trail = frame.locator('.speech-trail:not([hidden])')
    await trail.waitFor()
    const playing = await trail.evaluate((el) => ({
      word: [...CSS.highlights.get('guide-spoken-word')].map((range) => range.toString()).join(''),
      position: el.style.transform,
      width: el.getBoundingClientRect().width
    }))
    assert.equal(playing.word, '宫灯')
    assert.ok(playing.width > 0, 'a visible underline tracks the current word in the scaled iframe')
    await setSpoken({ start: 0, end: 2, progress: 0.85 })
    await page.waitForFunction(
      (position) => frames[0].document.querySelector('.speech-trail')?.style.transform !== position,
      playing.position
    )
    await setSpoken(undefined)
    await trail.waitFor({ state: 'hidden' })
    assert.equal(await surface.evaluate(() => CSS.highlights.has('guide-spoken-word')), false)
    async function select(text) {
      await frame.locator('.answer-content').evaluate((el, text) => {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const index = node.textContent.indexOf(text)
          if (index < 0 || node.parentElement.closest('.visually-hidden')) continue
          const range = new Range()
          range.setStart(node, index)
          range.setEnd(node, index + text.length)
          const selection = getSelection()
          selection.removeAllRanges()
          selection.addRange(range)
          return
        }
        throw Error('未找到可选文本 ' + text)
      }, text)
      await frame.getByRole('toolbar').waitFor()
    }
    await select('灯体中空')
    // Kiosk builds default to the visitor toolbar. Retain coverage for the extended SDK too.
    const toolbar = frame.getByRole('toolbar')
    const extended = (await toolbar.getByRole('button', { name: '标记', exact: true }).count()) > 0
    if (extended) {
      await frame.getByRole('button', { name: '标记', exact: true }).click()
      await frame.getByRole('menuitem', { name: '蓝色标记' }).click()
      assert.equal(await frame.locator('.text-selection-mark--blue').innerText(), '灯体中空')
    } else {
      assert.deepEqual(await toolbar.getByRole('button').allTextContents(), ['反馈'])
    }
    state.turn.reply += '铜袖连接着灯罩。'
    await sync()
    await frame
      .locator('.answer-rich-text__segment')
      .filter({ hasText: '铜袖连接着灯罩。' })
      .first()
      .waitFor()
    if (extended) {
      assert.equal(await frame.locator('.text-selection-mark--blue').innerText(), '灯体中空')
      await select('铜袖')
      await frame.getByRole('button', { name: '追问' }).click()
      await page.waitForFunction(() =>
        window.events.some((e) => e.action === 'compose' && e.text.includes('铜袖'))
      )
    }
    assert.equal(await frame.locator('.memory-controls, .launcher').count(), 0)
    state.phase = 'idle'
    await sync()
    await select('铜袖')
    if (extended) {
      await frame.getByRole('button', { name: '更多' }).click()
      await frame.getByRole('menuitem', { name: '反馈与举报' }).click()
    } else {
      await toolbar.getByRole('button', { name: '反馈', exact: true }).click()
    }
    await frame.getByPlaceholder('请说明这段回答的问题').fill('请补充灯罩的出处')
    await frame.getByRole('button', { name: '提交反馈' }).click()
    await page.waitForFunction(() =>
      window.events.some((e) => e.action === 'feedback' && e.turnId === 't1' && e.text === '铜袖')
    )
    await page.evaluate(() =>
      frames[0].postMessage(
        {
          type: 'museum-guide-feedback-result',
          requestId: window.events.find((e) => e.action === 'feedback').requestId,
          ok: true
        },
        location.origin
      )
    )
    await frame.getByRole('status').filter({ hasText: '反馈已保存' }).waitFor()
    // The final citation cuts through previously selected streamed text.
    state.turn.sources = [
      {
        cited: true,
        answerQuote: '灯体中空',
        document: '宫灯资料.md',
        knowledgeBase: '金属类',
        excerpt: '灯体内部中空。'
      },
      {
        cited: true,
        answerQuote: '灯体中空',
        document: '馆藏图录.pdf',
        knowledgeBase: '博物馆图录',
        excerpt: '图录中的补充说明。'.repeat(160)
      }
    ]
    await sync()
    const citation = frame.getByRole('button', { name: '灯体中空', exact: true })
    await citation.click()
    if (extended)
      assert.equal(await frame.locator('.text-selection-mark--blue').innerText(), '灯体中空')
    const popover = frame.locator('.text-citation-popover')
    assert.deepEqual(await popover.locator('.media-source').allTextContents(), [
      '引用来源：「知识库」 · 《金属类》',
      '引用来源：「知识库」 · 《博物馆图录》'
    ])
    const picture = '/collections/published/lamp/assets/gallery/cover.png'
    const video = '/guide-runtime/assets/' + 'a'.repeat(64)
    await page.route('**' + picture, (route) =>
      route.fulfill({
        contentType: 'image/gif',
        body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64')
      })
    )
    await page.route('**' + video, (route) =>
      route.fulfill({
        path: 'public/digital-human/actions/a-yang-idle-01.webm',
        contentType: 'video/webm'
      })
    )
    state.turn.instant = true
    const originalReply = state.turn.reply
    const introduction = '呢件清釉下花鸟纹瓷尊，系一件清代嘅瓷器。'
    const technique = '你可以留意花鸟纹的绘制工艺。'
    state.turn.reply = [introduction, technique, '还想了解什么？'].join('\n\n')
    state.turn.sources = [
      {
        cited: true,
        sourceType: 'collection',
        document: '清釉下花鸟纹瓷尊',
        answerQuote: introduction,
        media: [
          { type: 'image', src: picture, title: '宫灯正面' },
          { type: 'image', src: picture.replace('cover', 'detail'), title: '局部图' }
        ]
      },
      {
        cited: true,
        sourceType: 'theme-clip',
        document: '工艺资料',
        answerQuote: technique,
        media: [{ type: 'video', src: video, title: '工艺演示' }]
      },
      {
        cited: false,
        document: '未采用的资料',
        media: [{ type: 'image', src: picture, title: '跳过' }]
      }
    ]
    await sync()
    await frame.getByRole('button', { name: '清釉下花鸟纹瓷尊', exact: true }).click()
    assert.equal(await popover.innerText(), '引用来源：「藏品」 · 《清釉下花鸟纹瓷尊》')
    assert.equal(
      (await frame.locator('.answer-rich-text').allTextContents()).join(''),
      state.turn.reply
    )
    assert.deepEqual(
      await frame
        .locator('.answer-content > :is(.answer-text,.answer-image,.answer-video)')
        .evaluateAll((els) => els.map((el) => el.className)),
      ['answer-text', 'answer-image', 'answer-text', 'answer-video', 'answer-text']
    )
    await frame.locator('.answer-image img[alt="宫灯正面"]').waitFor()
    assert.equal(await frame.locator('.answer-image').count(), 1)
    assert.equal(
      await frame
        .locator('.answer-image img[alt="宫灯正面"]')
        .evaluate((el) => getComputedStyle(el).objectFit),
      'contain'
    )
    assert.equal(await frame.locator('.answer-video video').getAttribute('src'), origin + video)
    assert.equal(
      await frame.locator('.answer-image .media-source').innerText(),
      '引用来源：「藏品」 · 《清釉下花鸟纹瓷尊》'
    )
    assert.equal(
      await frame.locator('.answer-video .media-source').innerText(),
      '引用来源：「主题片段」 · 《工艺资料》'
    )
    await frame.locator('.answer-image button').click()
    await frame.getByRole('button', { name: '关闭弹窗' }).click()
    await frame.locator('.answer-video button.answer-media-trigger').click()
    await frame.locator('dialog video').waitFor()
    await frame.getByRole('button', { name: '关闭弹窗' }).click()
    state.turn.reply = originalReply
    // Read from the answer itself, including when the growing reply exceeds its viewport.
    state.turn.sources = []
    state.turn.instant = true
    state.turn.reply += '灯盘由不同部件连接而成，灯罩可以调整光照的方向。'.repeat(70)
    await sync()
    const transcript = frame.locator('.transcript-panel__scroll')
    await transcript.locator('.answer-rich-text').filter({ hasText: state.turn.reply }).waitFor()
    assert.ok(await transcript.evaluate((el) => el.scrollHeight > el.clientHeight))
    await transcript.evaluate((el) => {
      el.scrollTop = 0
      el.dispatchEvent(new Event('scroll'))
    })
    state.turn.reply += '这是最后一段。'
    await sync()
    await transcript.locator('.answer-rich-text').filter({ hasText: '这是最后一段。' }).waitFor()
    assert.equal(
      await transcript.evaluate((el) => el.scrollTop),
      0,
      'reading an earlier paragraph keeps its position'
    )
    state.turn.reply = '审核后的终稿。'
    await sync()
    await frame
      .locator('.answer-rich-text__segment')
      .filter({ hasText: '审核后的终稿。' })
      .waitFor()
    assert.equal(await frame.locator('.text-selection-mark--blue').count(), 0)
    console.log(
      'Verified shared stage selection, streaming continuation and replacement, and acknowledged feedback.'
    )
    await verifyGuideMotion(page, frame, state, sync)
    await verifyResizedReplay(page, frame, state, sync)
    await verifyQueuedReplay(page, frame, state, sync, origin)
  } finally {
    await page.close()
  }
}

async function verifyResizedReplay(page, frame, state, sync) {
  const clip = '/digital-human/actions/a-yang-idle-01.webm'
  const turnId = 'resized-replay'
  const seconds = 6
  const renders = []
  await page.route('**/fixture-answer.wav', (route) =>
    route.fulfill({ contentType: 'audio/wav', body: testTone(seconds) })
  )
  await page.route('**/ai-debug/guides/zhi-jin/mouth/*', (route) => {
    if (route.request().url().endsWith('/render')) renders.push(route.request().url())
    return route.fulfill({ status: 204 })
  })
  state.guide = {
    id: 'zhi-jin',
    name: '阿央',
    avatar: '/digital-human/a-yang.png',
    motion: { idle: [clip] }
  }
  state.turn = { turnId, question: '介绍一下。', reply: '这里是展厅。', instant: true }
  state.audio = '/fixture-answer.wav'
  state.phase = 'idle'
  state.recording = false
  await sync()
  await frame.locator('video[data-current=true][src*="/preview/compact/"]').waitFor()
  // Record the actual compact URL. A late "hide" message must not blank a
  // subsequently completed clip when its original audio is played back.
  await page.evaluate(
    async ({ turnId, seconds }) => {
      const res = await fetch('/digital-human/openlipsync/a-yang-idle-01.webm.json')
      const {
        neutral,
        frames: [pose]
      } = await res.json()
      const send = (event) =>
        frames[0].postMessage(
          {
            type: 'museum-guide-mouth-v1',
            run: 1,
            turnId,
            ...event
          },
          location.origin
        )
      send({ kind: 'reset' })
      send({ kind: 'track', segment: 0, packet: { version: 1, neutral } })
      send({ kind: 'sample', clock: 0, value: { segment: 0, timeMs: 0 } })
      send({ kind: 'sample', clock: 0.04 })
      send({
        kind: 'track',
        segment: 0,
        packet: {
          startMs: 0,
          stepMs: 20,
          frames: Array(seconds * 50).fill(pose)
        }
      })
    },
    { turnId, seconds }
  )
  await page.setViewportSize({ width: 3200, height: 1800 })
  await frame.locator('video[data-current=true][src$="/preview/a-yang-idle-01.webm"]').waitFor()
  const stage = frame.locator('.digital-human-stage')
  await stage.evaluate((el) => {
    // One action decoder or its full-frame composite must own every paint.
    // Shape photos are not a valid animation source even while loading.
    const skipLoaded = (event) => {
      if (event.target.matches('video.guide-decoder')) event.stopImmediatePropagation()
    }
    el.addEventListener('loadeddata', skipLoaded, true)
    let invalid
    let raf
    const sample = () => {
      const layers = [
        ...el.querySelectorAll('.selected-portrait,.guide-decoder,.mouth-overlay')
      ].filter((node) => {
        const style = getComputedStyle(node)
        return (
          style.visibility === 'visible' && style.display !== 'none' && Number(style.opacity) > 0
        )
      })
      if (layers.length !== 1 || el.querySelector('img.selected-portrait,video[poster]'))
        invalid ??= layers.map((node) => node.className)
      raf = requestAnimationFrame(sample)
    }
    sample()
    window.stopCheckingLayers = () => {
      el.removeEventListener('loadeddata', skipLoaded, true)
      cancelAnimationFrame(raf)
      return invalid
    }
  })
  await frame.getByRole('button', { name: '重新播报整段回答' }).click()
  const video = frame.locator('.is-replaying video[data-current=true]')
  const check = async (compact) => {
    await page.waitForFunction(
      (compact) => {
        const el = frames[0].document.querySelector('.is-replaying video[data-current=true]')
        return (
          el &&
          el.dataset.current === 'true' &&
          el.currentSrc.includes('/compact/') === compact &&
          !el.paused &&
          !el.seeking &&
          el.readyState >= 2 &&
          el.currentTime > 0.15
        )
      },
      compact,
      { timeout: 5000 }
    )
    const sizes = await video.evaluate((el) => ({
      fit: getComputedStyle(el).objectFit,
      intrinsic: el.videoWidth / el.videoHeight,
      displayed: el.clientWidth / el.clientHeight,
      poster: el.poster
    }))
    assert.equal(sizes.fit, 'contain')
    assert.ok(Math.abs(sizes.intrinsic - sizes.displayed) < 0.001)
    assert.equal(sizes.poster, '', 'a full-stage portrait must not be drawn into a cropped video')
    assert.equal(await frame.locator('img.selected-portrait').count(), 0)
  }
  await check(false)
  await frame.locator('canvas.mouth-overlay').waitFor({ state: 'visible', timeout: 4500 })
  await page.setViewportSize({ width: 1280, height: 720 })
  await check(true)
  // The recorded idle pose cannot bring a removed clip back to the stage.
  const explain = '/digital-human/actions/a-yang-explain-01.webm'
  state.guide.motion = { speaking: [explain] }
  await sync()
  await frame
    .locator('.is-replaying video[data-current=true][src$="a-yang-explain-01.webm"]')
    .waitFor()
  assert.equal(await frame.locator('.guide-decoder').count(), 2)
  assert.equal(
    await stage.evaluate(() => window.stopCheckingLayers()),
    undefined,
    'exactly one action video or composited actor must be visible per frame'
  )
  assert.deepEqual(renders, [], 'a complete track replays locally')
  console.log(
    'Verified single-layer replay, action removal, native proportions and uninterrupted lip timeline.'
  )
}

async function verifyQueuedReplay(page, frame, state, sync, origin) {
  const seconds = 12
  const turnId = 'queued-replay'
  const first = origin + '/digital-human/actions/preview/a-yang-explain-01.webm'
  const second = origin + '/guide-runtime/assets/' + 'e'.repeat(64)
  const idle = origin + '/digital-human/actions/preview/a-yang-idle-01.webm'
  const calibration = '/digital-human/openlipsync/a-yang-idle-01.webm.json'
  const track = await (await page.request.get(origin + calibration)).json()
  let registered = false
  await page.route(second, (route) => route.continue({ url: idle }))
  await page.route(second + '/mouth-track?openlipsync=1', (route) => {
    registered = true
    return route.fulfill({ json: { status: 'ready', track } })
  })
  await page.route('**/queued-answer.wav', (route) =>
    route.fulfill({ contentType: 'audio/wav', body: testTone(seconds) })
  )
  await page.evaluate(
    async ({ turnId, seconds, first, second, calibration }) => {
      const { neutral, frames } = await (await fetch(calibration)).json()
      const times = Array.from({ length: seconds * 50 }, (_, i) => i * 20)
      const record = {
        version: 1,
        tracks: [{ times, frames: times.map(() => frames[0]), neutral }],
        lips: [{ t: 0, v: { timeMs: 0, segment: 0 } }],
        poses: [
          { url: first, t: 0, pos: 0 },
          { url: first, t: 0.6, pos: 0.6 },
          { url: second, t: 5.06, pos: 0.01 },
          { url: second, t: 10.1, pos: 0 }
        ]
      }
      await new Promise((resolve, reject) => {
        const req = indexedDB.open('museum-debug-performance', 1)
        req.onupgradeneeded = () => req.result.createObjectStore('turns')
        req.onerror = () => reject(req.error)
        req.onsuccess = () => {
          const tx = req.result.transaction('turns', 'readwrite')
          tx.objectStore('turns').put(record, turnId)
          tx.oncomplete = resolve
          tx.onabort = () => reject(tx.error)
          req.result.close()
        }
      })
    },
    { turnId, seconds, first, second, calibration }
  )
  state.guide.motion = { idle: [idle], speaking: [first, second] }
  state.turn = { turnId, question: '欢迎。', reply: '先讲解，再演示。', instant: true }
  state.audio = '/queued-answer.wav'
  await sync()
  await frame.locator('video[data-current=true][src$="a-yang-idle-01.webm"]').waitFor()
  await frame.getByRole('button', { name: '重新播报整段回答' }).click()
  await page.waitForFunction(
    ([first, second]) => {
      const players = frames[0].document.querySelectorAll('.is-replaying video.guide-decoder')
      const active = Array.from(players).find((v) => v.dataset.current === 'true')
      const standby = Array.from(players).find((v) => v !== active)
      return (
        active?.src === first &&
        !active.loop &&
        standby?.src === second &&
        standby.paused &&
        standby.readyState >= 2
      )
    },
    [first, second],
    { timeout: 5000 }
  )
  assert.ok(registered, 'the next gesture needs its mouth calibration before the handoff')
  const stage = frame.locator('.guide-motion-player')
  const joins = await stage.evaluate((el) => {
    const videos = Array.from(el.querySelectorAll('video'))
    const current = () => videos.find((v) => v.dataset.current === 'true')
    const events = []
    let owner = current()
    const seek = (event) => {
      if (current() === event.target) events.push('visible seek')
    }
    el.addEventListener('seeking', seek, true)
    return new Promise((resolve) => {
      const observer = new MutationObserver(() => {
        const next = current()
        if (owner === next) return
        owner = next
        events.push([next?.src, next?.readyState >= 2, next?.seeking])
        if (events.length >= 2) finish()
      })
      function finish() {
        clearTimeout(timeout)
        observer.disconnect()
        el.removeEventListener('seeking', seek, true)
        resolve(events)
      }
      const timeout = setTimeout(finish, 14000)
      observer.observe(el, { subtree: true, attributes: true, attributeFilter: ['data-current'] })
    })
  })
  assert.deepEqual(joins, [
    [second, true, false],
    [second, true, false]
  ])
  console.log('Verified recorded gesture preloading and a full loop without visible seeks.')
}

async function verifyGuideMotion(page, frame, state, sync) {
  const directory = '/digital-human/actions/li-qingzhao-idle-'
  const url = (name, variant = '01') => directory + variant + '.webm?motion=' + name
  const current = (name) => frame.locator('video[data-current="true"][src$="motion=' + name + '"]')
  async function decoded(name) {
    await current(name).waitFor({ state: 'attached' })
    assert.ok(
      await current(name).evaluate((video) => video.readyState >= 2 && video.videoWidth > 0)
    )
  }
  async function end(name) {
    await current(name).evaluate((video) => {
      video.currentTime = video.duration - 0.15
    })
  }
  state.phase = 'idle'
  state.mode = 'voice'
  state.turn = undefined
  state.guide.motion = {
    idle: [url('idle-a'), url('idle-b', '02')],
    listening: [url('listen')],
    speaking: [url('speak-a', '02'), url('speak-b')]
  }
  await sync()
  await decoded('idle-a')
  await end('idle-a')
  await decoded('idle-b')
  state.recording = true
  await sync()
  await decoded('listen')
  state.recording = false
  state.phase = 'asking'
  await sync()
  await decoded('idle-a')
  state.turn = { turnId: 'motion-turn', question: '你好', reply: '你好呀' }
  await sync()
  await frame.locator('.answer-rich-text__segment').filter({ hasText: '你好呀' }).waitFor()
  assert.equal(await current('idle-a').count(), 1, 'text alone must not start the speaking gesture')
  state.phase = 'playing'
  await sync()
  await decoded('speak-a')
  const decoder = await current('speak-a').elementHandle()
  state.turn.reply += '，欢迎来访。'
  state.phase = 'playing'
  await sync()
  await frame.locator('.answer-rich-text__segment').filter({ hasText: '欢迎来访' }).waitFor()
  assert.ok(await decoder.evaluate((el) => el.isConnected && el.dataset.current === 'true'))
  await end('speak-a')
  await decoded('speak-b')
  state.phase = 'idle'
  await sync()
  await decoded('idle-a')
  const broken = '/guide-missing-clip.webm'
  await page.route('**/guide-missing-clip.webm', (route) =>
    route.fulfill({ status: 404, body: '' })
  )
  state.guide.motion = { idle: [url('idle-recovery')], listening: [broken] }
  state.recording = true
  await sync()
  await decoded('idle-recovery')
  state.guide.video = url('legacy')
  state.guide.motion = { idle: [broken] }
  await sync()
  await frame.getByText(/动作视频加载失败/).waitFor()
  assert.equal(await frame.locator('img.selected-portrait,video[data-current=true]').count(), 0)
  state.guide.motion = {}
  await sync()
  await frame.getByText(/请先在「动作」中添加视频/).waitFor()
  assert.equal(await frame.locator('.guide-decoder,.selected-portrait,.mouth-overlay').count(), 0)
  console.log('Verified ordered handoff, streaming continuity and video-only failure recovery.')
}
