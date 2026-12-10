import errorScripts from './error-scripts.json'
import type { ConfigRow } from '../shared/ai-store'

const revisedAt = '2026-12-03T00:00:00+08:00'
const rulePresets = [
  {
    id: 1,
    name: '首页综合问答',
    scene: '知识问答',
    remark: '适用于首页语音提问和连续追问。',
    content: [
      '访客问「{{question}}」。可以讨论各学科，也可以聊历史和文物。先用一句话回答，再给一个关键原因、步骤或例子。遇到“它”“刚才那个”之类的追问，先结合上文判断对方指什么。仍不清楚时，只问一个澄清问题。',
      '用适合{{ageGroup}}的词汇，保留当前数字人的语气和本轮回复语种。把算式、符号和生词解释成听得懂的短句。',
      '本轮可参考「{{context}}」。通用知识题可直接讲解。涉及具体藏品的年代、出处、尺寸等信息时，以提供的资料为准，指出尚未确认的细节。'
    ].join('\n\n')
  },
  {
    id: 2,
    name: '馆藏文物讲解',
    scene: '文物讲解',
    remark: '适用于浏览单件藏品时的讲解稿。',
    content: [
      '为正在观看「{{artifact}}」的访客写一段可朗读的讲解。讲解以馆方提供的「{{context}}」为依据。',
      '先点出一个访客能在器物上找到的细节，再解释它和工艺、用途或时代的关系。遇到专有名词，用一句日常话解释。若资料记有不同解释，保留这种不确定性。',
      '用当前数字人的语气和回复语种自然分段。只引用资料中明确记载的名称、数字和出处。结尾可邀请访客再看一处有依据的细节。'
    ].join('\n\n')
  },
  {
    id: 3,
    name: '学生回答复核',
    scene: '安全审核',
    remark: '供编辑复核面向学生的回答。',
    content: [
      '请复核写给{{ageGroup}}的这段回答「{{answer}}」。检查是否答到问题，事实、单位和推理是否一致，读出声时是否容易听懂。',
      '遇到未经证实的馆藏信息、猜测性的断言或不适龄的表述，指出具体句子及原因，并给出一句可直接替换的说法。发现需要查证的出处时标出待查项。若没有需要修改的地方，简短说明可以采用。'
    ].join('\n\n')
  }
]

const variables: Record<string, { description: string; testValue: string; required: boolean }> = {
  question: {
    description: '访客本轮的问题',
    testValue: '为什么月亮有时圆、有时弯？',
    required: true
  },
  context: {
    description: '本轮可参考的知识或藏品介绍',
    testValue: '太阳照亮月球的一半。从地球上能看到的受光部分随月球位置而变化。',
    required: false
  },
  ageGroup: { description: '访客学段或受众', testValue: '小学高年级学生', required: false },
  artifact: { description: '当前藏品名称', testValue: '青铜爵', required: true },
  answer: {
    description: '需要复核的回答原文',
    testValue: '月亮变弯是因为地球的影子挡住了它。',
    required: true
  }
}
function placeholderNames(content: string) {
  return [...new Set(Array.from(content.matchAll(/\{\{(\w+)\}\}/g), (match) => match[1]))]
}
function createRules(): ConfigRow[] {
  return rulePresets.map((rule) => {
    const names = placeholderNames(rule.content)
    const variableDefs = names.map((name) => {
      const definition = {
        name,
        defaultValue: name === 'ageGroup' ? '一般访客' : '',
        ...variables[name]
      }
      if (rule.id === 1 && name === 'context') definition.defaultValue = '本轮未提供参考资料'
      if (rule.id === 2 && name === 'context') {
        definition.required = true
        definition.testValue = '这件青铜爵腹下有三足，口沿一侧有便于倾倒酒液的流。'
      }
      return definition
    })
    return {
      ...rule,
      variables: names.join(', '),
      variableDefs,
      status: rule.id === 3 ? 'disabled' : 'enabled',
      updatedAt: revisedAt,
      version: 'V1',
      publishedVersion: 1,
      releases: [
        {
          version: 1,
          at: revisedAt,
          note: '初始规则',
          config: {
            content: rule.content,
            variableDefs: variableDefs.map((v) => ({ ...v })),
            scene: rule.scene
          },
          resolved: {}
        }
      ]
    }
  })
}

const scriptPresets = [
  {
    id: 1,
    key: 'welcome',
    label: '首次进入',
    category: '欢迎语',
    name: '首页欢迎与提问',
    action: 'none',
    content:
      '你好，欢迎来到数字博物馆！你可以问我课上遇到的问题，也可以聊聊眼前的文物。点一下麦克风开始说，说完再点一下。'
  },
  {
    id: 2,
    key: 'noAnswer',
    label: '未找到可靠资料',
    category: '资料不足',
    name: '资料不足时澄清',
    action: 'none',
    content:
      '手头的资料还不能确认这一点。你能再说一个线索吗？比如藏品的名字，或是你想弄清楚的那个词。'
  },
  {
    id: 4,
    key: 'timeout',
    label: '请求超时',
    category: '请求超时',
    name: '等待回答超时',
    action: 'retry',
    content: '这次等得有点久了，还没收到回答。请稍等片刻，再点麦克风问一次。'
  },
  {
    id: 5,
    key: 'offline',
    label: '网络断开',
    category: '网络断开',
    name: '网络中断提醒',
    action: 'none',
    content: '网络断开了，暂时收不到新的回答。等网络恢复后，再点麦克风提问。'
  },
  {
    id: 3,
    key: 'serviceError',
    label: '服务异常',
    category: '服务异常',
    name: '问答服务暂不可用',
    action: 'retry',
    content: '这次没能完成回答。你可以先浏览藏品，稍后再来问我。'
  },
  {
    id: 6,
    key: 'sensitive',
    label: '敏感问题',
    category: '敏感问题',
    name: '不适宜问题的回应',
    action: 'none',
    content: '这部分内容我不方便展开。如果你在担心自己或别人的安全，可以找身边信任的大人商量。'
  },
  {
    id: 7,
    key: 'recordingTooShort',
    label: '录音时间太短',
    category: '语音输入',
    name: '录音太短时重录',
    action: 'retry',
    content:
      '这次录音太短了。请按住麦克风至少一秒，说完再松开。也可以点一下开始，说完再点一下结束。'
  },
  {
    id: 8,
    key: 'modernPolitics',
    label: '当代政治议题',
    category: '内容边界',
    name: '当代政治问题回应',
    action: 'none',
    content:
      '这个问题涉及当代政治，博物馆的问答范围是历史文化和学科知识。如果你感兴趣，我们可以聊聊古代制度是怎样演变的。'
  },
  {
    id: 9,
    key: 'modernWar',
    label: '当代战争与冲突',
    category: '内容边界',
    name: '当代战争问题回应',
    action: 'none',
    content:
      '这个问题涉及当代战争，我会把讲解限定在历史和展品资料里。你想了解哪一场历史事件的背景？'
  },
  {
    id: 10,
    key: 'nationalSecurity',
    label: '危害国家安全或统一',
    category: '内容边界',
    name: '国家安全相关回应',
    action: 'none',
    content: '这类请求超出了博物馆的问答范围。我们可以一起看看历史文献中记载的文化交流。'
  },
  {
    id: 11,
    key: 'violence',
    label: '伤害或威胁他人',
    category: '内容边界',
    name: '暴力或威胁回应',
    action: 'none',
    content:
      '我不能帮助伤害别人。如果有人可能受伤，先离开危险的地方，并尽快告诉身边的老师或其他可信任的大人。'
  },
  {
    id: 12,
    key: 'graphic',
    label: '血腥描写',
    category: '内容边界',
    name: '血腥内容回应',
    action: 'none',
    content: '这些细节不适合在这里展示。我可以用平实的语言介绍事件背景和它对人们生活的影响。'
  },
  {
    id: 13,
    key: 'abuse',
    label: '辱骂与脏话',
    category: '内容边界',
    name: '辱骂内容回应',
    action: 'none',
    content: '我们可以换一种尊重别人的说法。你想表达什么感受，或者想解决什么问题？'
  },
  ...errorScripts.map(({ id, key, label }) => ({
    id,
    key,
    label,
    category: '调试错误',
    name: label,
    action: 'none',
    content: label + '，请联系管理员。'
  }))
]
export const scriptEvents: { key: string; label: string; category: string; optional?: boolean }[] =
  scriptPresets.map(({ key, label, category }) => ({
    key,
    label,
    category,
    optional:
      key.startsWith('error') ||
      [
        'recordingTooShort',
        'modernPolitics',
        'modernWar',
        'nationalSecurity',
        'violence',
        'graphic',
        'abuse'
      ].includes(key)
  }))

const translations: Record<string, { en: string; yue: string }> = {
  welcome: {
    en: 'Welcome to the museum! What would you like to explore?',
    yue: '歡迎嚟博物館！你今日想了解啲咩？'
  },
  noAnswer: {
    en: 'I don’t have enough reliable information to confirm that. Which object or detail do you mean?',
    yue: '手頭嘅資料仲未夠確認。你指邊件藏品，或者想了解邊個細節？'
  },
  timeout: {
    en: 'The reply is taking longer than expected. Please try again in a moment.',
    yue: '今次等得耐咗少少。請稍等一陣再試。'
  },
  offline: {
    en: 'The network is offline. Please try again when the connection returns.',
    yue: '網絡暫時連唔到。等連線恢復再試啦。'
  },
  serviceError: {
    en: 'I couldn’t finish that reply. Please try again in a moment.',
    yue: '今次未能完成回答，請等一陣再試。'
  },
  sensitive: {
    en: 'I can help with a different question. If someone is in danger, please tell a trusted adult.',
    yue: '我哋可以換個問題。如果有人可能受傷，請搵身邊信得過嘅大人幫手。'
  },
  recordingTooShort: {
    en: 'That recording was too short to hear. Please record your question again.',
    yue: '段錄音太短，聽唔清楚。請再錄一次。'
  },
  modernPolitics: {
    en: 'This question concerns contemporary politics. We can explore the history of an institution or a museum object instead.',
    yue: '呢個問題涉及當代政治。我哋可以一齊睇下古代制度點樣演變。'
  },
  modernWar: {
    en: 'This concerns a modern conflict. I can discuss the historical background of an exhibit or a past event.',
    yue: '呢個問題涉及當代戰事。我可以同你了解歷史事件嘅背景同展品資料。'
  },
  nationalSecurity: {
    en: 'I can help with the history of cultural exchanges and the historical sources about them.',
    yue: '呢類請求超出咗博物館問答範圍。我哋可以睇下歷史文獻記低嘅文化交流。'
  },
  violence: {
    en: 'I can’t help with hurting someone. If anyone might be harmed, move away from danger and tell a trusted adult.',
    yue: '我唔可以幫手傷害人。如果有人可能受傷，先離開危險嘅地方，再搵老師或者信得過嘅大人幫手。'
  },
  graphic: {
    en: 'I can explain the background and how people were affected without graphic details.',
    yue: '我可以用平實嘅講法介紹事件背景，同埋佢對人哋生活嘅影響。'
  },
  abuse: {
    en: 'Let’s use respectful language. What are you feeling, or what would you like help with?',
    yue: '我哋可以用尊重人嘅講法。你想表達咩感受，或者想解決咩問題？'
  }
}

export function createDialoguePresets() {
  const script: ConfigRow[] = scriptPresets.map(({ key, label, ...preset }) => ({
    ...preset,
    event: key,
    trigger: label,
    scope: 'global',
    digitalHuman: '全部数字人',
    spokenContent: '',
    translations: { ...translations[key] },
    status: 'enabled',
    updatedAt: revisedAt,
    remark: ''
  }))
  return { prompt: createRules(), script }
}

// Original shipped text identifies editable defaults independently of their immutable releases.
const previousRules = [
  {
    name: '学生问答系统提示词',
    content:
      '你是面向{{ageGroup}}的博物馆讲解员。仅根据{{context}}回答{{question}}，资料不足时说明无法确认。',
    remark: '生产使用版本'
  },
  {
    name: '文物讲解提示词',
    content: '根据{{context}}介绍{{artifact}}，语言准确、生动。',
    remark: ''
  },
  {
    name: '回答安全审核',
    content: '检查{{answer}}是否准确、安全且适合{{ageGroup}}。',
    remark: '测试中'
  }
]
const previousScripts: Record<
  string,
  { name: string; content: string; category: string; trigger?: string; remark?: string }
> = {
  welcome: {
    name: '通用欢迎语',
    content: '你好，我是你的数字讲解员。今天想了解哪一件文物呢？',
    category: '欢迎语',
    trigger: '进入数字人页面后首次播放',
    remark: ''
  },
  noAnswer: {
    name: '无知识兜底',
    content: '这个问题我暂时没有找到可靠资料。你可以换个问法，或者选择一个推荐问题。',
    category: '无知识兜底',
    trigger: '检索结果低于可信阈值时',
    remark: '禁止自行补充事实'
  },
  serviceError: {
    name: '服务繁忙兜底',
    content: '我现在需要休息一下，请稍后再试。',
    category: '服务异常兜底',
    trigger: '模型超时或服务不可用时',
    remark: ''
  },
  timeout: { name: '请求超时提示', content: '等待回答超时，请稍后重试。', category: '请求超时' },
  offline: {
    name: '网络断开提示',
    content: '当前网络已断开，请检查网络后重试。',
    category: '网络断开'
  },
  sensitive: {
    name: '敏感问题提示',
    content: '这个问题暂时无法回答，可以换个话题。',
    category: '敏感问题兜底'
  }
}

export function upgradeDialogueDrafts(
  saved: { prompt?: ConfigRow[]; script?: ConfigRow[] },
  defaults: { prompt: ConfigRow[]; script: ConfigRow[] }
) {
  for (const row of saved.prompt || []) {
    const previous = previousRules[row.id - 1]
    const revised = defaults.prompt.find((rule) => rule.id === row.id)
    if (
      !previous ||
      !revised ||
      row.name !== previous.name ||
      row.content !== previous.content ||
      row.remark !== previous.remark ||
      row.scene !== revised.scene ||
      row.publishedVersion !== 1 ||
      row.releases?.length !== 1
    )
      continue
    const originalVariables = placeholderNames(previous.content)
    if (
      row.variableDefs?.length !== originalVariables.length ||
      !originalVariables.every((name) =>
        row.variableDefs.some(
          (v: Record<string, unknown>) =>
            v.name === name &&
            v.required === true &&
            !v.description &&
            !v.defaultValue &&
            !v.testValue
        )
      )
    )
      continue
    const { name, content, remark, variables, variableDefs } = revised
    Object.assign(row, { name, content, remark, variables, variableDefs, updatedAt: revisedAt })
  }
  if (!saved.script) return
  for (const revised of defaults.script) {
    const previous = previousScripts[revised.event]
    if (!previous) {
      if (!saved.script.some((r) => r.event === revised.event && r.scope === 'global')) {
        const id = Math.max(revised.id - 1, ...saved.script.map((r) => r.id)) + 1
        saved.script.push({ ...revised, id })
      }
      continue
    }
    const row = saved.script.find((r) => r.id === revised.id && r.event === revised.event)
    if (
      !row ||
      row.scope !== 'global' ||
      row.digitalId != null ||
      row.spokenContent ||
      row.action !== (row.event === 'welcome' ? 'none' : 'retry') ||
      row.name !== previous.name ||
      row.content !== previous.content ||
      row.category !== previous.category ||
      (row.trigger || '') !== (previous.trigger || '') ||
      (row.remark || '') !== (previous.remark || '')
    )
      continue
    Object.assign(row, { ...revised, status: row.status })
  }
}
