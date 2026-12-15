<template>
  <div v-loading="loading" class="document-view">
    <details v-if="segment && citationState" open class="citation-location">
      <summary>{{ uiText('原文定位 · 第 {0} 段', segment) }}</summary>
      <blockquote v-if="citationState.text">{{ citationState.text }}</blockquote>
      <p v-else>{{ citationState.message }}</p>
    </details>
    <ElAlert v-if="error" :title="error" type="warning" :closable="false" />
    <template v-else-if="!loading">
      <ElImage
        v-if="resource.type === 'image' && src"
        :src="src"
        :preview-src-list="[src]"
        fit="contain"
      />
      <video v-else-if="resource.type === 'video' && src" :src="src" controls preload="metadata" />
      <audio v-else-if="resource.type === 'audio' && src" :src="src" controls preload="metadata" />
      <PdfPreview v-else-if="resource.type === 'pdf' && src" :src="src" />
      <DocxPreview
        v-else-if="resource.type === 'document' && extension === 'docx' && src"
        :src="src"
      />
      <SlidesPreview
        v-else-if="resource.type === 'presentation' && extension === 'pptx' && src"
        :src="src"
      />
      <SpreadsheetPreview
        v-else-if="resource.type === 'spreadsheet' && src"
        :src="src"
        :name="sourceName"
      />
      <MarkdownEditor
        v-else-if="resource.type === 'markdown' && hasText"
        :key="resource.assetKey || resource.id"
        :model-value="text"
        readonly
      />
      <pre v-else-if="resource.type === 'text' && hasText">{{ text }}</pre>
      <ElEmpty
        v-else
        :description="
          src ? uiText('此格式可下载原件查看') : uiText('暂无原文件，可通过替换文件补充')
        "
        :image-size="64"
      />
    </template>
  </div>
</template>
<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { computed, defineAsyncComponent, ref, watch } from 'vue'
  import type { KnowledgeResource } from '../../shared/ai-store'
  import {
    decodeKnowledgeText,
    readResourceBlob,
    readResourceDocument
  } from '../knowledge-documents'
  import { excerptSignature } from '../knowledge-location'
  import DocxPreview from './DocxPreview.vue'
  import SlidesPreview from './SlidesPreview.vue'
  import SpreadsheetPreview from './SpreadsheetPreview.vue'
  import MarkdownEditor from './MarkdownEditor.vue'

  const PdfPreview = defineAsyncComponent(() => import('./PdfPreview.vue'))
  const props = defineProps<{
    resource: KnowledgeResource
    segment?: number
    excerptKey?: string
  }>()
  const citationState = ref<{ text?: string; message?: string }>()
  watch(
    () => [props.resource, props.resource.updatedAt, props.segment, props.excerptKey],
    async (_, __, onCleanup) => {
      let active = true
      onCleanup(() => {
        active = false
      })
      citationState.value = undefined
      const { resource, segment, excerptKey } = props
      if (!segment || !Number.isSafeInteger(segment) || segment < 1) return
      try {
        let parts = resource.segments
        if (resource.assetKey || !parts?.length) {
          const doc = await readResourceDocument(resource)
          parts = doc.segments.length
            ? doc.segments
            : doc.faqEntries.map((f) => `${f.question}\n${f.answer}`)
        }
        if (!active) return
        const text = parts[segment - 1]
        const length = Number(excerptKey?.split('-')[0])
        const matches =
          !excerptKey ||
          (length > 0 && length <= 1600 && text && excerptSignature(text, length) === excerptKey)
        citationState.value =
          text && matches
            ? { text }
            : { message: uiText('当前文档的分段与归档引用不一致，可返回问答记录核对当时的原文。') }
      } catch {
        if (active)
          citationState.value = {
            message: uiText('暂时无法读取该分段，可在问答记录中查看归档原文。')
          }
      }
    },
    { immediate: true }
  )
  const sourceName = computed(() => {
    const path = props.resource.preview?.split(/[?#]/)[0].split('/').pop()
    return props.resource.originalName || (path?.includes('.') ? path : props.resource.name)
  })
  const extension = computed(() => sourceName.value.split('.').pop()?.toLowerCase())
  const src = ref(''),
    text = ref(''),
    hasText = ref(false),
    loading = ref(false),
    error = ref('')
  watch(
    () => [props.resource, props.resource.assetKey, props.resource.updatedAt],
    async (_, __, onCleanup) => {
      let active = true,
        localUrl = ''
      onCleanup(() => {
        active = false
        if (localUrl) URL.revokeObjectURL(localUrl)
      })
      src.value = text.value = error.value = ''
      hasText.value = false
      loading.value = true
      const resource = props.resource
      try {
        if (resource.type === 'text' || resource.type === 'markdown') {
          const blob = await readResourceBlob(resource)
          const content = decodeKnowledgeText(await blob.arrayBuffer())
          if (active) {
            text.value = content
            hasText.value = true
          }
        } else if (resource.assetKey) {
          const blob = await readResourceBlob(resource)
          if (active) {
            localUrl = URL.createObjectURL(blob)
            src.value = localUrl
          }
        } else {
          src.value = resource.preview || ''
        }
      } catch (cause) {
        if (active)
          error.value = cause instanceof Error ? cause.message : uiText('原文件读取失败。')
      } finally {
        if (active) loading.value = false
      }
    },
    { immediate: true }
  )
</script>
<style scoped>
  .citation-location {
    padding: 12px 16px;
    margin-bottom: 12px;
    background: var(--el-color-primary-light-9);
    border-radius: 8px;
  }

  .citation-location summary {
    font-weight: 600;
    cursor: pointer;
  }

  .citation-location blockquote,
  .citation-location p {
    margin: 8px 0 0;
    line-height: 1.7;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }

  .document-view {
    flex: 1;
    min-width: 0;
    min-height: 0;
    padding: 12px;
    overflow: auto;
    background: var(--el-fill-color-lighter);
    border-radius: 8px;
  }

  .document-view > .el-image,
  .document-view > video {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .document-view > audio {
    display: block;
    width: min(640px, 100%);
    margin: 32px auto;
  }

  .document-view > pre {
    margin: 0;
    font: inherit;
    line-height: 1.8;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
</style>
