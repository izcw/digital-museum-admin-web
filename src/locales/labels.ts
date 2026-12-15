import { LanguageEnum } from '@/enums/appEnum'
import { displayLanguage } from './languages'
import labels from './langs/labels.json'

const catalog: Record<string, string[]> = labels

/** 仅翻译界面标签。参数中的账号、藏品等业务数据保持原样。 */
export function uiText(text: string, ...values: unknown[]): string {
  return translateLabel(displayLanguage.value, text, ...values)
}

export function translateLabel(language: string, text: string, ...values: unknown[]): string {
  if (typeof text !== 'string') return ''
  const translations = Object.hasOwn(catalog, text) ? catalog[text] : undefined
  const label =
    language === LanguageEnum.YUE
      ? translations?.[0]
      : language === LanguageEnum.EN
        ? translations?.[1]
        : text
  const template = label ?? text
  if (!values.length) return template
  return template.replace(/\{(\d+)\}/g, (_, index: string) => String(values[Number(index)] ?? ''))
}
