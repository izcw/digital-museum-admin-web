import { shallowRef } from 'vue'
import { LanguageEnum } from '@/enums/appEnum'

/** 与用户设置共用同一个语言值。更新词典不会重建当前选择。 */
export const displayLanguage = shallowRef(LanguageEnum.ZH)

export const languageOptions = [
  { value: LanguageEnum.ZH, label: '简体中文', lang: 'zh-CN' },
  { value: LanguageEnum.YUE, label: '繁體中文（粵語）', lang: 'yue-HK' },
  { value: LanguageEnum.EN, label: 'English', lang: 'en' }
]

export function supportedLanguage(value: unknown) {
  return languageOptions.find((option) => option.value === value) ?? languageOptions[0]
}
