<template>
  <div class="board-row">
    <DashboardPanel v-if="collection" title="馆藏资源" to="Collect">
      <BreakdownRing
        :items="categories(collection.categories, collection.total)"
        :center="format(collection.total)"
        label="藏品总数"
      />
      <div class="metrics footer-metrics">
        <div
          ><small>已发布</small><strong>{{ format(collection.published) }}</strong></div
        >
        <div
          ><small>珍品</small><strong>{{ format(collection.treasured) }}</strong></div
        >
        <div
          ><small>3D 模型</small><strong>{{ format(collection.models) }}</strong></div
        >
        <div
          ><small>打印文件</small><strong>{{ format(collection.printable) }}</strong></div
        >
      </div>
    </DashboardPanel>
    <DashboardPanel
      v-if="data.knowledge || data.rules || data.scripts || data.index"
      title="知识与对话"
      :to="['AiKnowledgeBase', 'AiDialogueConfig', 'Collect']"
    >
      <div class="number-grid flex-fill">
        <DashboardLink v-if="data.knowledge" to="AiKnowledgeBase">
          <small><ArtSvgIcon icon="ri:book-open-line" />知识库</small
          ><strong>{{ format(data.knowledge.total) }}</strong>
        </DashboardLink>
        <DashboardLink v-if="data.knowledge" to="AiKnowledgeBase">
          <small><ArtSvgIcon icon="ri:price-tag-3-line" />知识标签</small
          ><strong>{{ format(data.knowledge.tags) }}</strong>
        </DashboardLink>
        <DashboardLink v-if="data.rules" to="AiDialogueConfig">
          <small><ArtSvgIcon icon="ri:chat-settings-line" />回答规则</small
          ><strong>{{ format(data.rules.total) }}</strong>
        </DashboardLink>
        <DashboardLink v-if="data.scripts" to="AiDialogueConfig">
          <small><ArtSvgIcon icon="ri:chat-quote-line" />场景话术</small
          ><strong>{{ format(data.scripts.total) }}</strong>
        </DashboardLink>
      </div>
      <DashboardLink
        v-if="data.index"
        :to="['AiEmbeddingModel', 'AiKnowledgeBase', 'Collect']"
        class="index-status"
      >
        <span
          >片段向量化
          <strong>{{ format(data.index.ready) }} / {{ format(data.index.total) }}</strong></span
        >
        <ElProgress
          :percentage="percentage(data.index.ready, data.index.total)"
          :stroke-width="7"
          :show-text="false"
        />
      </DashboardLink>
    </DashboardPanel>

    <DashboardPanel
      v-if="data.models?.length"
      title="模型配置"
      hint="按已保存的配置统计，连接状态以模型测试结果为准。"
    >
      <div class="detail-list flex-fill">
        <DashboardLink
          v-for="model in data.models"
          :key="model.purpose"
          :to="modelInfo[model.purpose].route"
          class="detail-row"
        >
          <span class="soft-icon"><ArtSvgIcon :icon="modelInfo[model.purpose].icon" /></span>
          <div class="detail-copy">
            <strong>{{ modelInfo[model.purpose].title }}</strong>
            <small
              >{{ model.purpose === 'vector' ? '已生效' : '已启用' }} {{ model.enabled }} /
              {{ model.total }}</small
            >
          </div>
          <ElTag
            v-if="model.total"
            :type="model.configured === model.total ? 'success' : 'warning'"
            size="small"
          >
            凭据 {{ model.configured }} / {{ model.total }}
          </ElTag>
          <ElTag v-else type="info" size="small">未配置</ElTag>
        </DashboardLink>
      </div>
    </DashboardPanel>
  </div>
</template>

<script setup lang="ts">
  import type { DashboardData } from '@/api/dashboard'
  import { format, categories, percentage } from '../metrics'
  import DashboardPanel from './DashboardPanel.vue'
  import DashboardLink from './DashboardLink.vue'
  import BreakdownRing from './BreakdownRing.vue'

  const props = defineProps<{ data: DashboardData }>()
  const collection = computed(() => props.data.collections)
  const modelInfo = {
    chat: { title: '多模态理解模型', icon: 'ri:openai-line', route: 'LLM' },
    tts: { title: '语音合成模型', icon: 'ri:voiceprint-line', route: 'AiModelTts' },
    vector: { title: '向量模型', icon: 'ri:share-line', route: 'AiEmbeddingModel' }
  }
</script>
