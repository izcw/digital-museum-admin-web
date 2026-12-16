<template>
  <ElDialog
    v-model="visible"
    :title="title"
    width="min(1000px, 94vw)"
    class="art-editor-dialog"
    align-center
    append-to-body
    destroy-on-close
    :close-on-click-modal="false"
    :close-on-press-escape="!saving"
    :show-close="!saving"
    :before-close="requestClose"
    @closed="emit('closed')"
  >
    <div :inert="saving" :aria-busy="saving">
      <slot />
    </div>
    <template #footer>
      <ElButton :disabled="saving" @click="requestClose(() => (visible = false))">
        {{ uiText('取消') }}
      </ElButton>
      <ElButton type="primary" :disabled="disabled" :loading="saving" @click="emit('save')">
        {{ saveText || uiText('保存') }}
      </ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ElMessageBox } from 'element-plus'
  import { uiText } from '@/locales/labels'

  const visible = defineModel<boolean>({ required: true })
  const props = defineProps<{
    title: string
    saving: boolean
    disabled?: boolean
    saveText?: string
    isDirty: () => boolean
  }>()
  const emit = defineEmits<{ save: []; closed: [] }>()
  let confirming = false

  async function requestClose(done: () => void) {
    if (props.saving || confirming) return
    if (props.isDirty()) {
      confirming = true
      try {
        await ElMessageBox.confirm(uiText('放弃未保存的内容？'), uiText('未保存修改'), {
          type: 'warning',
          closeOnClickModal: false
        })
      } catch {
        return
      } finally {
        confirming = false
      }
    }
    done()
  }
</script>

<style lang="scss">
  .el-dialog.art-editor-dialog {
    display: flex;
    flex-direction: column;
    max-height: 92vh;
    max-height: 92dvh;

    > .el-dialog__header {
      padding-bottom: 14px;
      border-bottom: 1px solid var(--el-border-color-lighter);
    }

    > .el-dialog__body {
      min-height: 0;
      padding: 18px 4px !important;
      overflow: auto;
      overscroll-behavior: contain;
    }

    > .el-dialog__footer {
      padding-top: 14px;
      border-top: 1px solid var(--el-border-color-lighter);
    }

    .el-form-item__content {
      min-width: 0;
    }

    .markdown-editor {
      width: 100%;
      min-height: 150px;
      max-height: 32vh;
      overflow: auto;
      line-height: 1.6;

      &:focus-within {
        border-color: var(--el-color-primary);
      }

      .milkdown,
      .milkdown .ProseMirror {
        min-height: 148px;
      }

      .milkdown .ProseMirror {
        padding: 12px 36px;
        font-size: 14px;
      }
    }

    @media (width <= 640px) {
      .el-form-item {
        display: block;
        margin-bottom: 18px;
      }

      .el-form-item__label {
        justify-content: flex-start;
        width: auto !important;
        height: auto;
        padding: 0 0 6px;
        line-height: 1.4;
      }
    }
  }
</style>
