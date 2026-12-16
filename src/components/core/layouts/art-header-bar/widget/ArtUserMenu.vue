<!-- 用户菜单 -->
<template>
  <ElPopover
    ref="userMenuPopover"
    placement="bottom-end"
    :width="240"
    :hide-after="0"
    :offset="10"
    trigger="hover"
    :show-arrow="false"
    popper-class="user-menu-popover"
    @show="refreshAccount"
    popper-style="padding: 5px 16px;"
  >
    <template #reference>
      <AccountAvatar
        class="mr-5 c-p max-sm:mr-[16px]"
        :user="userInfo"
        :size="smallScreen ? 26 : 34"
      />
    </template>
    <template #default>
      <div class="pt-3">
        <div class="flex-c pb-1 px-0">
          <AccountAvatar class="mr-3" :user="userInfo" :size="40" />
          <div class="w-[calc(100%-60px)] h-full">
            <span class="block text-sm font-medium text-g-800 truncate" :title="userInfo.nickName">
              {{ userInfo.nickName }}
            </span>
            <span class="block mt-0.5 text-xs text-g-500 truncate" :title="userInfo.email">
              {{ userInfo.email }}
            </span>
          </div>
        </div>
        <ul class="py-4 mt-3 border-t border-g-300/80">
          <li
            v-if="
              !userInfo.schoolId &&
              (userInfo.buttons?.includes('*') || userInfo.buttons?.includes('menu:user-center'))
            "
            class="btn-item"
            @click="goPage('/system/user-center')"
          >
            <ArtSvgIcon icon="ri:user-3-line" />
            <span>{{ $t('topBar.user.userCenter') }}</span>
          </li>
          <li class="btn-item" @click="lockScreen()">
            <ArtSvgIcon icon="ri:lock-line" />
            <span>{{ $t('topBar.user.lockScreen') }}</span>
          </li>
          <div class="w-full h-px my-2 bg-g-300/80"></div>
          <div class="log-out c-p" @click="loginOut">
            {{ $t('topBar.user.logout') }}
          </div>
        </ul>
      </div>
    </template>
  </ElPopover>
</template>

<script setup lang="ts">
  import { useI18n } from 'vue-i18n'
  import AccountAvatar from '@/components/business/account/AccountAvatar.vue'
  import { useMediaQuery, useEventListener } from '@vueuse/core'
  import { mapCurrentUser, type CurrentUser } from '@/api/current-user'
  import { apiServerRequest, signOutAccount } from '@/api/auth'
  import { useRouter } from 'vue-router'
  import { ElMessageBox } from 'element-plus'
  import { useUserStore } from '@/store/modules/user'
  import { mittBus } from '@/utils/sys'

  defineOptions({ name: 'ArtUserMenu' })

  const router = useRouter()
  const { t } = useI18n()
  const userStore = useUserStore()

  const { getUserInfo: userInfo } = storeToRefs(userStore)
  const userMenuPopover = ref()
  const smallScreen = useMediaQuery('(max-width: 639px)')

  // 其他标签页或管理员可能改过头像。仅在账号和本地资料仍一致时应用查询结果。
  let refreshing = false
  async function refreshAccount() {
    const { userId, avatar, nickName, email } = userInfo.value
    if (refreshing || !userId) return
    refreshing = true
    try {
      const { data } = await apiServerRequest.get<{ data: CurrentUser }>('/currentUser', {
        timeout: 8000
      })
      const fresh = mapCurrentUser(data.data)
      const current = userInfo.value
      if (
        fresh.userId !== userId ||
        current.userId !== userId ||
        current.avatar !== avatar ||
        current.nickName !== nickName ||
        current.email !== email
      )
        return
      current.avatar = fresh.avatar
      current.nickName = fresh.nickName
      current.userName = fresh.userName
      current.email = fresh.email
      if (current.schoolId === fresh.schoolId) current.schoolName = fresh.schoolName
    } catch {
      // 临时断网时保留已加载的资料。
    } finally {
      refreshing = false
    }
  }
  useEventListener(window, 'focus', refreshAccount)

  /**
   * 页面跳转
   * @param {string} path - 目标路径
   */
  const goPage = (path: string): void => {
    router.push(path)
  }

  /**
   * 打开锁屏功能
   */
  const lockScreen = (): void => {
    mittBus.emit('openLockScreen')
  }

  /**
   * 用户登出确认
   */
  const loginOut = (): void => {
    closeUserMenu()
    setTimeout(() => {
      ElMessageBox.confirm(t('common.logOutTips'), t('common.tips'), {
        confirmButtonText: t('common.confirm'),
        cancelButtonText: t('common.cancel'),
        customClass: 'login-out-dialog'
      }).then(() => {
        void signOutAccount()
      })
    }, 200)
  }

  /**
   * 关闭用户菜单弹出层
   */
  const closeUserMenu = (): void => {
    setTimeout(() => {
      userMenuPopover.value.hide()
    }, 100)
  }
</script>

<style scoped>
  @reference '@styles/core/tailwind.css';

  @layer components {
    .btn-item {
      @apply flex items-center p-2 mb-3 select-none rounded-md cursor-pointer last:mb-0;

      span {
        @apply text-sm;
      }

      .art-svg-icon {
        @apply mr-2 text-base;
      }

      &:hover {
        background-color: var(--art-gray-200);
      }
    }
  }

  .log-out {
    @apply py-1.5
    mt-5
    text-xs
    text-center
    border
    border-g-400
    rounded-md
    transition-all
    duration-200
    hover:shadow-xl;
  }
</style>
