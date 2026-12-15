<template>
  <div class="museum-dashboard" :aria-busy="loading">
    <header class="board-toolbar">
      <div class="board-name">
        <h1>运营概览</h1>
        <span v-if="data">更新于 {{ timeInChina(data.asOf) }}</span>
      </div>
      <div class="board-actions">
        <ElRadioGroup v-model="days" aria-label="问答和访问统计周期" @change="load">
          <ElRadioButton v-for="n in periods" :key="n" :value="n">近 {{ n }} 天</ElRadioButton>
        </ElRadioGroup>
        <ElButton :loading="loading" @click="load">
          <ArtSvgIcon v-if="!loading" icon="ri:refresh-line" />
          刷新
        </ElButton>
      </div>
    </header>

    <ElAlert
      v-if="failed"
      type="error"
      show-icon
      :closable="false"
      :title="
        data ? '刷新失败，保留上次成功读取的数据。请稍后重试。' : '暂时无法读取仪表盘，请刷新重试。'
      "
    />
    <ElAlert
      v-else-if="data?.issues.length"
      type="warning"
      show-icon
      :closable="false"
      :title="issueText(data.issues) + '数据暂不可用，请稍后刷新。'"
    />

    <template v-if="data">
      <div v-if="cards.length" class="summary-grid" :style="{ '--count': cards.length }">
        <DashboardLink v-for="card in cards" :key="card.label" :to="targets(card.route)">
          <ArtStatsCard
            :title="card.value"
            :description="card.label"
            :icon="card.icon"
            :icon-style="card.color"
            :show-arrow="false"
          />
        </DashboardLink>
      </div>
      <OverviewPanels :data="data" />
      <AiPanels :data="data" />
      <ResourcePanels :data="data" />
      <DevicePanels :data="data" />
      <AdminPanels :data="data" />
      <ServicePanels :data="data" />
    </template>
    <div v-else-if="loading" class="art-card board-loading"><ElSkeleton :rows="9" animated /></div>
    <ElEmpty v-else description="未能加载运营概览"
      ><ElButton type="primary" @click="load">重新加载</ElButton></ElEmpty
    >
  </div>
</template>

<script setup lang="ts">
  import { fetchDashboard, type DashboardData, type PeriodDays } from '@/api/dashboard'
  import { issueText, summaryCards, timeInChina } from './metrics'
  import DashboardLink from './components/DashboardLink.vue'
  import OverviewPanels from './components/OverviewPanels.vue'
  import AiPanels from './components/AiPanels.vue'
  import ResourcePanels from './components/ResourcePanels.vue'
  import DevicePanels from './components/DevicePanels.vue'
  import AdminPanels from './components/AdminPanels.vue'
  import ServicePanels from './components/ServicePanels.vue'

  defineOptions({ name: 'Dashboard' })

  const periods = [7, 14, 30] as const
  const days = ref<PeriodDays>(14)
  const data = shallowRef<DashboardData>()
  const loading = ref(true)
  const failed = ref(false)
  const cards = computed(() => (data.value ? summaryCards(data.value) : []))
  const targets = (route: string) => {
    if (route === 'AiConversationRecords') return [route, 'AiUsageStats']
    if (route === 'NotificationInbox') return [route, 'NotificationManage']
    return route
  }

  let current: AbortController | undefined
  async function load() {
    current?.abort()
    const request = new AbortController()
    current = request
    failed.value = false
    loading.value = true
    try {
      const snapshot = await fetchDashboard(days.value, request.signal)
      if (!request.signal.aborted) data.value = snapshot
    } catch {
      if (request.signal.aborted) return
      failed.value = true
      if (data.value) days.value = data.value.days
    } finally {
      if (current === request) loading.value = false
    }
  }
  onMounted(load)
  onBeforeUnmount(() => current?.abort())
</script>

<style lang="scss" src="./dashboard.scss"></style>
