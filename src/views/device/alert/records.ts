import { ref } from 'vue'
import { recordStore } from '@/api/admin-data'
export type Severity = 'critical' | 'warning' | 'info'
export type Status = 'pending' | 'processing' | 'resolved'
export interface AlertRecord {
  id: string
  time: string
  severity: Severity
  status: Status
  device: string
  code: string
  school: string
  source: string
  title: string
  duration: string
  lastReport: string
  dataState: string
  description: string
  impact: string
  steps: string[]
  logs: {
    time: string
    text: string
    type: 'primary' | 'warning' | 'success' | 'danger' | 'info'
  }[]
}
const commonLogs = [
  { time: '09-09 10:05:00', text: '设备上报告警（示例）', type: 'warning' as const }
]

export const alerts = ref<AlertRecord[]>([
  {
    id: 'ALERT-DEMO-001',
    time: '09-09 10:05:00',
    severity: 'critical',
    status: 'pending',
    device: '文化长廊展示终端',
    code: 'DEMO-004',
    school: '示例学校 · 实验小学',
    source: '设备连接',
    title: '设备主动关机，心跳已中断',
    duration: '25 分钟',
    lastReport: '09-09 10:05:00',
    dataState: '最后快照',
    description: '客户端最后一次上报电源状态为已关机，之后未再收到心跳。',
    impact: '屏幕、3D 打印机、奖励出货机及数字人服务当前不可用。',
    steps: [
      '确认校内供电和总电源开关',
      '检查一体机电源线及漏电保护装置',
      '开机后等待客户端恢复心跳',
      '确认屏幕、打印机和出货机重新上线'
    ],
    logs: commonLogs
  },
  {
    id: 'ALERT-DEMO-002',
    time: '09-09 10:18:12',
    severity: 'warning',
    status: 'processing',
    device: '一楼展厅互动终端',
    code: 'DEMO-001',
    school: '示例学校 · 第一小学',
    source: '奖励出货机',
    title: 'A4 货道缺货',
    duration: '12 分钟',
    lastReport: '09-09 10:30:00',
    dataState: '实时',
    description: 'A4 货道“迷你文物模型”库存为 0，系统已暂停向该货道分配奖励任务。',
    impact: 'A4 奖励暂不可发放，其他三个货道可继续出货。',
    steps: [
      '核对 A4 货道实物库存',
      '打开维护门并完成补货',
      '在本地确认补货数量',
      '执行一次测试出货并确认掉落'
    ],
    logs: [
      ...commonLogs,
      { time: '09-09 10:22:10', text: '学校管理员已确认，等待现场补货（示例）', type: 'primary' }
    ]
  },
  {
    id: 'ALERT-DEMO-003',
    time: '09-09 10:20:45',
    severity: 'warning',
    status: 'pending',
    device: '一楼展厅互动终端',
    code: 'DEMO-001',
    school: '示例学校 · 第一小学',
    source: '奖励出货机',
    title: '奖励掉落确认超时',
    duration: '9 分钟',
    lastReport: '09-09 10:29:58',
    dataState: '实时',
    description: '出货电机完成转动后，掉落传感器未在规定时间内确认奖励通过。',
    impact: '1 项奖励任务状态不确定，应核对实物后再决定是否重新出货。',
    steps: [
      '检查取货口是否已有奖励',
      '查看货道是否卡料',
      '清理后执行货道自检',
      '确认原任务结果，避免重复发放'
    ],
    logs: commonLogs
  },
  {
    id: 'ALERT-DEMO-004',
    time: '09-09 09:54:20',
    severity: 'warning',
    status: 'pending',
    device: '科学教室教学终端',
    code: 'DEMO-002',
    school: '示例学校 · 第一小学',
    source: '系统资源',
    title: 'CPU 持续高负载',
    duration: '36 分钟',
    lastReport: '09-09 10:30:00',
    dataState: '实时',
    description: 'CPU 使用率连续 10 分钟高于 80%，当前示例值为 88%。',
    impact: '数字人响应、触控动画和内容播放可能出现卡顿。',
    steps: [
      '查看占用最高的客户端进程',
      '检查是否存在多个内容渲染任务',
      '结束异常任务或重启客户端',
      '观察 10 分钟确认负载恢复'
    ],
    logs: commonLogs
  },
  {
    id: 'ALERT-DEMO-005',
    time: '09-09 09:40:00',
    severity: 'warning',
    status: 'pending',
    device: '图书馆导览终端',
    code: 'DEMO-003',
    school: '示例学校 · 实验小学',
    source: '系统资源',
    title: '系统盘剩余空间不足',
    duration: '50 分钟',
    lastReport: '09-09 10:30:00',
    dataState: '实时',
    description: '系统盘使用率为 92%，可用空间已低于正常运行建议值。',
    impact: '资源包下载、日志写入及客户端更新可能失败。',
    steps: [
      '检查资源缓存和临时文件',
      '清理已废弃的内容版本',
      '保留必要日志后清理过期日志',
      '确认磁盘使用率恢复'
    ],
    logs: commonLogs
  },
  {
    id: 'ALERT-DEMO-006',
    time: '09-09 08:35:00',
    severity: 'info',
    status: 'processing',
    device: '一楼展厅互动终端',
    code: 'DEMO-001',
    school: '示例学校 · 第一小学',
    source: '3D 打印机',
    title: '备用青铜色 PLA 余量偏低',
    duration: '1 小时 55 分',
    lastReport: '09-09 10:30:00',
    dataState: '实时',
    description: '备用青铜色 PLA 仅剩 80 g。当前打印任务使用米白色 PLA，不受影响。',
    impact: '后续需要青铜色耗材的打印任务可能无法开始。',
    steps: [
      '核对耗材架实物余量',
      '准备同规格 PLA 耗材',
      '更换后确认材料类型和数量',
      '执行进料检测'
    ],
    logs: commonLogs
  },
  {
    id: 'ALERT-DEMO-007',
    time: '09-08 15:10:00',
    severity: 'info',
    status: 'resolved',
    device: '一楼展厅互动终端',
    code: 'DEMO-001',
    school: '示例学校 · 第一小学',
    source: '3D 打印机',
    title: '打印任务首层附着异常',
    duration: '18 分钟',
    lastReport: '09-08 15:28:00',
    dataState: '历史',
    description: '首层检测判断模型附着不稳定，设备本地已停止加热并暂停任务。',
    impact: '该次打印未完成，未影响其他模块。',
    steps: [
      '等待喷嘴和热床降温',
      '清洁并重新调平打印平台',
      '检查模型首层参数',
      '重新打印并观察首层'
    ],
    logs: [
      ...commonLogs,
      { time: '09-08 15:28:00', text: '教师重新调平后打印恢复（示例）', type: 'success' }
    ]
  },
  {
    id: 'ALERT-DEMO-008',
    time: '09-08 11:20:00',
    severity: 'info',
    status: 'resolved',
    device: '创新空间试点终端',
    code: 'DEMO-005',
    school: '示例学校 · 第二小学',
    source: '触控屏幕',
    title: '触控设备短暂断开',
    duration: '2 分钟',
    lastReport: '09-08 11:22:00',
    dataState: '历史',
    description: '系统检测到 USB 触控设备短暂断开，随后自动重新识别。',
    impact: '断开期间无法进行触控操作，内容展示未中断。',
    steps: ['检查触控 USB 连接', '确认触控服务已重新识别', '执行多点触控测试'],
    logs: [
      ...commonLogs,
      { time: '09-08 11:22:00', text: '触控设备恢复并通过自检（示例）', type: 'success' }
    ]
  }
])
const records = recordStore<AlertRecord[]>('alerts')
const seed = JSON.parse(JSON.stringify(alerts.value))
export async function loadAlerts(schoolScoped = false) {
  if (schoolScoped) alerts.value = []
  alerts.value = await records.load(schoolScoped ? [] : seed, !schoolScoped)
}
export async function saveAlerts() {
  try {
    await records.save(alerts.value)
  } catch (error) {
    alerts.value = records.previous() ?? seed
    throw error
  }
}
