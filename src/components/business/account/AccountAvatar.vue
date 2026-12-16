<template>
  <span class="inline-flex max-w-full items-center gap-2 align-middle">
    <ElAvatar
      class="shrink-0"
      :size="size"
      :src="user.avatar || undefined"
      :alt="uiText('用户头像')"
      :aria-label="uiText('用户头像')"
      role="img"
    >
      {{ initial }}
    </ElAvatar>
    <span v-if="showName" class="truncate" :title="user.nickName">{{ user.nickName }}</span>
  </span>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'

  const props = withDefaults(
    defineProps<{
      user: { nickName?: string; avatar?: string | null }
      size?: number
      showName?: boolean
    }>(),
    { size: 32 }
  )

  const initial = computed(
    () => Array.from(props.user.nickName?.trim() || '')[0]?.toUpperCase() || '?'
  )
</script>
