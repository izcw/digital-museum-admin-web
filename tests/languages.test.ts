import assert from 'node:assert/strict'
import { test } from 'node:test'
import { computed } from 'vue'
import { LanguageEnum } from '../src/enums/appEnum'
import { translateLabel, uiText } from '../src/locales/labels'
import { displayLanguage, languageOptions, supportedLanguage } from '../src/locales/languages'
import { messages } from '../src/locales/messages'
import labels from '../src/locales/langs/labels.json'
import { connectionLabel, connectionStatusColumn } from '../src/views/ai/shared/model-connection'

function paths(value: unknown, prefix = ''): string[] {
  if (typeof value === 'string') {
    assert.ok(value.trim(), prefix)
    return [prefix]
  }
  assert.ok(value && typeof value === 'object', prefix)
  return Object.entries(value)
    .flatMap(([key, child]) => paths(child, prefix + '.' + key))
    .sort()
}

test('language menu, document languages and fallback stay in sync', () => {
  assert.deepEqual(
    languageOptions.map(({ value, label, lang }) => [value, label, lang]),
    [
      ['zh', '简体中文', 'zh-CN'],
      ['yue-HK', '繁體中文（粵語）', 'yue-HK'],
      ['en', 'English', 'en']
    ]
  )
  for (const option of languageOptions) {
    assert.equal(supportedLanguage(option.value), option)
    assert.deepEqual(paths(messages[option.value]), paths(messages.zh))
  }
  assert.equal(supportedLanguage('unsupported').value, LanguageEnum.ZH)
  assert.equal(supportedLanguage(null).value, LanguageEnum.ZH)
  assert.equal(messages[LanguageEnum.YUE].login.title, '歡迎返嚟')
  assert.equal(messages[LanguageEnum.EN].topBar.language, 'Switch language')
})

test('both translations keep all numbered parameters in each business label', () => {
  const args = (value: string) => (value.match(/\{\d+\}/g) || []).sort()
  for (const [source, translations] of Object.entries(labels)) {
    assert.equal(translations.length, 2, source)
    for (const translated of translations) {
      assert.ok(translated.trim(), source)
      assert.deepEqual(args(translated), args(source), source)
    }
  }
})

test('substitution preserves business data, markup-like text and literal placeholders', () => {
  const name = '张三 {0} · 知识库 $& <A>'
  for (const { value } of languageOptions) {
    assert.equal(translateLabel(value, name), name)
    assert.equal(translateLabel(value, 'constructor'), 'constructor')
    assert.equal(translateLabel(value, '__proto__'), '__proto__')
    assert.ok(translateLabel(value, '确定删除模型“{0}”吗？', name).includes(name))
  }
  assert.equal(translateLabel('en', '近 {0} 天', 0), 'Last 0 days')
  assert.equal(translateLabel('yue-HK', '近 {0} 天', 14), '最近 14 日')
  assert.equal(translateLabel('zh', '近 {0} 天', 7), '近 7 天')
  assert.equal(translateLabel('invalid', '保存'), '保存')
})

test('switching language updates navigation and model status without changing the row', () => {
  const before = displayLanguage.value
  const result = Object.freeze({ ok: true, latencyMs: 325, message: '请求成功' })
  const menu = computed(() => uiText('设备管理'))
  const status = computed(() => connectionLabel(result))
  try {
    for (const [lang, expectedMenu, expectedColumn, expectedStatus] of [
      [LanguageEnum.YUE, '裝置管理', '連線狀態', '成功 · 325 ms'],
      [LanguageEnum.EN, 'Devices', 'Connection', 'Success · 325 ms'],
      [LanguageEnum.ZH, '设备管理', '连接状态', '成功 · 325 ms']
    ] as const) {
      displayLanguage.value = lang
      assert.equal(menu.value, expectedMenu)
      assert.equal(connectionStatusColumn(() => result).label, expectedColumn)
      assert.equal(status.value, expectedStatus)
    }
  } finally {
    displayLanguage.value = before
  }
})
