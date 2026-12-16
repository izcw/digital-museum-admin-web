<!-- 表格行操作 -->
<template>
  <component
    :is="link ? 'a' : 'button'"
    :type="link ? undefined : 'button'"
    :href="link"
    class="art-button-table inline-flex items-center justify-center rounded-md align-middle text-sm"
    :class="iconClass || config.class"
    :style="{ backgroundColor: buttonBgColor, color: iconColor }"
    :aria-label="label || title || uiText(config.label)"
    :title="title || label || uiText(config.label)"
    :aria-busy="loading || undefined"
    :disabled="disabled || loading"
    @click="emit('click', $event)"
  >
    <ArtSvgIcon
      :icon="loading ? 'ri:loader-4-line' : icon || config.icon"
      :class="{ 'animate-spin': loading }"
    />
  </component>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'

  defineOptions({ name: 'ArtButtonTable' })

  const buttons = {
    add: { icon: 'ri:add-fill', class: 'bg-theme/12 text-theme', label: '新增' },
    edit: { icon: 'ri:pencil-line', class: 'bg-secondary/12 text-secondary', label: '编辑' },
    delete: { icon: 'ri:delete-bin-5-line', class: 'bg-error/12 text-error', label: '删除' },
    view: { icon: 'ri:eye-line', class: 'bg-info/12 text-info', label: '查看详情' },
    more: { icon: 'ri:more-2-fill', class: 'bg-theme/12 text-theme', label: '更多操作' },
    enable: { icon: 'ri:play-circle-line', class: 'bg-success/12 text-success', label: '启用' },
    disable: { icon: 'ri:pause-circle-line', class: 'bg-warning/12 text-warning', label: '停用' },
    test: { icon: 'ri:plug-line', class: 'bg-theme/12 text-theme', label: '连接测试' },
    copy: { icon: 'ri:file-copy-line', class: 'bg-theme/12 text-theme', label: '复制' },
    publish: { icon: 'ri:send-plane-line', class: 'bg-success/12 text-success', label: '发布' },
    withdraw: { icon: 'ri:arrow-go-back-line', class: 'bg-warning/12 text-warning', label: '撤回' },
    retry: { icon: 'ri:refresh-line', class: 'bg-theme/12 text-theme', label: '重试' }
  } as const

  interface Props {
    type?: keyof typeof buttons
    icon?: string
    href?: string
    label?: string
    title?: string
    disabled?: boolean
    loading?: boolean
    iconClass?: string
    iconColor?: string
    buttonBgColor?: string
  }

  const props = defineProps<Props>()
  const emit = defineEmits<{ click: [event: MouseEvent] }>()
  const link = computed(() => (props.disabled || props.loading ? undefined : props.href))
  const config = computed(() => buttons[props.type ?? 'more'])
</script>

<style scoped lang="scss">
  .art-button-table {
    flex: none;
    width: 34px;
    height: 32px;
    cursor: pointer;

    &:not(:last-child) {
      margin-inline-end: 10px;
    }

    &:focus-visible {
      outline: 2px solid currentcolor;
      outline-offset: 2px;
    }

    &:disabled {
      cursor: not-allowed;
      opacity: 0.55;
    }
  }
</style>
