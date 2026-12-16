<template>
  <section
    class="faq-view"
    :aria-label="mode === 'faq' ? uiText('库内问答') : uiText('待核对问答')"
  >
    <div class="faq-toolbar">
      <p aria-live="polite">{{ summary }}</p>
      <div class="faq-tools">
        <ElInput
          v-model="query"
          clearable
          :prefix-icon="Search"
          :aria-label="uiText('搜索问答')"
          :placeholder="uiText('搜索问题、相似问或答案')"
        />
        <ElButton v-if="mode === 'faq'" :icon="Upload" @click="emit('import')">{{
          uiText('导入问答表')
        }}</ElButton>
      </div>
    </div>
    <ElAlert
      v-if="failed.length"
      :title="uiText('未能读取问答的文件：') + failed.join('、')"
      type="warning"
      :closable="false"
    />
    <ElSkeleton v-if="loading" :rows="3" animated />
    <ElEmpty v-else-if="!filtered.length" :image-size="72" :description="emptyText" />
    <template v-else>
      <details
        v-for="(group, index) in pageGroups"
        :key="mode + group.key"
        :open="index === 0"
        class="faq-group"
      >
        <summary>
          <ElIcon class="faq-chevron"><ArrowRight /></ElIcon>
          <strong>{{ group.question }}</strong>
          <ElTag
            v-if="group.answers.length > 1"
            size="small"
            :type="group.preferred ? 'success' : 'warning'"
            >{{ group.preferred ? uiText('已采纳') : uiText('答案待核对') }}</ElTag
          >
        </summary>
        <div v-for="item in group.answers" :key="item.text" class="faq-answer">
          <p>{{ item.text }}</p>
          <div class="faq-sources">
            <button
              v-for="source in item.sources"
              :key="source.id"
              type="button"
              :aria-label="uiText('查看来源文件 ') + source.file.name"
              @click="emit('preview', source.file)"
              ><ElIcon><Document /></ElIcon>{{ source.file.name
              }}<span v-if="source.sheet"> · {{ source.sheet }}</span
              ><span v-if="source.row"> {{ uiText('· 第 {0} 行', source.row) }}</span>
            </button>
          </div>
          <div
            v-if="
              group.answers.length > 1 && (mode === 'conflicts' || group.preferred === item.text)
            "
            class="faq-choice"
          >
            <span v-if="group.preferred === item.text">{{ uiText('已采纳此答案') }}</span>
            <ElButton
              v-if="mode === 'conflicts'"
              link
              type="primary"
              @click="choose(group, group.preferred === item.text ? '' : item.text)"
              >{{
                group.preferred === item.text ? uiText('撤销采纳') : uiText('采纳此答案')
              }}</ElButton
            >
          </div>
        </div>
        <details v-if="group.similar.length" class="faq-similar">
          <summary>{{ uiText('相似问（{0}）', group.similar.length) }}</summary>
          <ul
            ><li v-for="question in group.similar" :key="question">{{ question }}</li></ul
          >
        </details>
      </details>
      <ArtPagination
        v-if="filtered.length"
        v-model:current="page"
        v-model:size="pageSize"
        :total="filtered.length"
      />
    </template>
  </section>
</template>

<script setup lang="ts">
  import ArtPagination from '@/components/core/tables/art-pagination/index.vue'
  import { useListPagination } from '@/hooks/core/useListPagination'
  import { uiText } from '@/locales/labels'
  import { computed, ref, shallowRef, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { ArrowRight, Document, Search, Upload } from '@element-plus/icons-vue'
  import { aiState, type ConfigRow, type KnowledgeResource } from '../../shared/ai-store'
  import { readResourceFaq, type KnowledgeFaqEntry } from '../knowledge-documents'

  const props = defineProps<{ base: ConfigRow; mode: 'faq' | 'conflicts' }>()
  const emit = defineEmits<{ preview: [file: KnowledgeResource]; import: [] }>()
  type Entry = KnowledgeFaqEntry & { file: KnowledgeResource; id: string }
  type Answer = { text: string; sources: Entry[] }
  type Group = {
    key: string
    question: string
    answers: Answer[]
    similar: string[]
    signature: string
    preferred: string
  }
  type Choice = { key: string; signature: string; answer: string }
  const entries = shallowRef<Entry[]>([])
  const loading = ref(false)
  const failed = ref<string[]>([])
  const query = ref('')
  const files = computed(() =>
    (aiState.resourcesByBase[props.base.id] || []).filter(
      (f) => f.type === 'spreadsheet' || f.faqEntries?.length
    )
  )
  watch(
    () =>
      files.value.map((f) => [
        f.id,
        f.assetKey,
        f.updatedAt,
        f.parseStatus,
        f.spreadsheetData,
        f.faqEntries
      ]),
    async (_, __, onCleanup) => {
      let active = true
      onCleanup(() => {
        active = false
      })
      loading.value = true
      failed.value = []
      const sources = files.value.slice()
      const results = await Promise.allSettled(
        sources.map(async (file) =>
          (await readResourceFaq(file)).map((entry, index) => ({
            ...entry,
            file,
            id: `${file.id}/${index}`
          }))
        )
      )
      if (!active) return
      entries.value = results.flatMap((result) =>
        result.status === 'fulfilled' ? result.value : []
      )
      failed.value = sources
        .filter((_, index) => results[index].status === 'rejected')
        .map((file) => file.name)
      loading.value = false
    },
    { immediate: true }
  )
  function normalize(text: string) {
    return text.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
  }
  const choices = computed<Choice[]>(() =>
    Array.isArray(props.base.faqResolutions) ? props.base.faqResolutions : []
  )
  const groups = computed(() => {
    const byQuestion = new Map<string, Group>()
    for (const entry of entries.value) {
      const key = normalize(entry.question)
        .replace(/[?？]$/, '')
        .trim()
      if (!key) continue
      let group = byQuestion.get(key)
      if (!group) {
        group = {
          key,
          question: entry.question,
          answers: [],
          similar: [],
          signature: '',
          preferred: ''
        }
        byQuestion.set(key, group)
      }
      const answer = group.answers.find((item) => item.text === entry.answer)
      if (answer) answer.sources.push(entry)
      else group.answers.push({ text: entry.answer, sources: [entry] })
      for (const alias of entry.similarQuestions || [])
        if (!group.similar.includes(alias)) group.similar.push(alias)
    }
    for (const group of byQuestion.values()) {
      if (group.answers.length < 2) continue
      group.signature = JSON.stringify(group.answers.map((x) => x.text).sort())
      group.preferred =
        choices.value.find((x) => x.key === group.key && x.signature === group.signature)?.answer ||
        ''
      if (group.preferred)
        group.answers.sort(
          (a, b) => Number(b.text === group.preferred) - Number(a.text === group.preferred)
        )
    }
    return Array.from(byQuestion.values())
  })
  const conflicts = computed(() => groups.value.filter((group) => group.answers.length > 1))
  const filtered = computed(() => {
    const term = normalize(query.value)
    const source = props.mode === 'faq' ? groups.value : conflicts.value
    return term
      ? source.filter((group) =>
          [group.question, ...group.similar, ...group.answers.map((a) => a.text)].some((text) =>
            normalize(text).includes(term)
          )
        )
      : source
  })
  const summary = computed(() =>
    props.mode === 'faq'
      ? uiText(
          '{0} 条问答 · {1} 条相似问',
          groups.value.length,
          groups.value.reduce((n, g) => n + g.similar.length, 0)
        )
      : uiText(
          '{0} 个待核对 · {1} 个已采纳',
          conflicts.value.filter((g) => !g.preferred).length,
          conflicts.value.filter((g) => g.preferred).length
        )
  )
  const emptyText = computed(() =>
    query.value
      ? uiText('没有匹配的问答')
      : props.mode === 'faq'
        ? uiText('导入含「问题」「答案」两列的表格即可建立问答库，可另加「相似问」列。')
        : uiText('当前知识库没有同题不同答案的记录')
  )
  const { page, pageSize, pagedRows: pageGroups } = useListPagination(filtered)
  watch(
    () => props.mode,
    () => {
      query.value = ''
      page.value = 1
    }
  )
  watch([query, filtered], () => {
    page.value = 1
  })
  function choose(group: Group, answer: string) {
    const base = aiState.knowledge.find((item) => item.id === props.base.id)
    if (!base) return
    const next = choices.value.filter((x) => x.key !== group.key)
    if (answer) next.push({ key: group.key, signature: group.signature, answer })
    base.faqResolutions = next
    ElMessage.success(answer ? uiText('已采纳此答案') : uiText('已撤销采纳'))
  }
</script>

<style scoped lang="scss">
  .faq-view {
    min-width: 0;
    padding: 18px clamp(12px, 1.5vw, 26px);
    overflow: auto;
    color: var(--el-text-color-regular);
  }

  .faq-toolbar,
  .faq-tools,
  .faq-group > summary,
  .faq-sources,
  .faq-sources button,
  .faq-choice {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .faq-toolbar {
    flex-wrap: wrap;
    justify-content: space-between;
    margin-bottom: 16px;
  }

  .faq-toolbar p {
    margin: 0;
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  .faq-tools {
    flex-wrap: wrap;
  }

  .faq-tools .el-input {
    width: min(240px, 100%);
  }

  .faq-group {
    margin-bottom: 10px;
    overflow-wrap: anywhere;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 8px;
  }

  .faq-group > summary {
    padding: 14px 16px;
    color: var(--el-text-color-primary);
    list-style: none;
    cursor: pointer;
  }

  .faq-group > summary::-webkit-details-marker {
    display: none;
  }

  .faq-group > summary strong {
    flex: 1;
    font-size: 14px;
    font-weight: 600;
  }

  .faq-chevron {
    flex: none;
    transition: transform 0.15s ease;
  }

  .faq-group[open] > summary .faq-chevron {
    transform: rotate(90deg);
  }

  .faq-answer {
    padding: 12px 16px 14px 38px;
    border-top: 1px solid var(--el-border-color-extra-light);
  }

  .faq-answer p {
    margin: 0 0 10px;
    line-height: 1.7;
    white-space: pre-wrap;
  }

  .faq-sources {
    flex-wrap: wrap;
  }

  .faq-sources button {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 3px;
    padding: 0;
    font: inherit;
    font-size: 12px;
    color: var(--el-color-primary);
    cursor: pointer;
    background: none;
    border: 0;
  }

  .faq-choice {
    margin-top: 8px;
    font-size: 12px;
    color: var(--el-color-success);
  }

  .faq-similar {
    padding: 0 16px 12px 38px;
    font-size: 13px;
  }

  .faq-similar summary {
    width: fit-content;
    color: var(--el-text-color-secondary);
    cursor: pointer;
  }

  .faq-similar ul {
    padding-left: 18px;
    line-height: 1.8;
    list-style: disc;
  }
</style>
