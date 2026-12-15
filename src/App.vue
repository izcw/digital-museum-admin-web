<template>
  <ElConfigProvider
    size="default"
    :locale="locales[activeLanguage.value]"
    :z-index="3000"
    :card="{
      shadow: 'never'
    }"
  >
    <RouterView></RouterView>
  </ElConfigProvider>
</template>

<script setup lang="ts">
  import { useUserStore } from './store/modules/user'
  import zh from 'element-plus/es/locale/lang/zh-cn'
  import yue from 'element-plus/es/locale/lang/zh-hk'
  import en from 'element-plus/es/locale/lang/en'
  import { useI18n } from 'vue-i18n'
  import { LanguageEnum } from '@/enums/appEnum'
  import { supportedLanguage } from '@/locales/languages'
  import { systemUpgrade } from './utils/sys'
  import { toggleTransition } from './utils/ui/animation'
  import { checkStorageCompatibility } from './utils/storage'
  import { initializeTheme } from './hooks/core/useTheme'

  const userStore = useUserStore()
  const { language } = storeToRefs(userStore)

  const { locale } = useI18n({ useScope: 'global' })
  const activeLanguage = computed(() => supportedLanguage(language.value))
  const locales = {
    [LanguageEnum.ZH]: zh,
    [LanguageEnum.YUE]: yue,
    [LanguageEnum.EN]: en
  }

  watchEffect(() => {
    locale.value = activeLanguage.value.value
    document.documentElement.lang = activeLanguage.value.lang
  })

  onBeforeMount(() => {
    toggleTransition(true)
    initializeTheme()
  })

  onMounted(() => {
    checkStorageCompatibility()
    toggleTransition(false)
    systemUpgrade()
  })
</script>
