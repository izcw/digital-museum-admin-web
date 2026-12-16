<template>
  <div class="museum-dashboard" :aria-busy="loading">
    <header class="art-card board-toolbar">
      <div class="board-welcome">
        <AccountAvatar :user="account" :size="56" />
        <div class="board-identity">
          <h1
            >{{ welcome }}<strong>{{ account.nickName || roleName }}</strong></h1
          >
          <div class="board-account">
            <span class="board-role">
              <ArtSvgIcon :icon="teacher ? 'ri:presentation-line' : 'ri:user-star-line'" />
              {{ roleName }}
            </span>
            <span v-if="account.schoolId && account.schoolName" class="board-school">
              <ArtSvgIcon icon="ri:school-line" />
              {{ account.schoolName }}
            </span>
          </div>
        </div>
      </div>
      <div class="board-landscape"><WelcomeLandscape /></div>
      <div class="board-controls">
        <ElRadioGroup
          v-if="!data || data.activity || data.operations || data.logins || data.personal"
          v-model="days"
          :aria-label="uiText('问答和访问统计周期')"
          @change="load"
        >
          <ElRadioButton v-for="n in periods" :key="n" :value="n">{{
            uiText('近 {0} 天', n)
          }}</ElRadioButton>
        </ElRadioGroup>
        <div class="board-actions">
          <time v-if="data" :datetime="data.asOf">{{
            uiText('{0} 更新', timeInChina(data.asOf))
          }}</time>
          <ElButton :loading="loading" @click="load">
            <ArtSvgIcon v-if="!loading" icon="ri:refresh-line" />
            {{ uiText('刷新') }}
          </ElButton>
        </div>
      </div>
    </header>

    <ElAlert
      v-if="failed"
      type="error"
      show-icon
      :closable="false"
      :title="
        data
          ? uiText('刷新失败，保留上次成功读取的数据。请稍后重试。')
          : uiText('暂时无法读取仪表盘，请刷新重试。')
      "
    />
    <ElAlert
      v-else-if="data?.issues.length"
      type="warning"
      show-icon
      :closable="false"
      :title="issueText(data.issues) + uiText('数据暂不可用，请稍后刷新。')"
    />

    <template v-if="data">
      <section
        v-if="cards.length"
        :aria-label="uiText('核心指标')"
        class="art-card summary-grid"
        :style="{ '--count': cards.length }"
      >
        <DashboardLink v-for="card in cards" :key="card.route" :to="targets(card.route)">
          <ArtStatsCard
            :title="card.value"
            :description="uiText(card.label)"
            :icon="card.icon"
            icon-style="board-icon"
            :show-arrow="false"
          />
        </DashboardLink>
      </section>
      <OverviewPanels :data="data" />

      <div v-if="groups.length > 1" class="board-filter">
        <h2>{{ uiText('业务看板') }}</h2>
        <ElSegmented
          v-model="activeGroup"
          :options="groupOptions"
          :block="smallScreen"
          :aria-label="uiText('筛选业务看板')"
        />
      </div>
      <section
        v-for="group in groups"
        v-show="activeGroup === 'all' || activeGroup === group.name"
        :key="group.name"
        :aria-label="uiText(group.label)"
        class="art-card board-details"
      >
        <ServicePanels v-if="group.name === 'schools'" :data="data" :plans="plans" />
        <component :is="views[group.name]" v-else :data="data" />
      </section>
      <ElEmpty
        v-if="!cards.length && !groups.length && !data.activity?.calls && !data.devices"
        :description="uiText('暂无可展示的运营数据')"
      />
    </template>
    <div v-else-if="loading" class="art-card board-loading"><ElSkeleton :rows="9" animated /></div>
    <ElEmpty v-else :description="uiText('暂时无法读取仪表盘，请刷新重试。')"
      ><ElButton type="primary" @click="load">{{ uiText('重新加载') }}</ElButton></ElEmpty
    >
  </div>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { displayLanguage } from '@/locales/languages'
  import { useUserStore } from '@/store/modules/user'
  import AccountAvatar from '@/components/business/account/AccountAvatar.vue'
  import { useMediaQuery, useTimestamp } from '@vueuse/core'
  import { fetchDashboard, type DashboardData, type PeriodDays } from '@/api/dashboard'
  import { availablePlans, dashboardGroups, resolveFilter, type DashboardFilter } from './groups'
  import { greetingInChina, issueText, summaryCards, timeInChina } from './metrics'
  import DashboardLink from './components/DashboardLink.vue'
  import WelcomeLandscape from './components/WelcomeLandscape.vue'
  import OverviewPanels from './components/OverviewPanels.vue'
  import AiPanels from './components/AiPanels.vue'
  import ResourcePanels from './components/ResourcePanels.vue'
  import DevicePanels from './components/DevicePanels.vue'
  import AdminPanels from './components/AdminPanels.vue'
  import ServicePanels from './components/ServicePanels.vue'

  defineOptions({ name: 'Dashboard' })

  const { info: account } = storeToRefs(useUserStore())
  const now = useTimestamp({ interval: 30_000 })
  const teacher = computed(() => account.value.roles?.includes('teacher'))
  const roleName = computed(() => {
    if (teacher.value) return uiText('教师')
    if (!account.value.schoolId) return uiText('平台管理员')
    return displayLanguage.value === 'en' ? 'School administrator' : uiText('学校管理员')
  })
  const welcome = computed(() => {
    const greeting = greetingInChina(now.value)
    if (displayLanguage.value === 'en') return `${greeting}, `
    return greeting + (displayLanguage.value === 'yue-HK' ? '，歡迎你，' : '，欢迎你，')
  })

  const periods = [7, 14, 30] as const
  const days = ref<PeriodDays>(14)
  const data = shallowRef<DashboardData>()
  const loading = ref(true)
  const failed = ref(false)
  const cards = computed(() => (data.value ? summaryCards(data.value) : []))
  const router = useRouter()
  const smallScreen = useMediaQuery('(max-width: 760px)')
  const plans = availablePlans((name) => router.hasRoute(name))
  const views = {
    ai: AiPanels,
    devices: DevicePanels,
    resources: ResourcePanels,
    system: AdminPanels
  }
  const groups = computed(() => (data.value ? dashboardGroups(data.value, plans.length > 0) : []))
  const groupOptions = computed(() => [
    { value: 'all', label: uiText('全部') },
    ...groups.value.map((g) => ({
      value: g.name,
      label: uiText(smallScreen.value ? g.brief : g.label)
    }))
  ])
  // Keep a single instance of each panel so filtering preserves its own range and log controls.
  const selected = ref<DashboardFilter>('all')
  const activeGroup = computed({
    get: () => resolveFilter(groups.value, selected.value),
    set: (name: DashboardFilter) => {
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
