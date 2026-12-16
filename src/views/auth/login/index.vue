<!-- 登录页面 -->
<template>
  <div class="flex w-full h-screen">
    <LoginLeftView :teacher="portal === 'teacher'" />

    <div class="relative flex-1">
      <AuthTopBar />

      <div class="auth-right-wrap">
        <div class="form">
          <h3 class="title">{{ $t('login.title') }}</h3>
          <p class="sub-title" aria-live="polite">{{ portalHint }}</p>
          <ElTabs v-model="portal" stretch class="login-portals" :aria-label="uiText('登录身份')">
            <ElTabPane :label="uiText('教师端')" name="teacher" :disabled="loading" />
            <ElTabPane :label="uiText('管理员')" name="admin" :disabled="loading" />
          </ElTabs>
          <ElAlert
            v-if="hasLegacyModelCredentials"
            type="info"
            :closable="false"
            :title="$t('login.legacyCredentials')"
          />
          <ElForm
            ref="formRef"
            :model="formData"
            :rules="rules"
            :key="formKey"
            @keyup.enter="handleSubmit"
            @submit.prevent
          >
            <ElFormItem prop="email">
              <ElInput
                class="custom-height"
                :placeholder="$t('login.placeholder.email')"
                type="email"
                inputmode="email"
                maxlength="254"
                autocapitalize="none"
                :spellcheck="false"
                autocomplete="username"
                v-model.trim="formData.email"
              />
            </ElFormItem>
            <ElFormItem prop="password">
              <ElInput
                class="custom-height"
                :placeholder="$t('login.placeholder.password')"
                v-model="formData.password"
                type="password"
                autocomplete="current-password"
                show-password
              />
            </ElFormItem>

            <div class="flex-cb mt-2 text-sm">
              <ElCheckbox v-model="formData.rememberPassword">{{
                $t('login.rememberPwd')
              }}</ElCheckbox>
              <RouterLink class="text-theme" :to="{ name: 'ForgetPassword' }">{{
                $t('login.forgetPwd')
              }}</RouterLink>
            </div>

            <div style="margin-top: 30px">
              <ElButton
                class="w-full custom-height"
                type="primary"
                @click="handleSubmit"
                :loading="loading"
                v-ripple
              >
                {{ $t('login.btnText') }}
              </ElButton>
            </div>
          </ElForm>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import AppConfig from '@/config'
  import { uiText } from '@/locales'
  import { displayLanguage } from '@/locales/languages'
  import { useUserStore } from '@/store/modules/user'
  import { useI18n } from 'vue-i18n'
  import { HttpError } from '@/utils/http/error'
  import { fetchLogin, notifyAccountChange } from '@/api/auth'
  import { ElMessage, ElNotification, type FormInstance, type FormRules } from 'element-plus'

  defineOptions({ name: 'Login' })

  const hasLegacyModelCredentials = computed(() => {
    try {
      const legacy = JSON.parse(localStorage.getItem('museum-ai-admin-design-v1') || '{}')
      return (
        Array.isArray(legacy.models) &&
        legacy.models.some((model: { credentialToken?: string }) => Boolean(model?.credentialToken))
      )
    } catch {
      return false
    }
  })

  const { t, locale } = useI18n()
  const formKey = ref(0)
  const portal = ref<NonNullable<Api.Auth.LoginParams['portal']>>('teacher')
  const portalHint = computed(
    () =>
      ({
        zh: { teacher: '教师和学校/组织管理员请在此登录', admin: '仅限平台管理员登录' },
        'yue-HK': { teacher: '教師同學校／機構管理員請喺呢度登入', admin: '只限平台管理員登入' },
        en: {
          teacher: 'For teachers and school administrators',
          admin: 'For platform administrators only'
        }
      })[displayLanguage.value][portal.value]
  )

  // 监听语言切换，重置表单
  watch(locale, () => {
    formKey.value++
  })

  const userStore = useUserStore()
  const router = useRouter()
  const route = useRoute()

  const formRef = ref<FormInstance>()

  const formData = reactive({
    email: '',
    password: '',
    rememberPassword: true
  })

  const rules = computed<FormRules>(() => ({
    email: [
      { required: true, message: t('login.placeholder.email'), trigger: 'blur' },
      { type: 'email', message: uiText('请输入正确的邮箱地址'), trigger: 'blur' }
    ],
    password: [{ required: true, message: t('login.placeholder.password'), trigger: 'blur' }]
  }))

  const loading = ref(false)

  // 登录
  const handleSubmit = async () => {
    if (loading.value || !formRef.value) return

    try {
      // 表单验证
      const valid = await formRef.value.validate().catch(() => false)
      if (!valid) return

      loading.value = true

      // 登录请求
      const { email, password } = formData

      await fetchLogin({
        portal: portal.value,
        email,
        password
      })

      // api-server 使用 HttpOnly Cookie 维护登录会话。
      userStore.setLoginStatus(true)
      await nextTick()
      notifyAccountChange()

      // 登录成功处理
      showLoginSuccessNotice()

      // 获取 redirect 参数，如果存在则跳转到指定页面，否则跳转到首页
      const redirect = route.query.redirect as string
      await router.replace(portal.value === 'teacher' ? '/' : redirect || '/')
    } catch (error) {
      // 统一请求模块会自行处理 HttpError；api-server 登录失败则显示接口返回的消息。
      if (!(error instanceof HttpError)) {
        const message = error instanceof Error ? error.message : t('login.failed')
        ElMessage.error(message)
      }
    } finally {
      loading.value = false
    }
  }

  // 登录成功提示
  const showLoginSuccessNotice = () => {
    setTimeout(() => {
      ElNotification({
        title: t('login.success.title'),
        type: 'success',
        duration: 2500,
        zIndex: 10000,
        message: `${t('login.success.message')}, ${uiText(AppConfig.systemInfo.name.trim())}!`
      })
    }, 1000)
  }
</script>

<style scoped>
  @import './style.css';
</style>

<style lang="scss" scoped>
  .login-portals {
    margin: 16px 0 20px;

    :deep(.el-tabs__header) {
      margin: 0;
    }

    :deep(.el-tabs__item) {
      height: 44px;
      font-size: 15px;
    }

    :deep(.el-tabs__nav-wrap::after) {
      height: 1px;
    }
  }
</style>
