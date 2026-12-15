<template>
  <div class="board-row">
    <DashboardPanel
      v-if="data.schools || data.admins"
      :title="uiText('学校接入')"
      :hint="distribution ? uiText('按关联设备数量排序，最多展示五所学校。') : undefined"
      :to="['SchoolList', 'SchoolAdmin']"
    >
      <div v-if="distribution?.length" class="detail-list flex-fill">
        <div v-for="(item, i) in distribution" :key="i" class="detail-row">
          <span class="soft-icon"><ArtSvgIcon icon="ri:school-line" /></span>
          <div class="detail-copy">
            <strong class="clip" :title="item.name">{{ item.name }}</strong>
            <small>{{ uiText('接入 {0} 台', item.total) }}</small>
          </div>
          <ElTag size="small" :type="item.online ? 'success' : 'info'">{{
            uiText('{0} 台在线', item.online)
          }}</ElTag>
        </div>
      </div>
      <ElEmpty
        v-else-if="distribution"
        :description="uiText('暂无学校关联设备')"
        :image-size="60"
      />
      <div class="metrics" :class="{ 'footer-metrics': distribution }">
        <DashboardLink v-if="data.schools" to="SchoolList"
          ><small>{{ uiText('学校') }}</small
          ><strong>{{ format(data.schools.total) }}</strong></DashboardLink
        >
        <DashboardLink v-if="data.schools" to="SchoolList"
          ><small>{{ uiText('已启用') }}</small
          ><strong>{{ format(data.schools.enabled) }}</strong></DashboardLink
        >
        <DashboardLink v-if="data.admins" to="SchoolAdmin"
          ><small>{{ uiText('学校管理员') }}</small
          ><strong>{{ format(data.admins.total) }}</strong></DashboardLink
        >
      </div>
    </DashboardPanel>

    <DashboardPanel
      v-if="data.devices?.reporting?.length"
      :title="uiText('终端服务上报')"
      :hint="uiText('仅统计在线设备，按服务列出已上报台数。')"
      to="DeviceMonitor"
    >
      <div class="detail-list flex-fill">
        <div v-for="service in data.devices.reporting" :key="service.key" class="detail-row">
          <ArtSvgIcon class="text-theme text-lg" :icon="services[service.key].icon" />
          <span class="flex-fill">{{ services[service.key].name }}</span>
          <ElTag v-if="service.reported" type="success" size="small">{{
            uiText('{0} / {1} 台已上报', service.reported, data.devices.online)
          }}</ElTag>
          <ElTag v-else type="info" size="small">{{
            data.devices.online ? uiText('待上报') : uiText('无在线设备')
          }}</ElTag>
        </div>
      </div>
    </DashboardPanel>
    <DashboardPanel
      v-if="plans.length"
      :title="uiText('教学与互动看板')"
      :note="uiText('规划中')"
      :hint="uiText('以下为规划指标，尚未接入业务数据。')"
    >
      <div class="plan-grid flex-fill">
        <div v-for="item in plans" :key="item.title" class="plan-card">
          <ArtSvgIcon :icon="item.icon" />
          <div class="detail-copy"
            ><strong>{{ uiText(item.title) }}</strong
            ><small>{{ uiText(item.metrics) }}</small></div
          >
        </div>
      </div>
    </DashboardPanel>
  </div>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import type { DashboardData } from '@/api/dashboard'
  import DashboardPanel from './DashboardPanel.vue'

  import type { availablePlans } from '../groups'
  import { format } from '../metrics'
  import DashboardLink from './DashboardLink.vue'
  const props = defineProps<{ data: DashboardData; plans: ReturnType<typeof availablePlans> }>()
  const distribution = computed(() => props.data.devices?.distribution)
  const services = {
    printer3d: { name: uiText('3D 打印机'), icon: 'ri:printer-line' },
    rewardDispenser: { name: uiText('奖励出货机'), icon: 'ri:gift-line' },
    teachingService: { name: uiText('教学服务'), icon: 'ri:presentation-line' },
    contentService: { name: uiText('内容服务'), icon: 'ri:archive-line' },
    aiService: { name: uiText('AI 服务'), icon: 'ri:openai-line' }
  }
</script>
