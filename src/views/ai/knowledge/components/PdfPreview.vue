<template>
  <div v-loading="loading" class="pdf-preview">
    <ElAlert v-if="error" :title="error" type="warning" :closable="false" />
    <ElPagination
      v-if="total > 1"
      v-model:current-page="current"
      layout="prev, pager, next"
      :page-size="1"
      :total="total"
      :pager-count="5"
    />
    <div ref="pageContainer" :aria-label="uiText('PDF 页面')" />
  </div>
</template>
<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { ref, shallowRef, watch } from 'vue'
  import * as pdfjs from 'pdfjs-dist'
  import workerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url'
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const props = defineProps<{ src: string }>()
  const pageContainer = ref<HTMLElement>()
  const documentRef = shallowRef<pdfjs.PDFDocumentProxy>()
  const current = ref(1),
    total = ref(0),
    loading = ref(false),
    error = ref('')
  watch(
    () => props.src,
    async (src, _, onCleanup) => {
      let active = true
      const task = pdfjs.getDocument({ url: src })
      onCleanup(() => {
        active = false
        void task.destroy()
      })
      loading.value = true
      error.value = ''
      current.value = 1
      total.value = 0
      documentRef.value = undefined
      try {
        const pdf = await task.promise
        if (!active) return
        total.value = pdf.numPages
        documentRef.value = pdf
      } catch {
        if (active) {
          error.value = uiText('PDF 文件无法打开，可下载原件查看。')
          loading.value = false
        }
      }
    },
    { immediate: true }
  )
  watch(
    [documentRef, current, pageContainer],
    async ([pdf, number, container], _, onCleanup) => {
      if (!pdf || !container) return
      let active = true,
        renderTask: pdfjs.RenderTask | undefined
      onCleanup(() => {
        active = false
        renderTask?.cancel()
      })
      loading.value = true
      error.value = ''
      try {
        const page = await pdf.getPage(number)
        if (!active) return
        const viewport = page.getViewport({ scale: 1.25 })
        const canvas = document.createElement('canvas')
        canvas.width = viewport.width
        canvas.height = viewport.height
        renderTask = page.render({ canvas, viewport })
        await renderTask.promise
        if (active) container.replaceChildren(canvas)
        page.cleanup()
      } catch {
        if (active) error.value = uiText('本页渲染失败，可切换页码或下载原件。')
      } finally {
        if (active) loading.value = false
      }
    },
    { flush: 'post' }
  )
</script>
<style scoped>
  .pdf-preview {
    min-height: 280px;
  }

  .pdf-preview .el-pagination {
    justify-content: center;
    margin-bottom: 12px;
  }

  .pdf-preview :deep(canvas) {
    display: block;
    max-width: 100%;
    height: auto;
    margin: 0 auto;
    box-shadow: 0 2px 12px rgb(0 0 0 / 10%);
  }
</style>
