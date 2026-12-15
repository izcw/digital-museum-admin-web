import { LanguageEnum } from '@/enums/appEnum'
import zh from './langs/zh.json'
import yue from './langs/yue-HK.json'
import en from './langs/en.json'

export const messages = {
  [LanguageEnum.ZH]: zh,
  [LanguageEnum.YUE]: yue,
  [LanguageEnum.EN]: en
} satisfies Record<LanguageEnum, typeof zh>
