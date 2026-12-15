<template>
  <div class="version-page page-content art-full-height">
    <header class="page-heading">
      <div>
        <div class="title-line">
          <h1>{{ uiText('版本与更新') }}</h1>
        </div>
        <p>{{ uiText('集中管理 Client 安装包，按关联学校执行灰度发布并跟踪升级进度。') }}</p>
      </div>
      <ElButton type="primary" @click="openCreateDialog">
        <ArtSvgIcon icon="ri:upload-cloud-2-line" />
        {{ uiText('上传新版本') }}
      </ElButton>
    </header>

    <ElRow :gutter="16" class="stats-row">
      <ElCol v-for="card in statsCards" :key="card.label" :xs="24" :sm="12" :xl="6">
        <ArtStatsCard
          :title="card.value"
          :description="card.label"
          :icon="card.icon"
          :icon-style="card.iconStyle"
          :show-arrow="false"
        />
      </ElCol>
    </ElRow>

    <ElCard class="version-card art-table-card" shadow="never">
      <div id="art-table-header" class="table-header">
        <ElTabs v-model="activeStatusTab" class="status-tabs" @tab-change="handleStatusTabChange">
          <ElTabPane
            v-for="tab in statusTabs"
            :key="tab.value"
            :name="tab.value"
            :label="`${tab.label} (${tab.count})`"
          />
        </ElTabs>

        <div class="toolbar">
          <div class="filters">
            <ElInput
              v-model="searchForm.keyword"
              clearable
              :placeholder="uiText('搜索版本号、文件名或更新说明')"
              class="keyword-input"
              @keyup.enter="applySearch"
            >
              <template #prefix><ArtSvgIcon icon="ri:search-line" /></template>
            </ElInput>
            <ElButton type="primary" @click="applySearch">{{ uiText('查询') }}</ElButton>
            <ElButton @click="resetSearch">{{ uiText('重置') }}</ElButton>
          </div>
          <ElButton @click="refreshData()"
            ><ArtSvgIcon icon="ri:refresh-line" />{{ uiText('刷新') }}</ElButton
          >
        </div>
      </div>

      <ArtTable
        :loading="loading"
        :data="pagedRecords"
        :columns="columns"
        :pagination="pagination"
        :stripe="false"
        @pagination:size-change="handleSizeChange"
        @pagination:current-change="handleCurrentChange"
      />
    </ElCard>

    <ElDialog
      v-model="createDialogVisible"
      :title="editingRecord ? uiText('编辑未发布版本') : uiText('上传软件版本')"
      width="680px"
      align-center
      :close-on-click-modal="false"
      @closed="resetCreateForm"
    >
      <ElForm ref="formRef" :model="form" :rules="formRules" label-width="96px">
        <ElFormItem :label="uiText('版本号')" prop="version">
          <ElInput v-model="form.version" :placeholder="uiText('如 0.0.1')" maxlength="40" />
        </ElFormItem>
        <ElFormItem :label="uiText('版本文件')" prop="fileName">
          <div class="package-editor">
            <div v-if="editingRecord" class="current-package">
              <ArtSvgIcon icon="ri:file-download-line" class="current-package-icon" />
              <div class="current-package-info">
                <span>{{ uiText('当前安装包') }}</span>
                <strong :title="editingRecord.fileName">{{ editingRecord.fileName }}</strong>
                <small>{{ formatFileSize(editingRecord.fileSize) }}</small>
              </div>
              <ElTag type="info" effect="plain">{{ uiText('已上传') }}</ElTag>
            </div>
            <ElUpload
              v-model:file-list="uploadFiles"
              drag
              :auto-upload="false"
              :limit="1"
              accept=".exe"
              :on-change="handleFileChange"
              :on-remove="handleFileRemove"
              class="version-uploader"
            >
              <ArtSvgIcon icon="ri:upload-cloud-2-line" class="upload-icon" />
              <div class="el-upload__text">
                {{
                  editingRecord ? uiText('拖放新安装包到这里，或') : uiText('拖放文件到这里，或')
                }}
                <em>{{ uiText('点击选择') }}</em>
              </div>
              <template #tip>
                <div class="el-upload__tip">
                  {{
                    editingRecord
                      ? uiText('选择新文件后，保存修改将替换当前安装包；不选择则保留原安装包')
                      : uiText('只需上传一个 EXE 安装包，系统自动校验并提取升级程序，最大 2 GB')
                  }}
                </div>
              </template>
            </ElUpload>
          </div>
        </ElFormItem>
        <ElFormItem :label="uiText('更新说明')" prop="releaseNotes">
          <ElInput
            v-model="form.releaseNotes"
            type="textarea"
            :rows="4"
            maxlength="500"
            show-word-limit
            :placeholder="uiText('说明本次新增功能、修复问题及升级注意事项')"
          />
        </ElFormItem>
      </ElForm>
      <ElAlert
        :title="
          uiText(
            '只上传一个 EXE。系统将校验内置清单、提取升级程序并计算 SHA-512；成功后生成草稿，不会立即下发。'
          )
        "
        type="info"
        :closable="false"
        show-icon
      />
      <template #footer>
        <ElButton @click="createDialogVisible = false">{{ uiText('取消') }}</ElButton>
        <ElButton type="primary" :loading="savingDraft" @click="submitDraft">
          {{
            savingDraft
              ? uiText('正在上传并校验…')
              : editingRecord
                ? uiText('保存修改')
                : uiText('保存草稿')
          }}
        </ElButton>
      </template>
    </ElDialog>

    <ElDialog
      v-model="publishDialogVisible"
      :title="uiText('发布版本 {0}', currentRecord?.version ?? '')"
      width="680px"
      align-center
      :close-on-click-modal="false"
    >
      <ElForm :model="publishForm" label-width="106px">
        <ElFormItem :label="uiText('关联学校')" required>
          <ElSelect
            v-model="publishForm.schoolIds"
            @change="handleSchoolSelection"
            multiple
            collapse-tags
            collapse-tags-tooltip
            class="w-full"
            :placeholder="uiText('请选择关联学校')"
            :loading="targetsLoading"
            :disabled="targetsLoading || targetsFailed"
          >
            <ElOption :label="uiText('全部')" :value="0" />
            <ElOption
              v-for="school in publishSchools"
              :key="school.id"
              :label="uiText('{0}（{1} 台）', school.name, schoolDeviceCount(school.id))"
              :value="school.id"
            />
          </ElSelect>
        </ElFormItem>
        <ElButton v-if="targetsFailed" link type="primary" @click="loadPublishTargets">{{
          uiText('学校及设备加载失败，点击重试')
        }}</ElButton>
        <ElFormItem :label="uiText('灰度比例')">
          <div class="rollout-field">
            <ElSlider v-model="publishForm.rolloutPercentage" :step="10" :min="10" show-stops />
            <span>{{ publishForm.rolloutPercentage }}%</span>
          </div>
        </ElFormItem>
        <ElFormItem :label="uiText('执行方式')">
          <ElRadioGroup v-model="publishForm.scheduleMode">
            <ElRadio value="immediate">{{ uiText('立即下发') }}</ElRadio>
            <ElRadio value="scheduled">{{ uiText('定时下发') }}</ElRadio>
          </ElRadioGroup>
        </ElFormItem>
        <ElFormItem
          v-if="publishForm.scheduleMode === 'scheduled'"
          :label="uiText('执行时间')"
          required
        >
          <div class="schedule-field">
            <div class="schedule-inputs">
              <ElDatePicker
                v-model="publishForm.scheduledDate"
                type="date"
                format="YYYY-MM-DD"
                :placeholder="uiText('选择日期')"
                :editable="false"
                :disabled-date="disabledScheduleDate"
                @change="handleScheduledDateChange"
              />
              <div class="schedule-time-parts">
                <div class="schedule-time-part">
                  <ElSelect
                    v-model="publishForm.scheduledHour"
                    :placeholder="uiText('小时')"
                    :disabled="!publishForm.scheduledDate"
                    @change="handleScheduledHourChange"
                  >
                    <ElOption
                      v-for="hour in scheduleHours"
                      :key="hour"
                      :label="padTimePart(hour)"
                      :value="hour"
                      :disabled="isScheduleHourDisabled(hour)"
                    />
                  </ElSelect>
                  <span>{{ uiText('时') }}</span>
                </div>
                <div class="schedule-time-part">
                  <ElSelect
                    v-model="publishForm.scheduledMinute"
                    :placeholder="uiText('分钟')"
                    :disabled="
                      !publishForm.scheduledDate || publishForm.scheduledHour === undefined
                    "
                  >
                    <ElOption
                      v-for="minute in scheduleMinutes"
                      :key="minute"
                      :label="padTimePart(minute)"
                      :value="minute"
                      :disabled="isScheduleMinuteDisabled(minute)"
                    />
                  </ElSelect>
                  <span>{{ uiText('分') }}</span>
                </div>
              </div>
            </div>
            <span class="field-help">{{ uiText('仅可选择未来时间，分钟以 5 分钟为间隔') }}</span>
          </div>
        </ElFormItem>
      </ElForm>
      <ElAlert
        :title="
          estimatedDeviceCount
            ? uiText('预计覆盖 {0} 台设备；离线设备将在恢复连接后接收任务。', estimatedDeviceCount)
            : uiText('当前没有可更新设备，本次将仅发布版本；有设备注册后可再新建更新任务。')
        "
        type="info"
        :closable="false"
        show-icon
      />
      <template #footer>
        <ElButton @click="publishDialogVisible = false">{{ uiText('取消') }}</ElButton>
        <ElButton
          type="primary"
          :loading="publishing"
          :disabled="targetsLoading || targetsFailed"
          @click="submitPublish"
          >{{ uiText('确认发布') }}</ElButton
        >
      </template>
    </ElDialog>

    <ElDrawer v-model="detailVisible" :title="uiText('版本详情')" size="min(560px, 100vw)">
      <template v-if="currentRecord">
        <div class="detail-version">
          <div class="package-icon">
            <ArtSvgIcon icon="ri:windows-line" />
          </div>
          <div>
            <h2>{{ currentRecord.version }}</h2>
            <p>{{ currentRecord.fileName }}</p>
          </div>
          <ElTag :type="statusConfig[currentRecord.status].type">
            {{ statusConfig[currentRecord.status].label }}
          </ElTag>
        </div>

        <ElDescriptions :column="1" border class="detail-descriptions">
          <ElDescriptionsItem :label="uiText('文件大小')">{{
            formatFileSize(currentRecord.fileSize)
          }}</ElDescriptionsItem>
          <ElDescriptionsItem :label="uiText('文件校验')">{{
            currentRecord.checksum
          }}</ElDescriptionsItem>
          <ElDescriptionsItem :label="uiText('创建人')">{{
            currentRecord.createdBy
          }}</ElDescriptionsItem>
          <ElDescriptionsItem :label="uiText('创建时间')">{{
            formatDateTime(currentRecord.createdAt)
          }}</ElDescriptionsItem>
          <ElDescriptionsItem :label="uiText('发布时间')">{{
            currentRecord.publishedAt ? formatDateTime(currentRecord.publishedAt) : '-'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem :label="uiText('关联学校')">{{
            currentDetailTask?.targetGroups.join('、') || uiText('尚未设置')
          }}</ElDescriptionsItem>
          <ElDescriptionsItem :label="uiText('更新策略')">{{
            currentDetailTask ? uiText('{0}% 灰度', currentDetailTask.rolloutPercentage) : '-'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem v-if="currentDetailTask?.scheduledAt" :label="uiText('计划执行')">{{
            formatDateTime(currentDetailTask.scheduledAt)
          }}</ElDescriptionsItem>
        </ElDescriptions>

        <section class="detail-section">
          <h3>{{ uiText('更新说明') }}</h3>
          <p>{{ currentRecord.releaseNotes }}</p>
          <ElButton
            tag="a"
            type="primary"
            :href="getVersionDownloadUrl(currentRecord.id)"
            target="_blank"
            rel="noopener"
            >{{ uiText('下载此版本') }}</ElButton
          >
        </section>

        <section v-if="currentDetailTask?.deviceResults.length" class="detail-section">
          <div class="section-heading">
            <h3>{{ uiText('设备更新进度') }}</h3>
            <strong>{{ formatUpgradeProgress(currentDetailTask) }}</strong>
          </div>
          <div class="progress-summary">
            <span
              ><i class="dot success"></i
              >{{ uiText('已完成 {0}', taskInstalledCount(currentDetailTask)) }}</span
            >
            <span
              ><i class="dot waiting"></i
              >{{ uiText('待更新 {0}', taskPendingCount(currentDetailTask)) }}</span
            >
            <span
              ><i class="dot failed"></i
              >{{ uiText('失败 {0}', taskFailedCount(currentDetailTask)) }}</span
            >
          </div>
          <ElTable :data="currentDetailTask.deviceResults" size="small" class="device-result-table">
            <ElTableColumn :label="uiText('设备')" min-width="180">
              <template #default="{ row }">
                <div>{{
                  getDevice(row.deviceId)?.deviceName || uiText('设备 {0}', row.deviceId)
                }}</div>
                <small>{{ getDevice(row.deviceId)?.deviceCode || '-' }}</small>
              </template>
            </ElTableColumn>
            <ElTableColumn :label="uiText('上次任务状态')" width="112">
              <template #default="{ row }">
                <ElTag
                  :type="deviceStatusConfig[row.status as DeviceUpdateStatus].type"
                  size="small"
                >
                  {{ deviceStatusConfig[row.status as DeviceUpdateStatus].label }}
                </ElTag>
              </template>
            </ElTableColumn>
            <ElTableColumn :label="uiText('状态更新时间')" min-width="150">
              <template #default="{ row }">{{ formatDateTime(row.updatedAt) }}</template>
            </ElTableColumn>
            <ElTableColumn prop="errorMessage" :label="uiText('结果说明')" min-width="150">
              <template #default="{ row }">{{
                row.errorMessage ||
                (row.status === 'downloading' ? uiText('已上报开始下载，等待安装结果') : '-')
              }}</template>
            </ElTableColumn>
            <ElTableColumn :label="uiText('操作')" width="70" fixed="right">
              <template #default="{ row }">
                <ElButton
                  v-if="
                    row.status === 'failed' &&
                    currentRecord.status !== 'archived' &&
                    ['releasing', 'partial_failed'].includes(currentDetailTask.status)
                  "
                  link
                  type="primary"
                  @click="handleRetryDevice(row.deviceId)"
                >
                  {{ uiText('重试') }}
                </ElButton>
              </template>
            </ElTableColumn>
          </ElTable>
        </section>

        <section v-if="currentVersionTasks.length" class="detail-section">
          <h3>{{ uiText('发布任务记录') }}</h3>
          <div v-for="task in currentVersionTasks" :key="task.id" class="task-history-item">
            <div>
              <strong>#{{ task.id }} · {{ task.targetGroups.join('、') }}</strong>
              <p>{{
                uiText('{0} · {1}% 灰度', formatDateTime(task.createdAt), task.rolloutPercentage)
              }}</p>
            </div>
            <ElTag :type="taskStatusConfig[task.status].type" size="small">
              {{ taskStatusConfig[task.status].label }}
            </ElTag>
          </div>
        </section>
      </template>
    </ElDrawer>
  </div>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import axios from 'axios'
  import { compareVersions, isValidInstallerSize } from './version-utils'
  import {
    ElButton,
    ElMessage,
    ElMessageBox,
    ElTag,
    type FormInstance,
    type FormRules,
    type TagProps,
    type UploadFile,
    type UploadUserFile
  } from 'element-plus'
  import { apiServerRequest } from '@/api/auth'
  import { formatDateTime } from '@/utils/date'
  import { useTableColumns } from '@/hooks/core/useTableColumns'
  import { type Device } from '../shared/device-store'
  import {
    addVersionDraft,
    archiveVersion,
    cancelReleaseTask,
    createReleaseTask,
    deleteVersionDraft,
    getLatestTask,
    getVersionDownloadUrl,
    getVersionTasks,
    loadVersionDetail,
    loadVersions,
    pauseReleaseTask,
    releaseTasks,
    resumeReleaseTask,
    retryDeviceUpdate,
    updateVersionDraft,
    versionRecords,
    type DeviceUpdateStatus,
    type ReleaseTask,
    type ReleaseTaskStatus,
    type VersionRecord,
    type VersionStatus
  } from './version-store'

  defineOptions({ name: 'DeviceVersion' })

  const statusConfig: Record<VersionStatus, { label: string; type: TagProps['type'] }> = {
    draft: { label: uiText('草稿'), type: 'info' },
    scheduled: { label: uiText('定时发布'), type: 'warning' },
    releasing: { label: uiText('发布中'), type: 'warning' },
    paused: { label: uiText('已暂停'), type: 'warning' },
    published: { label: uiText('已发布'), type: 'success' },
    partial_failed: { label: uiText('部分失败'), type: 'danger' },
    archived: { label: uiText('已归档'), type: 'info' }
  }
  const taskStatusConfig: Record<ReleaseTaskStatus, { label: string; type: TagProps['type'] }> = {
    scheduled: { label: uiText('待执行'), type: 'warning' },
    releasing: { label: uiText('执行中'), type: 'warning' },
    paused: { label: uiText('已暂停'), type: 'warning' },
    completed: { label: uiText('已完成'), type: 'success' },
    partial_failed: { label: uiText('部分失败'), type: 'danger' },
    cancelled: { label: uiText('已取消'), type: 'info' }
  }
  const deviceStatusConfig: Record<DeviceUpdateStatus, { label: string; type: TagProps['type'] }> =
    {
      pending: { label: uiText('等待更新'), type: 'info' },
      downloading: { label: uiText('下载中'), type: 'warning' },
      installed: { label: uiText('已完成'), type: 'success' },
      failed: { label: uiText('失败'), type: 'danger' }
    }
  type StatusTab = 'unpublished' | 'published' | 'archived'

  const activeStatusTab = ref<StatusTab>('published')
  const searchForm = reactive({ keyword: '' })
  const appliedSearch = reactive({ keyword: '' })
  const pagination = reactive({ current: 1, size: 10, total: 0 })
  const loading = ref(false)
  const savingDraft = ref(false)
  const publishing = ref(false)
  const createDialogVisible = ref(false)
  const editingRecord = ref<VersionRecord>()
  const publishDialogVisible = ref(false)
  const detailVisible = ref(false)
  const currentRecord = ref<VersionRecord>()
  const currentDetailTask = computed(() =>
    currentRecord.value ? getLatestTask(currentRecord.value.id) : undefined
  )
  const currentVersionTasks = computed(() =>
    currentRecord.value ? getVersionTasks(currentRecord.value.id) : []
  )
  const formRef = ref<FormInstance>()
  const uploadFiles = ref<UploadUserFile[]>([])
  const createEmptyForm = () => ({
    version: '',
    fileName: '',
    fileSize: 0,
    releaseNotes: ''
  })
  const form = reactive(createEmptyForm())
  const publishForm = reactive({
    schoolIds: [0] as number[],
    rolloutPercentage: 100,
    scheduleMode: 'immediate' as 'immediate' | 'scheduled',
    scheduledDate: undefined as Date | undefined,
    scheduledHour: undefined as number | undefined,
    scheduledMinute: undefined as number | undefined
  })
  const scheduleHours = Array.from({ length: 24 }, (_, hour) => hour)
  const scheduleMinutes = Array.from({ length: 12 }, (_, index) => index * 5)
  const padTimePart = (value: number) => String(value).padStart(2, '0')

  const isSameLocalDay = (left: Date, right: Date) =>
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()

  function disabledScheduleDate(date: Date) {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    return date.getTime() < today.getTime()
  }

  const getEarliestScheduledAt = () => {
    const now = new Date()
    now.setSeconds(0, 0)
    now.setMinutes(Math.floor(now.getMinutes() / 5) * 5 + 5)
    return now
  }

  function isScheduleHourDisabled(hour: number) {
    if (!publishForm.scheduledDate || !isSameLocalDay(publishForm.scheduledDate, new Date()))
      return false
    const earliest = getEarliestScheduledAt()
    return !isSameLocalDay(publishForm.scheduledDate, earliest) || hour < earliest.getHours()
  }

  function isScheduleMinuteDisabled(minute: number) {
    if (
      !publishForm.scheduledDate ||
      publishForm.scheduledHour === undefined ||
      !isSameLocalDay(publishForm.scheduledDate, new Date())
    )
      return false
    const earliest = getEarliestScheduledAt()
    if (!isSameLocalDay(publishForm.scheduledDate, earliest)) return true
    if (publishForm.scheduledHour < earliest.getHours()) return true
    return publishForm.scheduledHour === earliest.getHours() && minute < earliest.getMinutes()
  }

  function getScheduledAt() {
    if (
      !publishForm.scheduledDate ||
      publishForm.scheduledHour === undefined ||
      publishForm.scheduledMinute === undefined
    )
      return undefined
    const scheduledAt = new Date(publishForm.scheduledDate)
    scheduledAt.setHours(publishForm.scheduledHour, publishForm.scheduledMinute, 0, 0)
    return scheduledAt
  }

  function handleScheduledDateChange(value: Date | null) {
    publishForm.scheduledDate = value ?? undefined
    if (
      publishForm.scheduledHour !== undefined &&
      isScheduleHourDisabled(publishForm.scheduledHour)
    ) {
      publishForm.scheduledHour = undefined
      publishForm.scheduledMinute = undefined
    } else if (
      publishForm.scheduledMinute !== undefined &&
      isScheduleMinuteDisabled(publishForm.scheduledMinute)
    ) {
      publishForm.scheduledMinute = undefined
    }
  }

  function handleScheduledHourChange() {
    if (
      publishForm.scheduledMinute !== undefined &&
      isScheduleMinuteDisabled(publishForm.scheduledMinute)
    )
      publishForm.scheduledMinute = undefined
  }

  const formRules: FormRules = {
    version: [
      { required: true, message: uiText('请输入版本号'), trigger: 'blur' },
      {
        pattern:
          /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/,
        message: uiText('请输入软件版本号，例如 1.2.3 或 1.2.3-beta.1'),
        trigger: 'blur'
      }
    ],
    fileName: [{ required: true, message: uiText('请选择版本文件'), trigger: 'change' }],
    releaseNotes: [{ required: true, message: uiText('请填写更新说明'), trigger: 'blur' }]
  }

  const publishSchools = ref<Array<{ id: number; name: string }>>([])
  const publishTargets = ref<Device[]>([])
  const targetsLoading = ref(false)
  const targetsFailed = ref(false)
  let previousSchoolIds = [0]
  const handleSchoolSelection = (ids: number[]) => {
    if (ids.includes(0) && ids.length > 1)
      publishForm.schoolIds = previousSchoolIds.includes(0) ? ids.filter((id) => id !== 0) : [0]
    previousSchoolIds = [...publishForm.schoolIds]
  }
  const loadPublishTargets = async () => {
    targetsLoading.value = true
    targetsFailed.value = false
    try {
      const { data } = await apiServerRequest.get<{
        schools: typeof publishSchools.value
        devices: Device[]
      }>('/ota/release-targets', { timeout: 15000 })
      publishSchools.value = data.schools
      publishTargets.value = data.devices
    } catch (error) {
      targetsFailed.value = true
      publishTargets.value = []
      showRequestError(error)
    } finally {
      targetsLoading.value = false
    }
  }
  const schoolDeviceCount = (id: number) =>
    publishTargets.value.filter((d) => d.schoolId === id).length
  const selectedTargetDevices = computed(() => {
    const candidates = publishTargets.value
      .filter(
        (d) => publishForm.schoolIds.includes(0) || publishForm.schoolIds.includes(d.schoolId ?? -1)
      )
      .sort((a, b) => a.id - b.id)
    return candidates.slice(0, Math.ceil((candidates.length * publishForm.rolloutPercentage) / 100))
  })
  const latestSoftware = computed(
    () =>
      versionRecords.value
        .filter((item) => item.publishedAt && item.status !== 'archived')
        .sort((a, b) => compareVersions(b.version, a.version))[0]
  )
  const pendingDevices = computed(() => {
    const task = latestSoftware.value ? getLatestTask(latestSoftware.value.id) : undefined
    return task ? taskPendingCount(task) : 0
  })
  const completedTotal = computed(() =>
    releaseTasks.value.reduce((total, task) => total + taskInstalledCount(task), 0)
  )
  const deploymentTotal = computed(() =>
    releaseTasks.value
      .filter((task) => task.status !== 'cancelled')
      .reduce((total, task) => total + task.deviceResults.length, 0)
  )
  const successRate = computed(() =>
    deploymentTotal.value ? Math.round((completedTotal.value / deploymentTotal.value) * 100) : 100
  )
  const statsCards = computed(() => [
    {
      label: uiText('最新软件版本'),
      value: `v${latestSoftware.value?.version ?? '-'}`,
      icon: 'ri:windows-line',
      iconStyle: 'bg-theme'
    },
    {
      label: uiText('纳管设备'),
      value: `${publishTargets.value.length} 台`,
      icon: 'ri:computer-line',
      iconStyle: 'bg-secondary'
    },
    {
      label: uiText('待更新设备'),
      value: `${pendingDevices.value} 台`,
      icon: 'ri:download-cloud-2-line',
      iconStyle: 'bg-warning'
    },
    {
      label: uiText('累计更新成功率'),
      value: `${successRate.value}%`,
      icon: 'ri:checkbox-circle-line',
      iconStyle: 'bg-success'
    }
  ])

  const statusTabs = computed(() => [
    {
      label: uiText('未发布'),
      value: 'unpublished' as const,
      count: versionRecords.value.filter((item) => ['draft', 'scheduled'].includes(item.status))
        .length
    },
    {
      label: uiText('已发布'),
      value: 'published' as const,
      count: versionRecords.value.filter((item) =>
        ['releasing', 'paused', 'published', 'partial_failed'].includes(item.status)
      ).length
    },
    {
      label: uiText('归档'),
      value: 'archived' as const,
      count: versionRecords.value.filter((item) => item.status === 'archived').length
    }
  ])

  const filteredRecords = computed(() => {
    const keyword = appliedSearch.keyword.trim().toLowerCase()
    return versionRecords.value.filter((item) => {
      const matchesStatus =
        activeStatusTab.value === 'unpublished'
          ? item.status === 'draft' || item.status === 'scheduled'
          : activeStatusTab.value === 'published'
            ? ['releasing', 'paused', 'published', 'partial_failed'].includes(item.status)
            : item.status === 'archived'
      const matchesKeyword =
        !keyword ||
        `${item.version} ${item.fileName} ${item.releaseNotes}`.toLowerCase().includes(keyword)
      return matchesStatus && matchesKeyword
    })
  })
  const pagedRecords = computed(() => {
    const start = (pagination.current - 1) * pagination.size
    return filteredRecords.value.slice(start, start + pagination.size)
  })
  watch(
    filteredRecords,
    (rows) => {
      pagination.total = rows.length
      const maxPage = Math.max(1, Math.ceil(rows.length / pagination.size))
      if (pagination.current > maxPage) pagination.current = maxPage
    },
    { immediate: true }
  )
  const { columns } = useTableColumns<VersionRecord>(() => [
    { type: 'globalIndex', label: uiText('序号'), width: 70, fixed: 'left' },
    {
      prop: 'version',
      label: uiText('版本号'),
      minWidth: 150,
      fixed: 'left',
      formatter: (row) =>
        h('div', { class: 'version-cell' }, [
          h('strong', {}, `v${row.version}`),
          row.id === latestSoftware.value?.id
            ? h(ElTag, { size: 'small', type: 'success', effect: 'plain' }, () => uiText('当前'))
            : null
        ])
    },
    {
      prop: 'fileName',
      label: uiText('版本文件'),
      minWidth: 270,
      showOverflowTooltip: true,
      formatter: (row) =>
        h('div', { class: 'file-cell' }, [
          h('span', {}, row.fileName),
          h('small', {}, formatFileSize(row.fileSize))
        ])
    },
    {
      prop: 'releaseNotes',
      label: uiText('更新说明'),
      minWidth: 260,
      showOverflowTooltip: true
    },
    {
      prop: 'targetGroups',
      label: uiText('关联学校'),
      minWidth: 180,
      showOverflowTooltip: true,
      formatter: (row) => row.targetGroups?.join('、') || '-'
    },
    {
      prop: 'status',
      label: uiText('发布状态'),
      minWidth: 210,
      formatter: (row) => {
        const scheduledAt = getLatestTask(row.id)?.scheduledAt
        return h('div', { class: 'file-cell' }, [
          h('div', {}, [
            h(ElTag, { type: statusConfig[row.status].type }, () => statusConfig[row.status].label)
          ]),
          row.status === 'scheduled'
            ? h('small', {}, uiText('发布时间：{0}', formatDateTime(scheduledAt, '待确认')))
            : null
        ])
      }
    },
    {
      prop: 'progress',
      label: uiText('升级进度'),
      minWidth: 190,
      formatter: (row) => {
        const task = getLatestTask(row.id)
        return task?.deviceResults.length
          ? h('span', { class: 'upgrade-progress-text' }, formatUpgradeProgress(task))
          : h('span', { class: 'text-g-400' }, uiText('尚未发布'))
      }
    },
    { prop: 'createdBy', label: uiText('创建人'), width: 110 },
    {
      prop: 'createdAt',
      label: uiText('创建时间'),
      width: 180,
      sortable: true,
      formatter: (row) => formatDateTime(row.createdAt)
    },
    {
      prop: 'operation',
      label: uiText('操作'),
      width: 300,
      fixed: 'right',
      disabled: true,
      formatter: (row) =>
        h('div', { class: 'table-actions' }, [
          h(
            ElButton,
            {
              tag: 'a',
              link: true,
              type: 'primary',
              href: getVersionDownloadUrl(row.id),
              target: '_blank',
              rel: 'noopener'
            },
            () => uiText('下载')
          ),
          h(ElButton, { link: true, type: 'primary', onClick: () => openDetail(row) }, () =>
            uiText('详情')
          ),
          ['draft', 'published', 'partial_failed'].includes(row.status)
            ? h(
                ElButton,
                { link: true, type: 'primary', onClick: () => openPublishDialog(row) },
                () => (row.status === 'draft' ? uiText('发布') : uiText('新建任务'))
              )
            : null,
          row.status === 'releasing'
            ? h(ElButton, { link: true, type: 'warning', onClick: () => handlePause(row) }, () =>
                uiText('暂停')
              )
            : null,
          row.status === 'paused'
            ? h(ElButton, { link: true, type: 'primary', onClick: () => handleResume(row) }, () =>
                uiText('继续')
              )
            : null,
          ['scheduled', 'paused'].includes(row.status)
            ? h(
                ElButton,
                { link: true, type: 'danger', onClick: () => handleCancelTask(row) },
                () => uiText('取消任务')
              )
            : null,
          ['published', 'partial_failed'].includes(row.status)
            ? h(ElButton, { link: true, type: 'danger', onClick: () => handleArchive(row) }, () =>
                uiText('归档')
              )
            : null,
          row.status === 'draft'
            ? h(ElButton, { link: true, type: 'primary', onClick: () => openEditDialog(row) }, () =>
                uiText('编辑')
              )
            : null,
          row.status === 'draft'
            ? h(
                ElButton,
                { link: true, type: 'danger', onClick: () => handleDeleteDraft(row) },
                () => uiText('删除')
              )
            : null
        ])
    }
  ])

  const estimatedDeviceCount = computed(() => selectedTargetDevices.value.length)
  function formatFileSize(bytes: number) {
    if (bytes >= 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  }

  function taskInstalledCount(task: ReleaseTask) {
    return task.deviceResults.filter((item) => item.status === 'installed').length
  }

  function taskFailedCount(task: ReleaseTask) {
    return task.deviceResults.filter((item) => item.status === 'failed').length
  }

  function taskPendingCount(task: ReleaseTask) {
    return task.deviceResults.filter((item) => ['pending', 'downloading'].includes(item.status))
      .length
  }

  function formatUpgradeProgress(task: ReleaseTask) {
    const total = task.deviceResults.length
    const installed = taskInstalledCount(task)
    const percentage = total ? Math.round((installed / total) * 100) : 0
    return uiText('{0}% / {1}/{2} 台', percentage, installed, total)
  }

  function getDevice(deviceId: number): Device | undefined {
    return publishTargets.value.find((device) => device.id === deviceId)
  }

  function applySearch() {
    Object.assign(appliedSearch, searchForm)
    pagination.current = 1
  }

  function resetSearch() {
    searchForm.keyword = ''
    applySearch()
  }

  function handleStatusTabChange() {
    pagination.current = 1
  }

  async function refreshData(showMessage = true) {
    loading.value = true
    try {
      await loadPublishTargets()
      await loadVersions()
      applySearch()
      if (showMessage) ElMessage.success(uiText('版本数据已刷新'))
    } catch (error) {
      showRequestError(error)
    } finally {
      loading.value = false
    }
  }

  function handleSizeChange(size: number) {
    pagination.size = size
    pagination.current = 1
  }

  function handleCurrentChange(current: number) {
    pagination.current = current
  }

  function openCreateDialog() {
    editingRecord.value = undefined
    Object.assign(form, createEmptyForm())
    uploadFiles.value = []
    createDialogVisible.value = true
    nextTick(() => formRef.value?.clearValidate())
  }

  function resetCreateForm() {
    editingRecord.value = undefined
    Object.assign(form, createEmptyForm())
    uploadFiles.value = []
    formRef.value?.clearValidate()
  }

  function openEditDialog(row: VersionRecord) {
    editingRecord.value = row
    Object.assign(form, {
      version: row.version,
      fileName: row.fileName,
      fileSize: row.fileSize,
      releaseNotes: row.releaseNotes
    })
    uploadFiles.value = []
    createDialogVisible.value = true
    nextTick(() => formRef.value?.clearValidate())
  }

  function handleFileChange(uploadFile: UploadFile) {
    const file = uploadFile.raw
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.exe')) {
      ElMessage.warning(uiText('请选择当前打包流程生成的 EXE 软件安装包'))
      uploadFiles.value = []
      Object.assign(form, { fileName: '', fileSize: 0 })
      return
    }
    if (!isValidInstallerSize(file.size)) {
      ElMessage.warning(uiText('软件安装包不能为空且不能超过 2 GB'))
      uploadFiles.value = []
      Object.assign(form, { fileName: '', fileSize: 0 })
      return
    }
    Object.assign(form, { fileName: file.name, fileSize: file.size })
    formRef.value?.validateField('fileName')
  }

  function handleFileRemove() {
    Object.assign(
      form,
      editingRecord.value
        ? { fileName: editingRecord.value.fileName, fileSize: editingRecord.value.fileSize }
        : { fileName: '', fileSize: 0 }
    )
  }

  async function submitDraft() {
    if (savingDraft.value || !formRef.value) return
    savingDraft.value = true
    try {
      if (!(await formRef.value.validate().catch(() => false))) return
      const duplicated = versionRecords.value.some(
        (item) =>
          item.id !== editingRecord.value?.id &&
          item.version.toLowerCase() === form.version.trim().toLowerCase()
      )
      if (duplicated) return void ElMessage.warning(uiText('该版本号已存在'))
      const file = uploadFiles.value[0]?.raw
      if (!editingRecord.value && !file) return void ElMessage.warning(uiText('请选择版本文件'))
      const draft = {
        version: form.version.trim(),
        releaseNotes: form.releaseNotes.trim(),
        file
      }
      if (editingRecord.value) await updateVersionDraft(editingRecord.value.id, draft)
      else await addVersionDraft(draft)
      createDialogVisible.value = false
      activeStatusTab.value = 'unpublished'
      resetSearch()
      ElMessage.success(editingRecord.value ? uiText('版本草稿已更新') : uiText('版本草稿已保存'))
    } catch (error) {
      showRequestError(error)
    } finally {
      savingDraft.value = false
    }
  }

  function openPublishDialog(row: VersionRecord) {
    currentRecord.value = row
    Object.assign(publishForm, {
      schoolIds: [0],
      rolloutPercentage: 100,
      scheduleMode: 'immediate',
      scheduledDate: undefined,
      scheduledHour: undefined,
      scheduledMinute: undefined
    })
    previousSchoolIds = [0]
    void loadPublishTargets()
    publishDialogVisible.value = true
  }

  async function submitPublish() {
    if (publishing.value || targetsLoading.value || targetsFailed.value || !currentRecord.value)
      return
    if (!publishForm.schoolIds.length) return void ElMessage.warning(uiText('请选择关联学校或全部'))
    const scheduledAt = getScheduledAt()
    if (publishForm.scheduleMode === 'scheduled') {
      if (!scheduledAt) return void ElMessage.warning(uiText('请选择完整的定时下发日期和时间'))
      if (scheduledAt.getTime() <= Date.now())
        return void ElMessage.warning(uiText('定时下发时间必须晚于当前时间'))
      if (scheduledAt.getMinutes() % 5 !== 0)
        return void ElMessage.warning(uiText('定时下发时间须按 5 分钟间隔选择，秒数固定为 00'))
    }
    publishing.value = true
    try {
      await createReleaseTask(currentRecord.value.id, {
        allSchools: publishForm.schoolIds.includes(0),
        schoolIds: publishForm.schoolIds.filter((id) => id !== 0),
        rolloutPercentage: publishForm.rolloutPercentage,
        scheduledAt:
          publishForm.scheduleMode === 'scheduled' ? scheduledAt?.toISOString() : undefined
      })
      publishDialogVisible.value = false
      activeStatusTab.value = publishForm.scheduleMode === 'scheduled' ? 'unpublished' : 'published'
      ElMessage.success(
        publishForm.scheduleMode === 'scheduled'
          ? uiText('定时更新任务已创建')
          : uiText('更新任务已开始下发')
      )
    } catch (error) {
      showRequestError(error)
    } finally {
      publishing.value = false
    }
  }

  async function openDetail(row: VersionRecord) {
    try {
      currentRecord.value = await loadVersionDetail(row.id)
      detailVisible.value = true
    } catch (error) {
      showRequestError(error)
    }
  }

  async function handlePause(row: VersionRecord) {
    try {
      await pauseReleaseTask(row.id)
      ElMessage.success(uiText('发布任务已暂停，不再向新设备下发'))
    } catch (error) {
      showRequestError(error)
    }
  }

  async function handleResume(row: VersionRecord) {
    try {
      await resumeReleaseTask(row.id)
      ElMessage.success(uiText('发布任务已继续执行'))
    } catch (error) {
      showRequestError(error)
    }
  }

  async function handleRetryDevice(deviceId: number) {
    if (!currentRecord.value) return
    try {
      currentRecord.value = await retryDeviceUpdate(currentRecord.value.id, deviceId)
      ElMessage.success(uiText('已重新加入更新队列'))
    } catch (error) {
      showRequestError(error)
    }
  }

  async function handleCancelTask(row: VersionRecord) {
    try {
      await ElMessageBox.confirm(
        uiText('取消后不会再向未开始更新的设备下发；已经完成更新的设备不会回滚。'),
        uiText('取消版本 {0} 的发布任务', row.version),
        { type: 'warning' }
      )
      await cancelReleaseTask(row.id)
      ElMessage.success(uiText('发布任务已取消'))
    } catch (error) {
      if (error !== 'cancel' && error !== 'close') showRequestError(error)
    }
  }

  async function handleDeleteDraft(row: VersionRecord) {
    try {
      await ElMessageBox.confirm(
        uiText('删除后将无法恢复版本“{0}”的草稿。', row.version),
        uiText('删除草稿'),
        {
          type: 'warning'
        }
      )
      await deleteVersionDraft(row.id)
      ElMessage.success(uiText('版本草稿已删除'))
    } catch (error) {
      if (error !== 'cancel' && error !== 'close') showRequestError(error)
    }
  }

  async function handleArchive(row: VersionRecord) {
    try {
      await ElMessageBox.confirm(
        uiText('归档后版本“{0}”不能再新建发布任务，已安装设备不会回滚。', row.version),
        uiText('归档版本'),
        { type: 'warning' }
      )
      await archiveVersion(row.id)
      activeStatusTab.value = 'archived'
      ElMessage.success(uiText('版本已归档'))
    } catch (error) {
      if (error !== 'cancel' && error !== 'close') showRequestError(error)
    }
  }

  function showRequestError(error: unknown) {
    const message = axios.isAxiosError(error)
      ? String(error.response?.data?.message || error.message)
      : error instanceof Error
        ? error.message
        : uiText('操作失败，请稍后重试')
    ElMessage.error(message)
  }

  let refreshTimer: ReturnType<typeof setInterval> | undefined
  let backgroundRefreshing = false
  function stopBackgroundRefresh() {
    if (refreshTimer) clearInterval(refreshTimer)
    refreshTimer = undefined
  }
  function startBackgroundRefresh() {
    stopBackgroundRefresh()
    refreshTimer = setInterval(async () => {
      if (
        document.hidden ||
        loading.value ||
        backgroundRefreshing ||
        createDialogVisible.value ||
        publishDialogVisible.value
      )
        return
      backgroundRefreshing = true
      try {
        await loadVersions()
        if (detailVisible.value && currentRecord.value) {
          currentRecord.value = await loadVersionDetail(currentRecord.value.id)
        }
      } catch {
        // 后台断线保留已显示数据，手动刷新时再展示具体错误。
      } finally {
        backgroundRefreshing = false
      }
    }, 15_000)
  }
  onMounted(() => {
    void refreshData(false)
    startBackgroundRefresh()
  })
  onActivated(startBackgroundRefresh)
  onDeactivated(stopBackgroundRefresh)
  onBeforeUnmount(stopBackgroundRefresh)
</script>

<style scoped lang="scss">
  .version-page {
    box-sizing: border-box;
    min-height: 0;
    padding-bottom: 20px;
  }

  .page-heading {
    display: flex;
    gap: 24px;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 18px;
  }

  .title-line {
    display: flex;
    gap: 12px;
    align-items: center;
  }

  .page-heading h1 {
    margin: 0;
    font-size: 24px;
    font-weight: 600;
    color: var(--art-text-gray-900);
  }

  .page-heading p {
    margin: 7px 0 0;
    font-size: 14px;
    color: var(--art-text-gray-600);
  }

  .stats-row {
    margin-bottom: 16px;
  }

  .stats-row :deep(.el-col) {
    margin-bottom: 12px;
  }

  .version-card :deep(.el-card__body) {
    min-height: 0;
    padding-top: 6px;
  }

  .toolbar,
  .filters {
    display: flex;
    gap: 10px;
    align-items: center;
  }

  .toolbar {
    justify-content: space-between;
    margin-bottom: 18px;
  }

  .status-tabs :deep(.el-tabs__header) {
    margin-bottom: 14px;
  }

  .keyword-input {
    width: 320px;
  }

  :deep(.version-cell),
  :deep(.file-cell),
  :deep(.table-actions) {
    display: flex;
    align-items: center;
  }

  :deep(.version-cell) {
    gap: 8px;
  }

  :deep(.file-cell) {
    flex-direction: column;
    align-items: flex-start;
  }

  :deep(.file-cell small) {
    margin-top: 3px;
    color: var(--art-text-gray-500);
  }

  :deep(.table-actions) {
    gap: 2px;
  }

  :deep(.upgrade-progress-text) {
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    color: var(--art-text-gray-800);
  }

  .package-editor,
  .version-uploader,
  .version-uploader :deep(.el-upload) {
    width: 100%;
  }

  .current-package {
    display: flex;
    gap: 12px;
    align-items: center;
    padding: 12px 14px;
    margin-bottom: 12px;
    background: var(--el-fill-color-light);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 8px;
  }

  .current-package-icon {
    flex: none;
    font-size: 26px;
    color: var(--theme-color);
  }

  .current-package-info {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    line-height: 1.5;
  }

  .current-package-info span,
  .current-package-info small {
    font-size: 12px;
    color: var(--art-text-gray-500);
  }

  .current-package-info strong {
    overflow: hidden;
    font-weight: 500;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .upload-icon {
    margin-bottom: 8px;
    font-size: 42px;
    color: var(--theme-color);
  }

  .rollout-field {
    display: flex;
    gap: 18px;
    align-items: center;
    width: 100%;
  }

  .rollout-field :deep(.el-slider) {
    flex: 1;
  }

  .rollout-field span {
    width: 42px;
    font-weight: 600;
    text-align: right;
  }

  .schedule-field {
    width: 100%;
  }

  .schedule-inputs {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 12px;
  }

  .schedule-inputs :deep(.el-date-editor),
  .schedule-time-parts,
  .schedule-time-part :deep(.el-select) {
    width: 100%;
  }

  .schedule-time-parts,
  .schedule-time-part {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .schedule-time-part {
    flex: 1;
    min-width: 0;
  }

  .schedule-time-part > span {
    flex: none;
    color: var(--art-text-gray-600);
  }

  .schedule-field .field-help {
    display: block;
    margin: 6px 0 0;
  }

  .field-help {
    margin-left: 12px;
    font-size: 12px;
    color: var(--art-text-gray-500);
  }

  .detail-version {
    display: grid;
    grid-template-columns: 54px minmax(0, 1fr) auto;
    gap: 14px;
    align-items: center;
    padding-bottom: 20px;
  }

  .package-icon {
    display: grid;
    place-items: center;
    width: 54px;
    height: 54px;
    font-size: 27px;
    color: var(--theme-color);
    background: color-mix(in srgb, var(--theme-color) 12%, transparent);
    border-radius: 12px;
  }

  .detail-version h2,
  .detail-version p,
  .detail-section h3,
  .detail-section p {
    margin: 0;
  }

  .detail-version h2 {
    font-size: 20px;
  }

  .detail-version p {
    margin-top: 5px;
    color: var(--art-text-gray-500);
    overflow-wrap: anywhere;
  }

  .detail-descriptions {
    margin-bottom: 24px;
  }

  .detail-descriptions :deep(.el-descriptions__table) {
    width: 100%;
    table-layout: fixed;
  }

  .detail-descriptions :deep(.el-descriptions__label) {
    width: 100px;
    white-space: nowrap;
  }

  .detail-descriptions :deep(.el-descriptions__content) {
    overflow-wrap: anywhere;
  }

  .detail-section {
    padding: 18px;
    margin-top: 16px;
    background: var(--el-fill-color-lighter);
    border-radius: 12px;
  }

  .detail-section h3 {
    margin-bottom: 10px;
    font-size: 15px;
  }

  .detail-section p {
    line-height: 1.7;
    color: var(--art-text-gray-700);
    overflow-wrap: anywhere;
  }

  .section-heading,
  .progress-summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .progress-summary {
    margin-top: 14px;
    font-size: 12px;
    color: var(--art-text-gray-600);
  }

  .device-result-table {
    margin-top: 16px;
  }

  .device-result-table small {
    color: var(--art-text-gray-500);
  }

  .task-history-item {
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
    padding: 12px 0;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  .task-history-item:last-child {
    padding-bottom: 0;
    border-bottom: 0;
  }

  .task-history-item p {
    margin-top: 4px;
    font-size: 12px;
    color: var(--art-text-gray-500);
  }

  .dot {
    display: inline-block;
    width: 7px;
    height: 7px;
    margin-right: 5px;
    border-radius: 50%;
  }

  .dot.success {
    background: var(--art-success);
  }

  .dot.waiting {
    background: var(--art-warning);
  }

  .dot.failed {
    background: var(--art-error);
  }

  @media (width <= 900px) {
    .page-heading,
    .toolbar,
    .filters {
      align-items: stretch;
    }

    .page-heading,
    .toolbar {
      flex-direction: column;
    }

    .filters {
      flex-wrap: wrap;
    }

    .keyword-input {
      width: 100%;
    }
  }
</style>
