<template>
  <section class="evidence" aria-label="知识库与文献">
    <h3>知识库与文献</h3>
    <div class="libraries">
      <span>启用知识库</span>
      <template v-if="libraries.length">
        <template
          v-for="library in libraries"
          :key="library.knowledgeBaseId ?? library.knowledgeBase"
        >
          <button
            v-if="canOpenKnowledge"
            type="button"
            class="library-name source-link"
            @click="openKnowledge(library, false)"
            >{{ library.knowledgeBase }}</button
          >
          <span v-else class="library-name">{{ library.knowledgeBase }}</span>
        </template>
      </template>
      <span v-else>{{
        trace?.knowledgeBases || trace?.knowledgeBaseRefs ? '本轮未启用知识库' : '未记录'
      }}</span>
    </div>

    <p v-if="!trace?.evidence?.length" class="empty">
      {{ trace?.evidence ? '本轮未归档文献片段。' : '这条记录没有保存引用和检索片段。' }}
    </p>
    <component
      :is="group.cited ? 'section' : 'details'"
      v-for="group in groups"
      :key="group.label"
      :class="group.cited ? 'citations' : 'disclosure'"
    >
      <component :is="group.cited ? 'h4' : 'summary'" class="group-title">
        {{ group.label }}<span class="count">{{ group.items.length }} 条</span>
        <ElIcon v-if="!group.cited" class="chevron" aria-hidden="true"><ArrowRight /></ElIcon>
      </component>

      <details
        v-for="(item, index) in group.items"
        :key="index"
        class="document"
        :open="index === 0"
      >
        <summary class="document-heading">
          <ElIcon class="document-icon" aria-hidden="true"><Document /></ElIcon>
          <span class="document-info">
            <strong>{{ item.document || '文献名称未记录' }}</strong>
            <span
              >{{ item.knowledgeBase || '所属知识库未记录' }} ·
              {{ item.locator || '文献位置未记录' }}</span
            >
          </span>
          <ElIcon class="chevron" aria-hidden="true"><ArrowRight /></ElIcon>
        </summary>
        <div class="document-body">
          <dl class="quotes">
            <div v-if="item.cited === true || item.answerQuote">
              <dt>回答原句</dt><dd>{{ item.answerQuote || '未记录' }}</dd>
            </div>
            <div>
              <dt>文献原文</dt><dd>{{ item.excerpt || '未记录' }}</dd>
            </div>
          </dl>
          <div
            v-if="item.metadata.length || item.sourceUrl || canOpenKnowledge"
            class="document-footer"
          >
            <button
              v-if="
                canOpenKnowledge && (item.knowledgeBase || item.knowledgeBaseId || item.libraryId)
              "
              type="button"
              class="source-link"
              @click="openKnowledge(item, true)"
              >查看知识库文档</button
            >
            <a
              v-if="item.sourceUrl"
              :href="item.sourceUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              查看来源<ElIcon aria-hidden="true"><TopRight /></ElIcon>
            </a>
            <details v-if="item.metadata.length" class="identifiers">
              <summary
                >片段详情<ElIcon class="chevron" aria-hidden="true"><ArrowRight /></ElIcon
              ></summary>
              <dl class="fields">
                <div v-for="field in item.metadata" :key="field.label">
                  <dt>{{ field.label }}</dt
                  ><dd>{{ field.value }}</dd>
                </div>
              </dl>
            </details>
          </div>
        </div>
      </details>
    </component>

    <details v-if="retrieval.length" class="disclosure">
      <summary class="group-title"
        >检索参数<ElIcon class="chevron" aria-hidden="true"><ArrowRight /></ElIcon
      ></summary>
      <dl class="fields">
        <div v-for="field in retrieval" :key="field.label">
          <dt>{{ field.label }}</dt
          ><dd>{{ field.value }}</dd>
        </div>
      </dl>
    </details>
  </section>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import { useRouter } from 'vue-router'
  import { ElMessage } from 'element-plus'
  import { ArrowRight, Document, TopRight } from '@element-plus/icons-vue'
  import type { TurnEvidence, TurnTrace } from '@/api/conversation-records'
  import { locateKnowledge } from '../../knowledge/knowledge-location'

  const props = defineProps<{ trace: TurnTrace | null }>()
  const libraries = computed<TurnEvidence[]>(
    () =>
      props.trace?.knowledgeBaseRefs?.map((ref) => ({
        knowledgeBaseId: ref.id,
        knowledgeBase: ref.name
      })) ??
      (props.trace?.knowledgeBases || []).map(
        (name) =>
          props.trace?.evidence?.find((item) => item.knowledgeBase === name) || {
            knowledgeBase: name
          }
      )
  )
  const router = useRouter()
  const canOpenKnowledge = computed(() => router.hasRoute('AiKnowledgeBase'))
  async function openKnowledge(item: TurnEvidence, file: boolean) {
    if (!canOpenKnowledge.value) return
    try {
      const { aiState } = await import('../../shared/ai-store')
      const location = locateKnowledge(item, aiState.knowledge, aiState.resourcesByBase, file)
      if (!location) {
        ElMessage.warning(
          file
            ? '当前知识库中找不到这份文档，可查看本轮归档的引用原文。'
            : '当前目录中找不到该知识库。'
        )
        return
      }
      await router.push(location)
    } catch {
      ElMessage.error('知识库暂时无法打开')
    }
  }
  const retrieval = computed(() =>
    [
      { label: '实际检索文本', value: props.trace?.retrievalQuery },
      { label: '检索方式', value: props.trace?.retrievalMethod },
      { label: '召回条数上限（Top K）', value: props.trace?.topK }
    ].filter(({ value }) => value != null && value !== '')
  )
  function sourceUrl(raw?: string) {
    if (!raw?.trim()) return undefined
    try {
      const url = raw.startsWith('/') ? new URL(raw, window.location.origin) : new URL(raw)
      if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) {
        return url.href
      }
    } catch {
      return undefined
    }
  }
  const groups = computed(() => {
    const items = (props.trace?.evidence || []).map((item) => ({
      ...item,
      sourceUrl: sourceUrl(item.url),
      metadata: [
        { label: '文献版本', value: item.version },
        { label: '检索得分', value: item.score },
        { label: '文档 ID', value: item.documentId },
        { label: '片段 ID', value: item.chunkId }
      ].filter(({ value }) => value != null && value !== '')
    }))
    return [
      { label: '回答已引用', cited: true, items: items.filter((item) => item.cited === true) },
      { label: '仅检索到', cited: false, items: items.filter((item) => item.cited === false) },
      { label: '引用关系未记录', cited: false, items: items.filter((item) => item.cited == null) }
    ].filter((group) => group.items.length)
  })
</script>

<style scoped>
  .evidence {
    min-width: 0;
    color: var(--el-text-color-primary);
    overflow-wrap: anywhere;
  }

  h3,
  h4,
  p,
  dl,
  dd {
    margin: 0;
  }

  h3 {
    font-size: 16px;
  }

  .libraries {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 8px;
    align-items: baseline;
    margin: 8px 0 16px;
    font-size: 12px;
    color: var(--el-text-color-regular);
  }

  .library-name {
    max-width: 100%;
    padding: 2px 8px;
    color: var(--el-text-color-primary);
    background: var(--el-fill-color-light);
    border-radius: 4px;
  }

  .source-link {
    font: inherit;
    color: var(--el-color-primary);
    cursor: pointer;
    border: 0;
  }

  .document-footer button {
    padding: 0;
    background: transparent;
  }

  .source-link:hover {
    text-decoration: underline;
  }

  .group-title,
  .document-heading,
  .identifiers summary,
  .document-footer a {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .group-title {
    font-size: 14px;
    font-weight: 600;
  }

  .count,
  .empty,
  dt,
  .document-info > span {
    font-size: 12px;
    font-weight: 400;
    color: var(--el-text-color-regular);
  }

  .citations,
  .empty {
    margin-bottom: 14px;
  }

  summary {
    list-style: none;
    cursor: pointer;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  summary:focus-visible,
  a:focus-visible {
    border-radius: 4px;
    outline: 2px solid var(--el-color-primary);
    outline-offset: -2px;
  }

  .document {
    margin-top: 8px;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-light);
    border-radius: 9px;
  }

  .document-heading {
    gap: 10px;
    padding: 12px 14px;
    border-radius: inherit;
  }

  .document-heading:hover,
  .disclosure > summary:hover {
    background: var(--el-fill-color-lighter);
  }

  .document-icon {
    flex: none;
    width: 30px;
    height: 34px;
    font-size: 17px;
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border-radius: 6px;
  }

  .document-info {
    display: grid;
    gap: 2px;
    min-width: 0;
    font-size: 14px;
    line-height: 1.5;
  }

  .chevron {
    flex: none;
    margin-left: auto;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  details[open] > summary > .chevron {
    transform: rotate(90deg);
  }

  .document-body {
    padding: 0 14px 12px;
  }

  .quotes {
    display: grid;
    gap: 8px;
    padding: 12px;
    background: var(--el-fill-color-lighter);
    border-radius: 6px;
  }

  .quotes > div,
  .fields > div {
    display: grid;
    grid-template-columns: 4.5em minmax(0, 1fr);
    gap: 10px;
    align-items: baseline;
  }

  dd {
    font-size: 14px;
    line-height: 1.65;
    white-space: pre-wrap;
  }

  .document-footer {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0 8px;
    align-items: baseline;
    margin-top: 8px;
    font-size: 12px;
  }

  .document-footer a {
    grid-area: 1 / 2;
    gap: 4px;
    color: var(--el-color-primary);
  }

  .identifiers {
    grid-area: 1 / 1;
    min-width: 0;
    color: var(--el-text-color-regular);
  }

  .identifiers summary {
    width: fit-content;
    min-height: 24px;
  }

  .fields {
    display: grid;
    gap: 6px;
    padding: 8px 0;
  }

  .fields > div {
    grid-template-columns: minmax(5em, max-content) minmax(0, 1fr);
  }

  .fields dd {
    font-size: 13px;
    color: var(--el-text-color-primary);
  }

  .disclosure {
    border-top: 1px solid var(--el-border-color-lighter);
  }

  .disclosure > summary {
    padding: 10px 2px;
    font-size: 13px;
    font-weight: 500;
    color: var(--el-text-color-regular);
  }

  .disclosure[open] {
    padding-bottom: 8px;
  }

  .disclosure .document:first-of-type {
    margin-top: 0;
  }

  @media (width <= 600px) {
    .quotes > div,
    .fields > div {
      grid-template-columns: minmax(0, 1fr);
      gap: 2px;
    }

    .document-heading {
      padding: 10px;
    }

    .document-body {
      padding: 0 10px 10px;
    }
  }
</style>
