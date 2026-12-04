import assert from 'node:assert/strict'

export async function verifyGuideVisitors(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const messages = []
  let stored,
    deny = false,
    hold = false,
    release,
    notifyRead
  const blockedRead = new Promise((resolve) => {
    notifyRead = resolve
  })
  const block = () =>
    new Promise((resolve) => {
      release = resolve
    })
  try {
    await page.route('**/ai-debug/**', async (route) => {
      const req = route.request(),
        path = new URL(req.url()).pathname
      if (path.endsWith('/turns') && req.method() === 'POST') {
        const { request } = req.postDataJSON()
        stored = {
          turnId: request.turnId,
          sessionId: request.sessionId,
          number: 1,
          status: 'completed',
          question: request.text,
          answer: '这是一条供回归核验的回答。',
          audioReady: false
        }
        await route.fulfill({ json: stored })
      } else if (path.includes('/sessions/')) {
        messages.push(path)
        if (hold) {
          notifyRead()
          await block()
        }
        await route
          .fulfill(
            deny
              ? { status: 403, json: { message: '此账户没有读取本次会话的权限。' } }
              : { json: { turns: [stored] } }
          )
          .catch(() => {})
      } else if (path.endsWith('/speech')) {
        await route.fulfill({ status: 503, json: { message: '测试环境未配置播报。' } })
      } else await route.fulfill({ json: { updated: true } })
    })
    await page.goto(origin + '/debug-test', { waitUntil: 'domcontentloaded' })
    const frame = page.frameLocator('iframe[title="一体机数字人交互预览"]')
    const button = (name) => page.getByRole('button', { name, exact: true })
    const controls = page.locator('.visit-controls')
    const guest = async () => {
      await controls.waitFor()
      if ((await controls.locator('details').getAttribute('open')) === null)
        await controls.locator('summary').click()
    }
    await button('文本问答').click()
    const q = '续聊验证专用问题'
    const draft = page.getByRole('textbox', { name: '文字提问' })
    await draft.fill(q)
    await button('提问').click()
    await frame
      .locator('.answer-content')
      .getByText('这是一条供回归核验的回答。', { exact: true })
      .last()
      .waitFor()
    await controls.locator('output').waitFor()
    const code = await controls.locator('output').innerText()
    assert.match(code, /^[A-Z\d]{12}$/)
    await guest()
    await draft.fill('原访客未提交的草稿')
    await button('结束本次对话').click()
    await page.waitForFunction(
      () => document.querySelector('textarea[aria-label="文字提问"]')?.value === ''
    )
    assert.equal(await frame.getByText(q, { exact: true }).count(), 0)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await guest()
    // Password inputs have no implicit textbox role.
    const codeInput = controls.locator('input[aria-label="续聊码"]')
    await codeInput.fill('INVALID')
    await button('继续对话').click()
    await controls.getByText('续聊码无效或本浏览器没有该调试会话。', { exact: true }).waitFor()
    assert.equal(messages.length, 0)
    deny = true
    await codeInput.fill(code)
    await button('继续对话').click()
    await controls.getByText('此账户没有读取本次会话的权限。', { exact: true }).first().waitFor()
    assert.equal(await frame.getByText(q, { exact: true }).count(), 0)
    deny = false
    await button('继续对话').click()
    await frame.getByText(q, { exact: true }).first().waitFor()
    assert.ok(messages.every((url) => url.endsWith('/' + stored.sessionId)))
    const serialized = await page.evaluate(() =>
      JSON.stringify(
        Object.entries(localStorage).filter(([k]) => k.startsWith('guide-debug-visit:'))
      )
    )
    assert.ok(!serialized.includes(q) && !serialized.includes('回归核验的回答'))
    await guest()
    await button('结束本次对话').click()
    await guest()
    await codeInput.fill(code)
    hold = true
    await button('继续对话').click()
    await blockedRead
    // A delayed result from the previous actor must never paint after switching schools.
    await page.evaluate(() => window.fixtureVisitScope(42, 8))
    await controls.waitFor({ state: 'hidden' })
    release()
    hold = false
    assert.equal(await codeInput.count(), 0)
    assert.equal(await frame.getByText(q, { exact: true }).count(), 0)
    await page.evaluate(() => window.fixtureVisitScope(99, 7))
    await controls.waitFor({ state: 'hidden' })
    assert.equal(await codeInput.count(), 0)
    console.log(
      'Verified real preview visitor controls, authenticated resume, scoped metadata, draft clearing and stale restoration cancellation.'
    )
  } finally {
    release?.()
    await page.close()
  }
}
