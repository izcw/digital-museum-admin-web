<template><div ref="root" class="markdown-editor" @focusout="flush" /></template>
<script setup lang="ts">
  import { Crepe } from '@milkdown/crepe'
  import '@milkdown/crepe/theme/common/style.css'
  import '@milkdown/crepe/theme/frame.css'
  const props = defineProps<{
    modelValue: string
    readonly?: boolean
    label?: string
    placeholder?: string
  }>()
  const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()
  const root = ref<HTMLElement>()
  let editor: Crepe | undefined
  let lastMarkdown = ''
  let disposed = false

  function publish(value: string) {
    if (props.readonly || value === lastMarkdown) return
    lastMarkdown = value
    emit('update:modelValue', value)
  }

  // Milkdown debounces changes. Commit the last keystroke before submitting or leaving the form.
  function flush() {
    if (editor && !props.readonly) publish(editor.getMarkdown())
  }
  defineExpose({ flush })

  async function createEditor() {
    if (!root.value || disposed) return
    const defaultValue = props.modelValue
    const instance = new Crepe({
      root: root.value,
      defaultValue,
      featureConfigs: props.placeholder
        ? { [Crepe.Feature.Placeholder]: { text: props.placeholder, mode: 'doc' } }
        : undefined
    })
    instance.setReadonly(Boolean(props.readonly))
    instance.on((listener) =>
      listener.markdownUpdated((_ctx, value) => {
        if (editor === instance) publish(value)
      })
    )
    await instance.create()
    if (disposed || defaultValue !== props.modelValue) {
      await instance.destroy()
      if (!disposed) await createEditor()
      return
    }
    instance.setReadonly(Boolean(props.readonly))
    lastMarkdown = instance.getMarkdown()
    editor = instance
    if (props.label) {
      const field = root.value.querySelector('.ProseMirror')
      field?.setAttribute('role', 'textbox')
      field?.setAttribute('aria-label', props.label)
      field?.setAttribute('aria-multiline', 'true')
    }
  }

  onMounted(() => {
    window.addEventListener('pagehide', flush)
    void createEditor()
  })

  watch(
    () => props.modelValue,
    async (value) => {
      if (!editor || lastMarkdown === value) return
      const previous = editor
      editor = undefined
      await previous.destroy()
      await createEditor()
    }
  )
  watch(
    () => props.readonly,
    (value) => editor?.setReadonly(Boolean(value))
  )

  onBeforeUnmount(() => {
    flush()
    disposed = true
    window.removeEventListener('pagehide', flush)
    const previous = editor
    editor = undefined
    void previous?.destroy()
  })
</script>
<style scoped>
  .markdown-editor {
    min-height: 360px;
    overflow: hidden;
    border: 1px solid var(--el-border-color);
    border-radius: 8px;
  }

  :deep(.milkdown) {
    min-height: 340px;
  }
</style>
