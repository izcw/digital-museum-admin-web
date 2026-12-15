<template>
  <section class="evidence" :aria-label="uiText('引用与检索片段')">
    <h3>{{ uiText('引用与检索片段') }}</h3>
    <dl v-if="facts.length" class="fields">
      <div v-for="field in facts" :key="field.label"
        ><dt>{{ field.label }}</dt
        ><dd>{{ field.value }}</dd></div
      >
    </dl>
    <p v-if="!trace?.evidence?.length && !facts.length" class="empty">
      {{
        trace?.evidence
          ? uiText('本轮没有可展示的来源片段。')
          : uiText('这条记录没有保存引用和检索片段。')
      }}
    </p>
    <component
      :is="group.cited ? 'section' : 'details'"
      v-for="group in groups"
      :key="group.label"
      :class="group.cited ? 'citations' : 'disclosure'"
    >
      <component :is="group.cited ? 'h4' : 'summary'" class="group-title">
        {{ group.label }}<span class="count">{{ uiText('{0} 条', group.items.length) }}</span>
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
            <strong>{{ item.document || uiText('文献名称未记录') }}</strong>
            <span
              >{{ citationLabel(item) || uiText('来源未记录') }} ·
              {{ item.locator || uiText('文献位置未记录') }}</span
            >
          </span>
          <ElIcon class="chevron" aria-hidden="true"><ArrowRight /></ElIcon>
        </summary>
        <div class="document-body">
          <dl class="quotes">
            <div
              v-if="
                (item.knowledgeBaseId === 'collections' && item.resourceId) ||
                (item.sourceType === 'knowledge' && item.sourceScope)
              "
            >
              <button type="button" class="source-link" @click="compareVersion(item)">{{
                uiText('核对当前来源版本')
              }}</button>
              <dd v-if="versions[String(item.resourceId) + ':' + item.version]">{{
                versions[String(item.resourceId) + ':' + item.version]
              }}</dd>
            </div>
            <div v-if="item.cited === true || item.answerQuote">
              <dt>{{ uiText('回答原句') }}</dt
              ><dd>{{ item.answerQuote || uiText('此条引用未定位到回答原句') }}</dd>
            </div>
            <div>
              <dt>{{ uiText('文献原文') }}</dt
              ><dd>{{ item.excerpt || uiText('未记录') }}</dd>
            </div>
          </dl>
          <div
            v-if="item.metadata.length || item.sourceUrl || canOpenKnowledge"
            class="document-footer"
          >
            <button
              v-if="
                canOpenKnowledge &&
                (!item.sourceType || item.sourceType === 'knowledge') &&
                item.knowledgeBaseId !== 'collections' &&
                (item.knowledgeBase || item.knowledgeBaseId || item.libraryId)
              "
              type="button"
              class="source-link"
              @click="openKnowledge(item, true)"
              >{{ uiText('查看知识库文档') }}</button
            >
            <a
              v-if="item.sourceUrl"
              :href="item.sourceUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ uiText('查看来源') }}<ElIcon aria-hidden="true"><TopRight /></ElIcon>
            </a>
            <details v-if="item.metadata.length" class="identifiers">
              <summary
                >{{ uiText('片段详情')
                }}<ElIcon class="chevron" aria-hidden="true"><ArrowRight /></ElIcon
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
        >{{ uiText('处理与检索信息')
        }}<ElIcon class="chevron" aria-hidden="true"><ArrowRight /></ElIcon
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
  import { uiText } from '@/locales/labels'
  import { computed, reactive } from 'vue'
  import { verifyAnswerSource } from '@/api/collections'
  import { apiServerRequest } from '@/api/auth'
  import { isAxiosError } from 'axios'
  import { useRouter } from 'vue-router'
  import { ElMessage } from 'element-plus'
  import { ArrowRight, Document, TopRight } from '@element-plus/icons-vue'
  import type { TurnEvidence, TurnTrace } from '@/api/conversation-records'
  import { citationLabel } from '@/guide-sdk/answer-citations'
  import { locateKnowledge } from '../../knowledge/knowledge-location'

  const props = defineProps<{ trace: TurnTrace | null }>()
  const router = useRouter()
  const versions = reactive<Record<string, string>>({})
  async function compareVersion(item: TurnEvidence) {
    const key = String(item.resourceId) + ':' + item.version
    try {
      if (item.sourceType === 'knowledge') {
        const { data } = await apiServerRequest.get(
          `/content-vectors/libraries/${item.knowledgeBaseId}/answer-source/${item.sourceScope}`
        )
        versions[key] = !data.revision
          ? uiText('此知识库当前没有可检索片段。')
          : data.revision === item.version
            ? uiText('当前版本与引用时一致。')
            : uiText('知识库已更新，下方为引用时的原文。')
        return
      }
      const data = await verifyAnswerSource(String(item.resourceId))
      versions[key] = !data.published
        ? uiText('此藏品已下架。')
        : !item.version
          ? uiText('当前已发布，旧记录未保存版本。')
          : item.version === data.revision
            ? uiText('当前版本与引用时一致。')
            : uiText('藏品已更新，下方为引用时的原文。')
    } catch (error) {
      versions[key] =
        isAxiosError(error) && error.response?.status === 404
          ? item.sourceType === 'knowledge'
            ? uiText('当前找不到此知识库来源。')
            : uiText('当前目录中已找不到此藏品。')
          : uiText('暂时无法核对，请重试。')
    }
  }
  const canOpenKnowledge = computed(() => router.hasRoute('AiKnowledgeBase'))
  async function openKnowledge(item: TurnEvidence, file: boolean) {
    if (!canOpenKnowledge.value) return
    try {
      const { aiState } = await import('../../shared/ai-store')
      const location = locateKnowledge(item, aiState.knowledge, aiState.resourcesByBase, file)
      if (!location) {
        ElMessage.warning(
          file
            ? uiText('当前知识库中找不到这份文档，可查看本轮归档的引用原文。')
            : uiText('当前目录中找不到该知识库。')
        )
        return
      }
      await router.push(location)
    } catch {
      ElMessage.error(uiText('知识库暂时无法打开'))
    }
  }
  const facts = computed(() => {
    const trace = props.trace
    if (!trace || trace.policy?.blocked) return []
    const stats = trace.collectionStatistics
    return [
      {
        label: uiText('统计时的已发布藏品'),
        value: stats && uiText('{0} 件 · {1}', stats.total, stats.scope || '已发布藏品')
      },
      { label: uiText('计算依据'), value: trace.calculations?.join('\n') },
      {
        label: uiText('本轮日期依据'),
        value: trace.retrievalMethod === '服务端日期' && trace.calendar
      }
    ].filter((field) => field.value)
  })
  const retrieval = computed(() =>
    [
      { label: uiText('历史问答查找方式'), value: props.trace?.historyMethod },
      { label: uiText('实际检索文本'), value: props.trace?.retrievalQuery },
      { label: uiText('回答处理方式'), value: props.trace?.retrievalMethod },
      { label: uiText('召回条数上限（Top K）'), value: props.trace?.topK }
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
        { label: uiText('文献版本'), value: item.version },
        { label: uiText('检索得分'), value: item.score },
        { label: uiText('文档 ID'), value: item.documentId },
        { label: uiText('片段 ID'), value: item.chunkId }
      ].filter(({ value }) => value != null && value !== '')
    }))
    return [
      {
        label: uiText('回答已引用'),
        cited: true,
        items: items.filter((item) => item.cited === true)
      },
      {
        label: uiText('仅检索到'),
        cited: false,
        items: items.filter((item) => item.cited === false)
      },
      {
        label: uiText('引用关系未记录'),
        cited: false,
        items: items.filter((item) => item.cited == null)
      }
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
