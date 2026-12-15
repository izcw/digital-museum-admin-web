<template>
  <div class="usage-settings">
    <section class="scope-form" :aria-label="uiText('使用范围')">
      <h3>{{ uiText('使用范围') }}</h3>
      <ElRadioGroup v-model="kind" class="scope-choices" :aria-label="uiText('使用范围')">
        <ElRadio
          v-for="choice in scopeChoices"
          :key="choice.value"
          :value="choice.value"
          :aria-label="choice.label"
        >
          <ElIcon aria-hidden="true"><component :is="choice.icon" /></ElIcon>
          <span class="choice-copy"
            ><strong>{{ choice.label }}</strong
            ><small>{{ choice.description }}</small></span
          >
        </ElRadio>
      </ElRadioGroup>
      <div v-if="kind !== 'public'" class="scope-targets">
        <div class="target-heading">
          <label :for="targetId">{{
            kind === 'device' ? uiText('可使用的机器') : uiText('可使用的学校')
          }}</label>
          <span
            >{{ uiText('已选') }} {{ selectedCount }}
            {{ kind === 'device' ? uiText('台') : uiText('所') }}</span
          >
        </div>
        <ElSelect
          v-if="kind === 'device'"
          :id="targetId"
          v-model="codes"
          multiple
          filterable
          clearable
          collapse-tags
          collapse-tags-tooltip
          :max-collapse-tags="2"
          allow-create
          default-first-option
          :aria-label="uiText('机器')"
          :loading="loading"
          :placeholder="uiText('搜索机器，或输入设备编号后回车')"
        >
          <ElOption
            v-for="item in devices"
            :key="item.id"
            :value="item.deviceCode"
            :label="item.deviceName + ' · ' + item.deviceCode"
          />
        </ElSelect>
        <ElSelect
          v-else
          :id="targetId"
          v-model="selectedSchools"
          multiple
          filterable
          clearable
          collapse-tags
          collapse-tags-tooltip
          :max-collapse-tags="2"
          value-key="id"
          :aria-label="uiText('学校')"
          :loading="loading"
          :placeholder="uiText('搜索并选择学校')"
          :no-data-text="uiText('暂无可选学校')"
        >
          <ElOption v-for="item in schoolOptions" :key="item.id" :value="item" :label="item.name" />
        </ElSelect>
        <p v-if="error" class="scope-error" role="alert">
          {{ error }}
          <ElButton link type="primary" @click="loadOptions">{{ uiText('重试') }}</ElButton>
        </p>
        <p v-else-if="!selectedCount" class="target-hint">
          {{
            kind === 'device'
              ? uiText('至少选择一台机器后可保存。')
              : uiText('至少选择一所学校后可保存。')
          }}
        </p>
      </div>
      <div v-if="scopeChanged" class="scope-footer">
        <span role="status">{{ uiText('更改未保存') }}</span>
        <div class="scope-actions">
          <ElButton :disabled="savingScope" @click="restoreScope">{{ uiText('取消') }}</ElButton>
          <ElButton
            type="primary"
            :disabled="kind !== 'public' && !selectedCount"
            :loading="savingScope"
            @click="save"
            >{{ uiText('保存使用范围') }}</ElButton
          >
        </div>
      </div>
    </section>
    <section class="default-setting" :aria-label="uiText('首页默认数字人')">
      <h3>{{ uiText('首页默认数字人') }}</h3>
      <div class="default-row">
        <ElAvatar
          :size="44"
          shape="square"
          :src="defaultGuide?.faceCloseup || defaultGuide?.avatar"
        >
          <ElIcon><User /></ElIcon>
        </ElAvatar>
        <strong aria-live="polite">{{ defaultGuide?.name || uiText('尚未设置') }}</strong>
        <span v-if="isDefault" class="default-status"
          ><ElIcon aria-hidden="true"><CircleCheckFilled /></ElIcon>{{ uiText('已设为默认') }}</span
        >
        <ElButton v-else plain type="primary" @click="makeDefault">{{
          uiText('将当前形象设为默认')
        }}</ElButton>
      </div>
    </section>
  </div>
</template>
<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { ElMessage } from 'element-plus'
  import { CircleCheckFilled, Monitor, OfficeBuilding, School, User } from '@element-plus/icons-vue'
  import { useId } from 'vue'
  import { devices, loadDevices } from '@/views/device/shared/device-store'
  import { schools, loadSchoolOptions } from '@/views/school/shared/school-data'
  import {
    guideConfiguration,
    guideUsageScope,
    sceneState,
    setDefaultGuide,
    storageStatus,
    waitForGuideSave,
    type GuideUsageScope
  } from '../../shared/scene-store'

  const props = defineProps<{ guideId: string }>()
  const targetId = useId()
  const scopeChoices = [
    {
      value: 'public',
      label: uiText('公共可选'),
      description: uiText('所有机器均可使用'),
      icon: OfficeBuilding
    },
    {
      value: 'device',
      label: uiText('指定机器'),
      description: uiText('仅所选设备可用'),
      icon: Monitor
    },
    {
      value: 'school',
      label: uiText('指定学校'),
      description: uiText('按学校开放使用'),
      icon: School
    }
  ] as const
  const defaultGuide = computed(() =>
    sceneState.identities.find((guide) => guide.id === sceneState.defaultGuideId)
  )
  const isDefault = computed(() => props.guideId === sceneState.defaultGuideId)
  async function makeDefault() {
    if (isDefault.value) return
    try {
      const { setRuntimeDefault } = await import('../../shared/guide-runtime-publication')
      const id = props.guideId
      const published = await setRuntimeDefault(id)
      setDefaultGuide(id)
      ElMessage.success(
        published
          ? uiText('已设为首页默认数字人')
          : uiText('已保存默认设置，发布此数字人后在设备上生效')
      )
    } catch (err) {
      ElMessage.error(err instanceof Error ? err.message : uiText('设置默认数字人失败'))
    }
  }
  const saved = computed(() => guideUsageScope(props.guideId))
  const kind = ref<GuideUsageScope['kind']>(saved.value.kind)
  const codes = ref<string[]>([])
  const selectedSchools = ref<{ id: string; name: string }[]>([])
  function restoreScope() {
    const scope = saved.value
    kind.value = scope.kind
    codes.value = scope.kind === 'device' ? [...scope.codes] : []
    selectedSchools.value = scope.kind === 'school' ? [...scope.schools] : []
  }
  restoreScope()
  const schoolOptions = computed(() => {
    const choices = schools.map(({ id, name }) => ({ id, name }))
    const ids = new Set(choices.map((s) => s.id))
    const savedSchools = saved.value.kind === 'school' ? saved.value.schools : []
    return [...choices, ...savedSchools.filter((s) => !ids.has(s.id))]
  })
  const loading = ref(false)
  const error = ref('')
  let sequence = 0
  async function loadOptions() {
    const request = ++sequence
    const target = kind.value
    loading.value = target !== 'public'
    error.value = ''
    try {
      if (target === 'school') await loadSchoolOptions()
      if (target === 'device') await loadDevices()
    } catch {
      if (sequence === request)
        error.value =
          target === 'school'
            ? uiText('学校列表加载失败。')
            : uiText('机器列表加载失败，可手动输入设备编号。')
    } finally {
      if (sequence === request) loading.value = false
    }
  }
  watch(kind, loadOptions, { immediate: true })
  const selection = computed<GuideUsageScope>(() => {
    if (kind.value === 'public') return { kind: 'public' }
    if (kind.value === 'device') {
      const values = [...new Set(codes.value.map((code) => code.trim()).filter(Boolean))]
      return { kind: 'device', codes: values }
    }
    return { kind: 'school', schools: selectedSchools.value.map(({ id, name }) => ({ id, name })) }
  })
  const savingScope = ref(false)
  function memberIds(scope: GuideUsageScope) {
    if (scope.kind === 'device') return scope.codes
    if (scope.kind === 'school') return scope.schools.map((school) => school.id)
    return []
  }
  const selectedIds = computed(() => memberIds(selection.value))
  const selectedCount = computed(() => selectedIds.value.length)
  const scopeChanged = computed(() => {
    if (kind.value !== saved.value.kind) return true
    const original = new Set(memberIds(saved.value))
    return (
      original.size !== selectedCount.value || selectedIds.value.some((id) => !original.has(id))
    )
  })
  async function save() {
    if (
      !scopeChanged.value ||
      savingScope.value ||
      (kind.value !== 'public' && !selectedCount.value)
    )
      return
    const config = guideConfiguration(props.guideId)
    const previous = config.usageScope
    const deviceCode = sceneState.guideDeviceCodes[props.guideId]
    savingScope.value = true
    config.usageScope = selection.value
    delete sceneState.guideDeviceCodes[props.guideId]
    await waitForGuideSave()
    savingScope.value = false
    if (storageStatus.failed) {
      if (previous) config.usageScope = previous
      else delete config.usageScope
      if (deviceCode !== undefined) sceneState.guideDeviceCodes[props.guideId] = deviceCode
      ElMessage.error(uiText('使用范围保存失败，请检查服务端连接后重试'))
      return
    }
    ElMessage.success(uiText('使用范围已保存'))
  }
</script>
<style scoped>
  .usage-settings {
    display: grid;
    gap: var(--guide-section-gap);
    min-width: 0;
    margin-top: var(--guide-section-gap);
    container: usage-settings / inline-size;
  }

  .usage-settings h3 {
    margin: 0 0 10px;
    font-size: var(--guide-label-size);
    font-weight: 600;
    line-height: 22px;
    color: var(--el-text-color-primary);
  }

  .scope-choices {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    width: 100%;
  }

  .scope-choices :deep(.el-radio) {
    position: relative;
    box-sizing: border-box;
    display: block;
    width: 100%;
    height: auto;
    padding: 12px;
    margin: 0;
    white-space: normal;
    border: 1px solid var(--el-border-color-light);
    border-radius: var(--guide-card-radius);
  }

  .scope-choices :deep(.el-radio:hover),
  .scope-choices :deep(.el-radio.is-checked) {
    border-color: var(--el-color-primary);
  }

  .scope-choices :deep(.el-radio.is-checked) {
    background: var(--el-color-primary-light-9);
  }

  .scope-choices :deep(.el-radio:has(:focus-visible)) {
    outline: 2px solid var(--el-color-primary);
    outline-offset: 2px;
  }

  .scope-choices :deep(.el-radio__input) {
    position: absolute;
    inset: 13px 12px auto auto;
  }

  .scope-choices :deep(.el-radio__label) {
    display: grid;
    gap: 10px;
    padding: 0;
  }

  .scope-choices .el-icon {
    font-size: 20px;
  }

  .choice-copy {
    display: grid;
    gap: 2px;
    min-width: 0;
    line-height: 1.5;
  }

  .choice-copy strong {
    font-weight: 600;
  }

  .choice-copy small,
  .target-heading span,
  .target-hint,
  .scope-footer > span {
    font-size: 12px;
    font-weight: 400;
    color: var(--el-text-color-secondary);
  }

  .scope-targets {
    display: grid;
    gap: 8px;
    padding: 14px;
    margin-top: 12px;
    background: var(--el-fill-color-extra-light);
    border-radius: var(--guide-card-radius);
  }

  .target-heading,
  .scope-footer,
  .default-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 12px;
    align-items: center;
  }

  .target-heading,
  .scope-footer {
    justify-content: space-between;
  }

  .target-heading label {
    font-size: var(--guide-label-size);
    font-weight: 500;
  }

  .scope-targets .el-select {
    width: 100%;
    min-width: 0;
  }

  .target-hint,
  .scope-error {
    margin: 0;
  }

  .scope-error {
    font-size: 13px;
    color: var(--el-color-danger);
  }

  .scope-footer {
    margin-top: 14px;
  }

  .scope-actions {
    margin-inline-start: auto;
  }

  .default-setting {
    padding-top: var(--guide-section-gap);
    border-top: 1px solid var(--el-border-color-lighter);
  }

  .default-row {
    padding: 12px 14px;
    border: 1px solid var(--el-border-color-light);
    border-radius: var(--guide-card-radius);
  }

  .default-row .el-avatar {
    background: var(--el-fill-color-light);
  }

  .default-row :deep(img) {
    width: 100%;
    object-position: center 8%;
  }

  .default-row strong {
    flex: 1 1 auto;
    min-width: 0;
    font-size: var(--guide-label-size);
    overflow-wrap: anywhere;
  }

  .default-status {
    display: inline-flex;
    gap: 5px;
    align-items: center;
    font-size: 13px;
    color: var(--el-color-primary);
  }

  @container usage-settings (max-width: 400px) {
    .scope-choices {
      grid-template-columns: minmax(0, 1fr);
    }

    .scope-choices :deep(.el-radio__label) {
      grid-template-columns: auto 1fr;
      gap: 12px;
      align-items: center;
      padding-inline-end: 24px;
    }

    .scope-choices :deep(.el-radio__input) {
      top: 50%;
      transform: translateY(-50%);
    }
  }
</style>
