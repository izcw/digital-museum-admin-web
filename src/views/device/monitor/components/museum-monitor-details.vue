<template>
  <ElTabs v-model="activeTab" class="museum-tabs">
    <ElTabPane :label="uiText('运行总览')" name="overview">
      <ElRow :gutter="10" class="module-row">
        <ElCol
          v-for="item in visibleOverview"
          :key="item.label"
          :xs="12"
          :sm="8"
          :md="8"
          :lg="4"
          :xl="4"
        >
          <button class="module-card" @click="activeTab = item.tab">
            <ArtSvgIcon :icon="item.icon" /><span>{{ item.label }}</span>
            <strong :class="{ warning: (available || item.reported) && item.warning }">{{
              item.reported || available ? item.value : uiText('待上报')
            }}</strong>
            <small
              >{{ item.reported || available ? item.note : uiText('等待设备上报') }}
              <ArtSvgIcon icon="ri:arrow-right-s-line"
            /></small>
          </button>
        </ElCol>
      </ElRow>
      <slot :navigate="(tab: string) => (activeTab = tab)" />
    </ElTabPane>
    <ElTabPane :label="uiText('教学与内容')" name="teaching">
      <ElRow :gutter="10" class="panel-row">
        <ElCol :xs="24" :sm="24" :md="12" :lg="12" :xl="12"
          ><section class="panel"
            ><h3>{{ uiText('课堂与文物互动') }}</h3
            ><InfoList :items="teaching" :available="available" /></section
        ></ElCol>
        <ElCol :xs="24" :sm="24" :md="12" :lg="12" :xl="12"
          ><section class="panel"
            ><h3>{{ uiText('校园展示与内容同步') }}</h3
            ><InfoList :items="content" :available="available" /></section
        ></ElCol>
        <ElCol :span="24"
          ><section class="panel"
            ><div class="panel-heading"
              ><h3>{{ uiText('资源就绪情况') }}</h3
              ><ElTag type="info">{{
                available ? uiText('示例资源包') : uiText('待上报')
              }}</ElTag></div
            ><ArtListTable
              @refresh="emit('refresh')"
              :data="available ? resources : []"
              :empty-text="uiText('暂无资源同步记录')"
              ><ElTableColumn prop="name" :label="uiText('资源包')" min-width="200" /><ElTableColumn
                prop="version"
                :label="uiText('版本')"
                width="150" /><ElTableColumn
                prop="size"
                :label="uiText('大小')"
                width="120" /><ElTableColumn :label="uiText('同步进度')" min-width="180"
                ><template #default="{ row }"
                  ><ElProgress
                    :percentage="row.progress"
                    :status="
                      row.progress === 100 ? 'success' : undefined
                    " /></template></ElTableColumn
              ><ElTableColumn
                prop="offline"
                :label="uiText('离线使用')"
                width="120" /><ElTableColumn
                prop="state"
                :label="uiText('状态')"
                min-width="130" /></ArtListTable
            ><p class="note">{{
              uiText('资源未下载完成时，离线使用状态显示为不可用。')
            }}</p></section
          ></ElCol
        >
      </ElRow>
    </ElTabPane>
    <ElTabPane v-if="!schoolScoped" :label="uiText('AI 数字人')" name="ai" lazy>
      <ElRow :gutter="10" class="panel-row">
        <ElCol
          v-for="service in services"
          :key="service.name"
          :xs="24"
          :sm="12"
          :md="6"
          :lg="6"
          :xl="6"
          ><section class="panel service-card"
            ><ArtSvgIcon :icon="service.icon" /><h3>{{ service.name }}</h3
            ><ElTag :type="available ? 'success' : 'info'">{{
              available ? uiText('服务可用') : uiText('待上报')
            }}</ElTag
            ><p>{{ value(service.time) }}</p></section
          ></ElCol
        >
        <ElCol :xs="24" :sm="24" :md="12" :lg="12" :xl="12"
          ><section class="panel"
            ><h3>{{ uiText('数字人互动状态') }}</h3
            ><InfoList :items="avatar" :available="available" /></section
        ></ElCol>
        <ElCol :xs="24" :sm="24" :md="12" :lg="12" :xl="12"
          ><section class="panel"
            ><h3>{{ uiText('今日服务质量') }}</h3
            ><InfoList :items="aiQuality" :available="available" /><p class="note">{{
              uiText('按设备汇总；下方请求记录展示模拟问题、回答与知识引用，供调优使用。')
            }}</p></section
          ></ElCol
        >
      </ElRow>
      <AiRequestMonitor @refresh="emit('refresh')" :device="device" />
    </ElTabPane>
    <ElTabPane :label="uiText('3D 打印')" name="printing">
      <ElAlert
        :title="uiText('云端展示打印状态；温控、门禁联锁和急停保护由设备本地执行。')"
        type="info"
        :closable="false"
        show-icon
        class="printing-note"
      />
      <ElRow :gutter="10" class="panel-row">
        <ElCol :xs="24" :sm="24" :md="12" :lg="12" :xl="12"
          ><section class="panel"
            ><div class="panel-heading"
              ><h3>{{ uiText('当前打印任务') }}</h3
              ><ElTag :type="available ? 'primary' : 'info'">{{
                value(uiText('打印中'))
              }}</ElTag></div
            ><div class="print-progress"
              ><ElProgress
                type="dashboard"
                :percentage="available ? 64 : 0"
                :format="printFormat"
                :width="170"
              /><div
                ><h3>{{ value(uiText('青铜鼎 · 文创缩小模型')) }}</h3
                ><p>{{
                  available ? uiText('任务编号 PRINT-DEMO-001') : uiText('暂无打印任务数据')
                }}</p
                ><p>{{ uiText('预计剩余：') }}{{ value(uiText('28 分钟')) }}</p
                ><p>{{ uiText('已用时间：') }}{{ value(uiText('50 分钟')) }}</p></div
              ></div
            ><InfoList :items="printTask" :available="available" /></section
        ></ElCol>
        <ElCol :xs="24" :sm="24" :md="12" :lg="12" :xl="12"
          ><section class="panel"
            ><h3>{{ uiText('打印机与机柜状态') }}</h3
            ><InfoList :items="printer" :available="available" /><p class="note">{{
              uiText('未安装的模块应显示“未配置”；尚未采集的指标显示“待上报”。')
            }}</p></section
          ></ElCol
        >
        <ElCol :span="24"
          ><section class="panel"
            ><h3>{{ uiText('打印队列') }}</h3
            ><ArtListTable
              @refresh="emit('refresh')"
              :data="available ? printQueue : []"
              :empty-text="uiText('暂无打印队列数据')"
              ><ElTableColumn
                prop="name"
                :label="uiText('作品 / 任务')"
                min-width="180" /><ElTableColumn
                prop="material"
                :label="uiText('耗材')"
                width="120" /><ElTableColumn
                prop="duration"
                :label="uiText('预计耗时')"
                width="140" /><ElTableColumn
                prop="state"
                :label="uiText('状态')"
                min-width="140" /></ArtListTable></section
        ></ElCol>
      </ElRow>
    </ElTabPane>
    <ElTabPane :label="uiText('硬件与网络')" name="hardware" lazy>
      <slot name="hardware" />
      <HardwarePeripherals @refresh="emit('refresh')" :device="device" />
      <MonitorTelemetry v-if="!device.realDevice" :device="device" />
    </ElTabPane>
    <ElTabPane :label="uiText('事件记录')" name="events">
      <ElRow :gutter="10" class="event-card-row">
        <ElCol :span="24">
          <ArtSearchBar
            class="mb-3"
            :items="[{ key: 'eventType', label: uiText('事件类型') }]"
            @search="applyEventType"
            @reset="resetEvents"
          >
            <template #eventType>
              <ElSelect
                v-model="eventType"
                :aria-label="uiText('事件类型')"
                @change="applyEventType"
              >
                <ElOption :label="uiText('全部类型')" value="all" />
                <ElOption :label="uiText('内容同步')" value="content" />
                <ElOption v-if="!schoolScoped" :label="uiText('AI 服务')" value="ai" />
                <ElOption :label="uiText('打印任务')" value="printing" />
                <ElOption :label="uiText('设备运行')" value="system" />
              </ElSelect>
            </template>
          </ArtSearchBar>
          <section class="panel">
            <div class="panel-heading"
              ><h3>{{ uiText('设备事件') }}</h3></div
            >
            <ArtListTable
              @refresh="emit('refresh')"
              :data="filteredEvents"
              :empty-text="uiText('暂无事件上报')"
              ><ElTableColumn
                prop="time"
                :label="uiText('时间')"
                :width="TABLE_TIME_WIDTH" /><ElTableColumn
                prop="category"
                :label="uiText('类型')"
                width="140" /><ElTableColumn :label="uiText('级别')" width="100"
                ><template #default="{ row }"
                  ><ElTag :type="row.warning ? 'warning' : 'info'">{{
                    row.warning ? uiText('提醒') : uiText('信息')
                  }}</ElTag></template
                ></ElTableColumn
              ><ElTableColumn
                prop="message"
                :label="uiText('事件内容')"
                min-width="300" /></ArtListTable></section
        ></ElCol>
        <ElCol :span="24"
          ><section class="panel operation-audit">
            <div class="panel-heading"
              ><div
                ><h3>{{ uiText('远程操作审计') }}</h3
                ><p class="note">{{
                  uiText('记录远程操作的操作者、原因与执行结果。当前仅为审计界面演示。')
                }}</p></div
              ><ElTag type="info">{{ uiText('演示记录') }}</ElTag></div
            >
            <ArtListTable
              @refresh="emit('refresh')"
              :data="available ? operationAudits : []"
              :empty-text="uiText('暂无远程操作记录')"
            >
              <ElTableColumn
                prop="time"
                :label="uiText('操作时间（示例）')"
                :width="TABLE_TIME_WIDTH"
              /><ElTableColumn
                prop="operator"
                :label="uiText('操作者')"
                width="130"
              /><ElTableColumn prop="action" :label="uiText('操作')" width="130" /><ElTableColumn
                prop="reason"
                :label="uiText('原因')"
                min-width="220"
              />
              <ElTableColumn :label="uiText('结果')" width="110"
                ><template #default="{ row }"
                  ><ElTag :type="row.success ? 'success' : 'danger'">{{
                    row.success ? uiText('执行成功') : uiText('执行失败')
                  }}</ElTag></template
                ></ElTableColumn
              >
              <ElTableColumn prop="detail" :label="uiText('执行详情')" min-width="220" />
            </ArtListTable> </section
        ></ElCol>
      </ElRow>
    </ElTabPane>
  </ElTabs>
</template>

<script setup lang="ts">
  import { TABLE_TIME_WIDTH } from '@/utils/table/columnLayout'
  import { uiText } from '@/locales/labels'
  import { computed, defineComponent, h, ref, watch, type PropType } from 'vue'
  import { ElDescriptions, ElDescriptionsItem } from 'element-plus'
  import MonitorTelemetry from './monitor-telemetry.vue'
  import HardwarePeripherals from './hardware-peripherals.vue'
  import AiRequestMonitor from './ai-request-monitor.vue'
  import { useUserStore } from '@/store/modules/user'
  const emit = defineEmits<{ refresh: [] }>()
  const props = defineProps<{
    device: {
      id: number
      realDevice?: boolean
      state: string
      cpu: number | null
      memory: number | null
      disk: number | null
    }
  }>()
  const activeTab = ref('overview')
  const schoolScoped = Boolean(useUserStore().info.schoolId)
  const visibleOverview = computed(() =>
    unref(overview).filter((item) => !schoolScoped || item.tab !== 'ai')
  )
  const eventType = ref('all')
  const appliedType = ref('all')
  function applyEventType() {
    appliedType.value = eventType.value
  }
  function resetEvents() {
    eventType.value = 'all'
    applyEventType()
  }
  watch(
    () => props.device.id,
    () => {
      activeTab.value = 'overview'
      resetEvents()
    }
  )
  const available = computed(() => !props.device.realDevice && props.device.state !== 'unknown')
  const value = (text: string) => (available.value ? text : uiText('待上报'))
  const printFormat = (percentage: number) =>
    available.value ? `${percentage}%` : uiText('待上报')
  type Info = { label: string; value: string }
  const InfoList = defineComponent({
    props: { items: { type: Array as PropType<Info[]>, required: true }, available: Boolean },
    setup: (p) => () =>
      h(
        ElDescriptions,
        { column: 1, border: true },
        {
          default: () =>
            p.items.map((item) =>
              h(
                ElDescriptionsItem,
                { label: item.label },
                { default: () => (p.available ? item.value : uiText('待上报')) }
              )
            )
        }
      )
  })
  const overview = computed(() => [
    {
      label: uiText('设备连接'),
      value:
        props.device.state === 'unknown'
          ? uiText('等待首次连接')
          : props.device.state === 'offline'
            ? uiText('已离线')
            : uiText('在线'),
      note: uiText('查看硬件与网络'),
      icon: 'ri:wifi-line',
      tab: 'hardware',
      warning: props.device.state === 'offline',
      reported: props.device.realDevice && props.device.state !== 'unknown'
    },
    {
      label: uiText('课堂可用状态'),
      value: '离线课程已就绪',
      note: uiText('核心资源可本地使用'),
      icon: 'ri:presentation-line',
      tab: 'teaching'
    },
    {
      label: uiText('资源同步'),
      value: '1 项下载中',
      note: uiText('2 项资源包已就绪'),
      icon: 'ri:download-cloud-line',
      tab: 'teaching'
    },
    {
      label: uiText('AI 服务'),
      value: '服务可用',
      note: uiText('识别 · 问答 · 合成'),
      icon: 'ri:robot-2-line',
      tab: 'ai'
    },
    {
      label: uiText('3D 打印'),
      value: '打印中 · 64%',
      note: uiText('预计剩余 28 分钟'),
      icon: 'ri:printer-line',
      tab: 'printing'
    },
    {
      label: uiText('待关注事件'),
      value: '1 条提醒',
      note: uiText('语音请求曾触发重试'),
      icon: 'ri:notification-3-line',
      tab: 'events',
      warning: true
    }
  ])
  const teaching = [
    { label: uiText('当前模块'), value: '文物数字名片' },
    { label: uiText('当前文物'), value: '错银铜牛灯' },
    { label: uiText('使用模式'), value: '课堂模式' },
    { label: uiText('当前课程'), value: '文物中的古代智慧' },
    { label: uiText('课程语言'), value: '繁体中文 · 粤语' },
    { label: uiText('本次使用时长'), value: '18 分钟' },
    { label: uiText('3D 模型加载'), value: '成功 · 1.2 秒' },
    { label: uiText('今日互动次数'), value: '126 次（设备汇总）' }
  ]
  const content = [
    { label: uiText('当前主题'), value: '中华传统工艺展' },
    { label: uiText('文物库版本'), value: 'DEMO-2026.09' },
    { label: uiText('本地文物资源'), value: '36 项' },
    { label: uiText('离线课程'), value: '12 节可用' },
    { label: uiText('校园内容'), value: '校史馆 · 已同步' },
    { label: uiText('展示排期'), value: '课间导览 · 正常执行' },
    { label: uiText('广播节目'), value: '校园文化午间播报 · 待播放' },
    { label: uiText('最近同步'), value: '09-09 10:20（示例）' }
  ]
  const resources = [
    {
      name: uiText('国宝文物基础包'),
      version: 'DEMO-1.2',
      size: '1.6 GB',
      progress: 100,
      offline: uiText('可用'),
      state: uiText('已就绪')
    },
    {
      name: uiText('学校校史与学生作品展'),
      version: 'DEMO-1.0',
      size: '320 MB',
      progress: 100,
      offline: uiText('可用'),
      state: uiText('已就绪')
    },
    {
      name: uiText('丝绸之路主题展'),
      version: 'DEMO-2.0',
      size: '850 MB',
      progress: 72,
      offline: uiText('不可用'),
      state: uiText('下载中')
    }
  ]
  const services = [
    { name: uiText('数字人渲染'), time: uiText('渲染帧率 60 FPS'), icon: 'ri:user-smile-line' },
    { name: uiText('语音识别'), time: uiText('平均耗时 420 ms'), icon: 'ri:mic-line' },
    { name: uiText('文化问答'), time: uiText('首字响应 1.3 秒'), icon: 'ri:chat-3-line' },
    { name: uiText('语音合成'), time: uiText('首段音频 380 ms'), icon: 'ri:volume-up-line' }
  ]
  const avatar = [
    { label: uiText('当前形象'), value: '小小文博讲解员（示例）' },
    { label: uiText('形象资源'), value: '加载完成' },
    { label: uiText('互动状态'), value: '等待唤醒' },
    { label: uiText('识别语言'), value: '粤语 / 普通话' },
    { label: uiText('输出语言'), value: '粤语' },
    { label: uiText('知识库'), value: '文物百科 DEMO-1.2' },
    { label: uiText('兜底方式'), value: '本地预设话术' }
  ]
  const aiQuality = [
    { label: uiText('问答请求'), value: '84 次' },
    { label: uiText('请求成功率'), value: '97.6%' },
    { label: uiText('平均回答耗时'), value: '2.1 秒' },
    { label: uiText('请求失败'), value: '2 次' },
    { label: uiText('兜底回答'), value: '3 次' },
    { label: uiText('教师助教任务'), value: '4 次已完成' },
    { label: uiText('内容审核服务'), value: '可用' }
  ]
  const printTask = [
    { label: uiText('打印材料'), value: 'PLA' },
    { label: uiText('预计用料'), value: '18 g' },
    { label: uiText('打印层数'), value: '128 / 200 层' },
    { label: uiText('作品文件校验'), value: '通过' }
  ]
  const printer = [
    { label: uiText('打印机连接'), value: '已连接' },
    { label: uiText('喷嘴温度'), value: '205 ℃ / 目标 205 ℃' },
    { label: uiText('热床温度'), value: '55 ℃ / 目标 55 ℃' },
    { label: uiText('耗材检测'), value: '有料' },
    { label: uiText('打印舱门'), value: '已关闭' },
    { label: uiText('本地门禁联锁'), value: '已启用' },
    { label: uiText('急停状态'), value: '未触发' },
    { label: uiText('机柜温度 / 风扇'), value: '31 ℃ / 运转中' },
    { label: uiText('展示柜门'), value: '已关闭' },
    { label: uiText('烟雾传感器'), value: '未配置' },
    { label: uiText('当前故障'), value: '无' }
  ]
  const printQueue = [
    {
      name: uiText('青铜鼎 · 文创缩小模型'),
      material: 'PLA',
      duration: uiText('78 分钟'),
      state: uiText('打印中')
    },
    {
      name: uiText('传统纹样书签'),
      material: 'PLA',
      duration: uiText('22 分钟'),
      state: uiText('等待教师确认')
    }
  ]
  const operationAudits = [
    {
      time: '09-09 09:42:18',
      operator: uiText('系统管理员（示例）'),
      action: '刷新内容',
      reason: uiText('校本资源包更新后重新同步'),
      success: true,
      detail: uiText('任务 REMOTE-DEMO-003 已完成')
    },
    {
      time: '09-08 16:20:05',
      operator: uiText('学校管理员（示例）'),
      action: '重新出货',
      reason: uiText('教师确认奖励未掉落'),
      success: false,
      detail: uiText('掉落传感器确认超时，已转人工核查')
    },
    {
      time: '09-08 08:02:11',
      operator: uiText('系统管理员（示例）'),
      action: '重启客户端',
      reason: uiText('客户端更新后应用新版本'),
      success: true,
      detail: uiText('客户端 v0.0.4 启动并恢复心跳')
    }
  ]
  const events = [
    {
      time: '09-09 10:30',
      type: 'printing',
      category: uiText('打印任务'),
      warning: false,
      message: uiText('打印进度达到 64%，设备本地运行中')
    },
    {
      time: '09-09 10:25',
      type: 'ai',
      category: uiText('AI 服务'),
      warning: true,
      message: uiText('语音识别请求超时，自动重试后恢复')
    },
    {
      time: '09-09 10:20',
      type: 'content',
      category: uiText('内容同步'),
      warning: false,
      message: uiText('校史资源包同步完成，离线内容已就绪')
    },
    {
      time: '09-09 08:00',
      type: 'system',
      category: uiText('设备运行'),
      warning: false,
      message: uiText('客户端启动，开始上报心跳')
    }
  ]
  const filteredEvents = computed(() =>
    available.value
      ? events.filter((item) => appliedType.value === 'all' || item.type === appliedType.value)
      : []
  )
</script>

<style scoped lang="scss">
  .module-row,
  .panel-row,
  .event-card-row {
    row-gap: 10px;
    margin-bottom: 24px;
  }

  .module-card {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
    height: 100%;
    padding: 20px;
    color: var(--el-text-color-regular);
    text-align: left;
    cursor: pointer;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-light);
    border-radius: 12px;
  }

  .module-card:hover {
    border-color: var(--el-color-primary);
  }

  .module-card > :first-child {
    font-size: 24px;
    color: var(--el-color-primary);
  }

  .module-card strong {
    font-size: 16px;
    color: var(--el-text-color-primary);
  }

  .module-card strong.warning {
    color: var(--el-color-warning);
  }

  .module-card small {
    display: flex;
    align-items: center;
    font-size: 11px;
    color: var(--el-text-color-secondary);
  }

  .panel {
    height: 100%;
    padding: 20px;
    border: 1px solid var(--el-border-color-light);
    border-radius: 12px;
  }

  h3 {
    margin: 0 0 16px;
    font-size: 15px;
    font-weight: 600;
  }

  .panel-heading {
    display: flex;
    gap: 16px;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 16px;
  }

  .panel-heading h3 {
    margin: 0;
  }

  .note,
  .print-progress p {
    margin-top: 12px;
    font-size: 12px;
    line-height: 1.8;
    color: var(--el-text-color-secondary);
  }

  .service-card > :first-child {
    margin-bottom: 12px;
    font-size: 24px;
    color: var(--el-color-primary);
  }

  .service-card p {
    margin-top: 14px;
    font-size: 13px;
  }

  .print-progress {
    display: flex;
    flex-wrap: wrap;
    gap: 28px;
    align-items: center;
    margin-bottom: 20px;
  }

  .printing-note {
    margin-bottom: 16px;
  }

  @media (width <= 640px) {
    .panel,
    .module-card {
      padding: 14px;
    }
  }
</style>
