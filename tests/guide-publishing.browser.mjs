import assert from 'node:assert/strict'

export const publishingEntry = `
import {createApp, h} from 'vue'
import {createPinia} from 'pinia'
import 'element-plus/dist/index.css'
import Publishing from '/src/views/ai/shared/GuidePublishing.vue'
import {guideConfiguration,sceneState} from '/src/views/ai/shared/scene-store.ts'
import {aiState,resolveScript} from '/src/views/ai/shared/ai-store.ts'
import {accessActionGroups} from '/src/views/ai/digital/detail/action-groups.ts'
const guide = sceneState.identities.find(g => g.id === 'zhi-jin')
const config = guideConfiguration(guide.id)
const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/iNEAAAAASUVORK5CYII='
const clip = (id) => ({id, name:id, source:new File([id],id+'.webm',{type:'video/webm'})})
await accessActionGroups(guide.id, groups=>{
  groups.splice(1)
  groups[0].videos = [clip('stand2'),clip('stand1')]
  groups.push({id:'voice-motion',name:'说话',description:'',phase:'speaking',videos:[clip('talk')]})
})
Object.assign(guide, {enabled:true,name:'发布测试讲解员',role:'语气温和，先回应访客的问题。',voice:'测试音色',avatar:image,faceCloseup:image})
const home = config.scenes.find(s => s.id === 'home')
const prompt = aiState.prompt.find(p=>p.status==='enabled' && p.releases?.length)
const welcome = resolveScript({id:guide.id,scripts:home.scripts},'welcome')
aiState.models.push({id:98761,purpose:'chat',status:'enabled',model:'fixture-chat'}, {id:98762,purpose:'tts',status:'enabled',model:'fixture-speech'})
Object.assign(home,{modelId:98761,knowledgeIds:[],promptId:prompt.id,promptVersion:prompt.releases[0].version,scripts:{welcome:welcome.id}})
config.scenes=[home]
config.usageScope={kind:'school',schools:[{id:'7',name:'测试学校'}]}
config.speech={modelId:98762,language:'Chinese,Yue',voiceId:'fixture-yue',voiceName:'粤语测试音色'}
window.publishExpected = {promptId:prompt.id, welcomeId:welcome.id}
window.localPublished = () => sceneState.guideReleases.filter(r=>r.guideId===guide.id).map(r=>({ id:r.id, publicationId:r.publicationId, note:r.note }))
createApp({render:()=>h(Publishing,{guideId:guide.id})}).use(createPinia()).mount('#app')
`

export async function verifyGuidePublication(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } })
  page.setDefaultTimeout(20000)
  const calls = []
  const synchronized = new Map()
  let failSave = false
  let catalog = { revision: 3, defaultGuideId: '', guides: [] }
  const asset = '/guide-runtime/assets/' + '1'.repeat(64)
  // This page's complete API is an in-memory transport; never forward a write.
  await page.route('**/*', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin !== origin) return route.abort()
    if (url.pathname === '/guide-publish-test')
      return route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: '<main id="app"></main><script type="module" src="/@id/guide-publishing-entry"></script>'
      })
    if (url.pathname === '/school-admins/schools')
      return route.fulfill({
        json: { records: [{ id: '7', name: '测试学校', code: 'fixture' }], total: 1 }
      })
    if (url.pathname.startsWith('/content-vectors/libraries/')) {
      const id = url.pathname.split('/').at(-1)
      if (req.method() === 'PUT') {
        const form = await new Response(req.postDataBuffer(), {
          headers: { 'Content-Type': req.headers()['content-type'] }
        }).formData()
        synchronized.set(id, JSON.parse(await form.get('snapshot').text()))
      }
      return route.fulfill({ json: { revision: synchronized.has(id) ? 'fixture' : '' } })
    }
    if (url.pathname === '/guide-runtime/catalog' && req.method() === 'GET') {
      calls.push('read')
      return route.fulfill({ json: catalog })
    }
    if (url.pathname === '/guide-runtime/assets' && req.method() === 'POST') {
      const form = await new Response(req.postDataBuffer(), {
        headers: { 'Content-Type': req.headers()['content-type'] }
      }).formData()
      const file = form.get('file')
      assert.ok(file?.size > 0)
      calls.push('asset')
      if (file.type === 'video/webm') {
        const ids = { stand2: '2', stand1: '3', talk: '4' }
        return route.fulfill({
          json: { url: '/guide-runtime/assets/' + ids[await file.text()].repeat(64) }
        })
      }
      return route.fulfill({ json: { url: asset } })
    }
    if (url.pathname === '/guide-runtime/catalog' && req.method() === 'PUT') {
      calls.push('save')
      if (failSave)
        return route.fulfill({ status: 409, json: { message: '目录已更新，请重新发布' } })
      const form = await new Response(req.postDataBuffer(), {
        headers: { 'Content-Type': req.headers()['content-type'] }
      }).formData()
      const next = JSON.parse(form.get('catalog'))
      assert.equal(next.revision, catalog.revision)
      catalog = { ...next, revision: next.revision + 1 }
      return route.fulfill({ json: { revision: catalog.revision } })
    }
    return req.method() === 'GET' ? route.continue() : route.abort()
  })
  const pageErrors = []
  page.on('pageerror', (e) => pageErrors.push(e.message))
  page.on('requestfailed', (req) => pageErrors.push(req.url() + ' ' + req.failure()?.errorText))
  try {
    await page.goto(origin + '/guide-publish-test', { waitUntil: 'domcontentloaded' })
    const submit = page.getByRole('button', { name: '发布当前草稿' })
    await submit.waitFor()
    assert.deepEqual(
      await page.locator('.guide-publishing > .el-card__body > p.error').allInnerTexts(),
      []
    )
    await page.getByText('测试学校（fixture）', { exact: true }).first().waitFor()
    await page.getByPlaceholder('显示在一体机代表人物页').fill('对馆藏充满好奇的讲解员。')
    const note = page.getByPlaceholder('例如：为某学校定制校服形象与欢迎设定')
    const confirm = async () => page.locator('.el-message-box__btns .el-button--primary').click()
    await note.fill('首次发布')
    await submit.click()
    await confirm()
    await page.getByText('已同步至服务端', { exact: true }).waitFor()
    assert.equal(calls[0], 'read')
    assert.ok(calls.filter((v) => v === 'asset').length >= 2)
    assert.equal(calls.at(-1), 'save')
    const [row] = catalog.guides
    const expected = await page.evaluate(() => window.publishExpected)
    assert.equal(row.id, 'zhi-jin')
    assert.equal(row.name, '发布测试讲解员')
    assert.equal(row.persona, '语气温和，先回应访客的问题。')
    assert.equal(row.description, '对馆藏充满好奇的讲解员。')
    assert.equal(row.face, asset)
    assert.equal(row.avatar, asset)
    assert.deepEqual(
      row.motion.idle,
      ['2', '3'].map((i) => '/guide-runtime/assets/' + i.repeat(64))
    )
    assert.equal(row.video, row.motion.idle[0])
    assert.deepEqual(row.motion.speaking, ['/guide-runtime/assets/' + '4'.repeat(64)])
    assert.equal(row.language, 'yue-HK')
    assert.equal(row.voices.find((v) => v.language === 'yue-HK').voiceName, '粤语测试音色')
    assert.equal(row.chatModel, 'fixture-chat')
    assert.equal(row.speechModel, 'fixture-speech')
    assert.equal(row.publishSchoolId, 7)
    assert.deepEqual(
      row.scope.schools.map((s) => s.id),
      ['7']
    )
    assert.deepEqual(row.ruleIds, [String(expected.promptId)])
    assert.ok(row.phraseIds.includes(String(expected.welcomeId)))
    assert.equal(row.knowledge, undefined)
    assert.equal(row.collectionIds, undefined)
    assert.equal(synchronized.size, 0)
    assert.ok(row.publicationId)
    const initial = await page.evaluate(() => window.localPublished())
    assert.equal(initial[0].publicationId, row.publicationId)
    failSave = true
    await note.fill('预期写入失败')
    await submit.click()
    await confirm()
    await page.locator('.el-message--error').waitFor()
    assert.deepEqual(await page.evaluate(() => window.localPublished()), initial)
    assert.equal(catalog.guides[0].publicationId, row.publicationId)
    failSave = false
    await page.getByRole('button', { name: '撤回', exact: true }).click()
    await confirm()
    await page.locator('table').getByText('已撤回', { exact: true }).first().waitFor()
    assert.equal(catalog.guides[0].withdrawn, true)
    assert.deepEqual(pageErrors, [])
    console.log(
      'Verified school-scoped guide publication, real asset upload, catalog rollback and withdrawal with an isolated transport.'
    )
  } catch (e) {
    throw new Error(
      '发布回归页面：' +
        (await page.locator('body').innerText()) +
        '；请求：' +
        calls.join('、') +
        '；' +
        pageErrors.join('、'),
      { cause: e }
    )
  } finally {
    await page.close()
  }
}
