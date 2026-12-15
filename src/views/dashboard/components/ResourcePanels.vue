<template>
  <div class="board-row">
    <DashboardPanel v-if="collection" title="馆藏资源" note="全部藏品分类与资源配备" to="Collect">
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
      note="资源配置和检索索引"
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
      v-if="data.schools || data.admins"
      title="学校接入"
      :note="distribution ? '按关联设备数排序，最多展示五所' : '学校与管理员账号'"
      :to="['SchoolList', 'SchoolAdmin']"
    >
      <div v-if="distribution?.length" class="detail-list flex-fill">
        <div v-for="(item, i) in distribution" :key="i" class="detail-row">
          <span class="soft-icon"><ArtSvgIcon icon="ri:school-line" /></span>
          <div class="detail-copy">
            <strong class="clip" :title="item.name">{{ item.name }}</strong>
            <small>接入 {{ item.total }} 台</small>
          </div>
          <ElTag size="small" :type="item.online ? 'success' : 'info'"
            >{{ item.online }} 台在线</ElTag
          >
        </div>
      </div>
      <ElEmpty v-else-if="distribution" description="暂无学校关联设备" :image-size="60" />
      <div class="metrics" :class="{ 'footer-metrics': distribution }">
        <DashboardLink v-if="data.schools" to="SchoolList"
          ><small>学校</small><strong>{{ format(data.schools.total) }}</strong></DashboardLink
        >
        <DashboardLink v-if="data.schools" to="SchoolList"
          ><small>已启用</small><strong>{{ format(data.schools.enabled) }}</strong></DashboardLink
        >
        <DashboardLink v-if="data.admins" to="SchoolAdmin"
          ><small>学校管理员</small><strong>{{ format(data.admins.total) }}</strong></DashboardLink
        >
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
  const distribution = computed(() => props.data.devices?.distribution)
  const collection = computed(() => props.data.collections)
</script>
