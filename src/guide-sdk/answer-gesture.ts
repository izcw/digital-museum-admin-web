// Use the sentence at the audio read-along cursor, including in streamed answers.
export function answerGesture(
  text: string,
  offset: number
): 'idle' | 'speaking' | 'greeting' | 'pointing' | 'emphasis' | 'farewell' {
  const cursor = Math.max(0, Math.min(offset, text.length))
  const boundary = /[。！？!?；;\n]|\.(?=\s|$)/g
  let start = 0
  for (const match of text.slice(0, cursor).matchAll(boundary)) start = match.index! + 1
  const tail = text.slice(start)
  const end = tail.search(boundary)
  const sentence = (end < 0 ? tail : tail.slice(0, end)).trim()
  if (!sentence) return 'idle'
  if (
    /^(?:再[見见]|多[謝谢]|[謝谢][謝谢]|goodbye\b|thank you\b)|(?:下次再[见見会會]|see you next time)[呀啦吧哦]*$/i.test(
      sentence
    )
  )
    return 'farewell'
  if (/^(大家好|你好|您好|歡迎|欢迎|hello|welcome)/i.test(sentence)) return 'greeting'
  if (/請看|请看|你[看睇]|望[吓下]|留意|look at/i.test(sentence)) return 'pointing'
  if (/關鍵|关键|重點|重点|最重要|首先|其次|most important/i.test(sentence)) return 'emphasis'
  if (
    /首先|其次|第[一二三四五六七八九十0-9]+[點点步種种，、：:]|例如|比如|舉例|举例|因[為为]|所以|原因|關鍵|关键|重點|重点|留意|你[看睇]|請看|请看|可以[看到見见睇]|總[結结]|总[结結]|firstly|for example|because|notice|look at/i.test(
      sentence
    )
  )
    return 'speaking'
  if (
    /^(你好|您好|多謝|多谢|謝謝|谢谢|再[見见]|唔使客氣|不客气|hello|thank you|goodbye)/i.test(
      sentence
    )
  )
    return 'idle'
  // Sustained exposition can use the explanatory gesture even without a cue word.
  return sentence.replace(/[\s，、,:：]/g, '').length >= 22 ? 'speaking' : 'idle'
}
