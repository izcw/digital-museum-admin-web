import assert from 'node:assert/strict'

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
    await frame.getByRole('button', { name: '标记', exact: true }).click()
    await frame.getByRole('menuitem', { name: '蓝色标记' }).click()
    assert.equal(await frame.locator('.text-selection-mark--blue').innerText(), '灯体中空')
    state.turn.reply += '铜袖连接着灯罩。'
    await sync()
    await frame
      .locator('.answer-rich-text__segment')
      .filter({ hasText: '铜袖连接着灯罩。' })
      .first()
      .waitFor()
    assert.equal(await frame.locator('.text-selection-mark--blue').innerText(), '灯体中空')
    await select('铜袖')
    await frame.getByRole('button', { name: '追问' }).click()
    await page.waitForFunction(() =>
      window.events.some((e) => e.action === 'compose' && e.text.includes('铜袖'))
    )
    assert.equal(await frame.locator('.memory-controls, .launcher').count(), 0)
    state.phase = 'idle'
    await sync()
    await select('铜袖')
    await frame.getByRole('button', { name: '更多' }).click()
    await frame.getByRole('menuitem', { name: '反馈与举报' }).click()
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
    // The final citation cuts through a previously marked streamed span.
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
      'Verified shared stage selection, streaming continuation and replacement, follow-up and acknowledged feedback.'
    )
    await verifyGuideMotion(page, frame, state, sync)
  } finally {
    await page.close()
  }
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
  await decoded('legacy')
  delete state.guide.motion
  await sync()
  await decoded('legacy')
  state.guide.video = ''
  state.guide.motion = { idle: [broken] }
  await sync()
  await frame
    .locator('.guide-motion-player video[data-current="false"]')
    .first()
    .waitFor({ state: 'attached' })
  await frame.locator('.guide-motion-player .selected-portrait').waitFor()
  console.log(
    'Verified decoded idle, listening and speaking clips, ordered handoff, streaming continuity and portrait recovery.'
  )
}
