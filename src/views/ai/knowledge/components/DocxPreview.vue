<template>
  <div v-loading="loading" class="docx-preview">
    <ElAlert v-if="error" :title="error" type="warning" :closable="false" />
    <iframe
      ref="frame"
      v-show="!error"
      :title="uiText('Word 文档预览')"
      sandbox="allow-same-origin"
      :srcdoc="shell"
      @load="frameReady = true"
    />
  </div>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { ref, watch } from 'vue'

  const props = defineProps<{ src: string }>()
  const frame = ref<HTMLIFrameElement>()
  const frameReady = ref(false)
  const error = ref('')
  const loading = ref(true)
  const shell = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; font-src data: blob:; base-uri 'none'; form-action 'none'">
    <style>
      html { scrollbar-gutter: stable both-edges }
      body { margin: 0; background: #f5f6f8; }
      main .docx-wrapper { padding: 12px 0; background: transparent; }
      main .docx-wrapper > section.docx { margin: 0 auto 12px; box-shadow: 0 1px 5px #17233924; }
    </style></head><body></body></html>`

  watch(
    [() => props.src, frameReady],
    async ([source, ready], _, onCleanup) => {
      const doc = frame.value?.contentDocument
      if (!ready || !doc) return
      const controller = new AbortController()
      const content = doc.createElement('main')
      doc.body.replaceChildren(content)
      function fitPages() {
        const pages = Array.from(content.querySelectorAll<HTMLElement>('section.docx'))
        const width = Math.max(1, ...pages.map((page) => page.offsetWidth))
        content.style.zoom = String(Math.min(1, Math.max(1, doc!.body.clientWidth - 16) / width))
      }
      const observer = new ResizeObserver(fitPages)
      observer.observe(doc.body, { box: 'border-box' })
      content.addEventListener('click', (event) => {
        if ((event.target as Element | null)?.closest('a')) event.preventDefault()
      })
      onCleanup(() => {
        controller.abort()
        observer.disconnect()
      })
      loading.value = true
      error.value = ''
      try {
        const [{ renderAsync }, response] = await Promise.all([
          import('docx-preview'),
          fetch(source, { signal: controller.signal })
        ])
        if (!response.ok) throw new Error()
        const data = await response.arrayBuffer()
        if (controller.signal.aborted) return
        await renderAsync(data, content, content, { renderAltChunks: false, useBase64URL: true })
        if (!controller.signal.aborted) fitPages()
      } catch {
        if (!controller.signal.aborted)
          error.value = uiText('无法预览此 Word 文档，可下载原件查看。')
      } finally {
        if (!controller.signal.aborted) loading.value = false
      }
    },
    { immediate: true }
  )
</script>

<style scoped>
  .docx-preview {
    height: 100%;
    min-height: 240px;
  }

  .docx-preview iframe {
    display: block;
    width: 100%;
    height: 100%;
    border: 0;
  }
</style>
