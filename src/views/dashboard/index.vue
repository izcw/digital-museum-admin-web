<template>
  <div class="museum-dashboard" :aria-busy="loading">
    <header class="board-toolbar">
      <div class="board-name">
        <h1>运营概览</h1>
        <span v-if="data">{{ timeInChina(data.asOf) }} 更新</span>
      </div>
      <div class="board-actions">
        <ElRadioGroup
          v-if="!data || data.activity || data.operations || data.logins || data.personal"
          v-model="days"
          aria-label="问答和访问统计周期"
          @change="load"
        >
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
      <section
        v-if="cards.length"
        aria-label="核心指标"
        class="art-card summary-grid"
        :style="{ '--count': cards.length }"
      >
        <DashboardLink v-for="card in cards" :key="card.route" :to="targets(card.route)">
          <ArtStatsCard
            :title="card.value"
            :description="card.label"
            :icon="card.icon"
            icon-style="board-icon"
            :show-arrow="false"
          />
        </DashboardLink>
      </section>
      <OverviewPanels :data="data" />

      <ElTabs
        v-if="groups.length"
        v-model="activeGroup"
        class="art-card board-details"
        :stretch="smallScreen"
        :class="{ 'single-group': groups.length === 1 }"
        aria-label="业务看板"
      >
        <ElTabPane
          v-for="group in groups"
          :key="group.name"
          :name="group.name"
          :label="smallScreen ? group.brief : group.label"
          lazy
        >
          <ServicePanels v-if="group.name === 'schools'" :data="data" :plans="plans" />
          <component :is="views[group.name]" v-else :data="data" />
        </ElTabPane>
      </ElTabs>
      <ElEmpty
        v-if="!cards.length && !groups.length && !data.activity?.calls && !data.devices"
        description="暂无可展示的运营数据"
      />
    </template>
    <div v-else-if="loading" class="art-card board-loading"><ElSkeleton :rows="9" animated /></div>
    <ElEmpty v-else description="未能加载运营概览"
      ><ElButton type="primary" @click="load">重新加载</ElButton></ElEmpty
    >
  </div>
</template>

<script setup lang="ts">
  import { useMediaQuery } from '@vueuse/core'
  import { fetchDashboard, type DashboardData, type PeriodDays } from '@/api/dashboard'
  import { availablePlans, dashboardGroups, type DashboardGroup } from './groups'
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
  const router = useRouter()
  const smallScreen = useMediaQuery('(max-width: 620px)')
  const plans = availablePlans((name) => router.hasRoute(name))
  const views = {
    ai: AiPanels,
    devices: DevicePanels,
    resources: ResourcePanels,
    system: AdminPanels
  }
  const groups = computed(() => (data.value ? dashboardGroups(data.value, plans.length > 0) : []))
  const selected = ref<DashboardGroup>()
  const activeGroup = computed({
    get: () => groups.value.find((g) => g.name === selected.value)?.name ?? groups.value[0]?.name,
    set: (name: DashboardGroup | undefined) => {
      selected.value = name
    }
  })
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
