<template>
  <div class="board-row">
    <DashboardPanel
      v-if="data.devices?.reporting"
      title="终端服务上报"
      note="仅统计在线设备，按服务列出已上报台数"
      to="DeviceMonitor"
    >
      <div class="detail-list flex-fill">
        <div v-for="service in data.devices.reporting" :key="service.key" class="detail-row">
          <ArtSvgIcon class="text-theme text-lg" :icon="services[service.key].icon" />
          <span class="flex-fill">{{ services[service.key].name }}</span>
          <ElTag v-if="service.reported" type="success" size="small"
            >{{ service.reported }} / {{ data.devices.online }} 台已上报</ElTag
          >
          <ElTag v-else type="info" size="small">{{
            data.devices.online ? '待上报' : '无在线设备'
          }}</ElTag>
        </div>
      </div>
    </DashboardPanel>
    <DashboardPanel
      v-if="plans.length"
      title="教学与互动看板"
      note="规划指标 · 待业务数据接入"
      class="wide"
    >
      <div class="plan-grid flex-fill">
        <div v-for="item in plans" :key="item.title" class="plan-card">
          <span class="soft-icon"><ArtSvgIcon :icon="item.icon" /></span>
          <div class="detail-copy"
            ><strong>{{ item.title }}</strong
            ><small>{{ item.metrics }}</small></div
          >
        </div>
      </div>
    </DashboardPanel>
  </div>
</template>

<script setup lang="ts">
  import type { DashboardData } from '@/api/dashboard'
  import DashboardPanel from './DashboardPanel.vue'

  defineProps<{ data: DashboardData }>()
  const router = useRouter()
  const services = {
    printer3d: { name: '3D 打印机', icon: 'ri:printer-line' },
    rewardDispenser: { name: '奖励出货机', icon: 'ri:gift-line' },
    teachingService: { name: '教学服务', icon: 'ri:presentation-line' },
    contentService: { name: '内容服务', icon: 'ri:archive-line' },
    aiService: { name: 'AI 服务', icon: 'ri:openai-line' }
  }
  const plans = [
    {
      route: 'SchoolStats',
      title: '学校教学',
      metrics: '活跃班级 · 参与人次 · 课时',
      icon: 'ri:graduation-cap-line'
    },
    {
      route: 'Media',
      title: '央博知识库',
      metrics: '资源收录量 · 检索命中率',
      icon: 'ri:book-2-line'
    },
    {
      route: 'ContentTopic',
      title: '主题片段',
      metrics: '播放次数 · 完播率 · 热门片段',
      icon: 'ri:film-line'
    },
    {
      route: 'ContentHistory',
      title: '历史主题',
      metrics: '参观人次 · 平均停留时长',
      icon: 'ri:ancient-pavilion-line'
    },
    {
      route: 'ContentQuestionBank',
      title: '题库练习',
      metrics: '作答人次 · 正确率 · 高频错题',
      icon: 'ri:question-answer-line'
    },
    {
      route: 'DeviceMonitor',
      title: '打印与奖励',
      metrics: '打印完成率 · 发放量 · 库存',
      icon: 'ri:gift-line'
    }
  ].filter((item) => router.hasRoute(item.route))
</script>
