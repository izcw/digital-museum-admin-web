<template>
  <div v-loading="loading" class="slides-preview">
    <ElAlert v-if="error" :title="error" type="warning" :closable="false" />
    <div
      v-show="!error"
      ref="host"
      class="slides-preview__pages"
      :aria-label="uiText('演示文稿预览')"
    />
  </div>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { ref, watch } from 'vue'
  import type { PptxViewer } from '@aiden0z/pptx-renderer'

  const props = defineProps<{ src: string }>()
  const host = ref<HTMLElement>()
  const error = ref('')
  const loading = ref(true)

  watch(
    [() => props.src, host],
    async ([source, element], _, onCleanup) => {
      if (!element) return
      const controller = new AbortController()
      const pages = document.createElement('div')
      element.replaceChildren(pages)
      let viewer: PptxViewer | undefined
      onCleanup(() => {
        controller.abort()
        viewer?.destroy()
        pages.remove()
      })
      loading.value = true
      error.value = ''
      try {
        const [library, response] = await Promise.all([
          import('@aiden0z/pptx-renderer'),
          fetch(source, { signal: controller.signal })
        ])
        if (!response.ok) throw new Error()
        const data = await response.arrayBuffer()
        if (controller.signal.aborted) return
        viewer = new library.PptxViewer(pages, {
          fitMode: 'contain',
          externalMedia: 'block',
          pdfjs: false,
          scrollContainer: element,
          zipLimits: library.RECOMMENDED_ZIP_LIMITS
        })
        await viewer.open(data, {
          renderMode: 'list',
          listOptions: { windowed: true },
          signal: controller.signal
        })
        if (!viewer.slideCount) throw new Error()
      } catch {
        if (!controller.signal.aborted) error.value = uiText('无法预览此演示文稿，可下载原件查看。')
      } finally {
        if (!controller.signal.aborted) loading.value = false
      }
    },
    { immediate: true }
  )
</script>

<style scoped>
  .slides-preview,
  .slides-preview__pages {
    height: 100%;
    min-height: 240px;
  }

  .slides-preview__pages {
    overflow: auto;
  }
</style>
