<template>
  <div class="device-memory">
    <ElSkeleton v-if="loading" :rows="3" animated />
    <ElResult v-else-if="loadError" icon="warning" :title="uiText('问答记忆加载失败')">
      <template #extra
        ><ElButton @click="refresh++">{{ uiText('重试') }}</ElButton></template
      >
    </ElResult>
    <template v-else-if="summary">
      <header>
        <h3>{{ uiText('本机问答') }}</h3>
        <ElButton type="primary" plain @click="$emit('view-records')">{{
          uiText('查看对话记录')
        }}</ElButton>
      </header>
      <dl class="metrics">
        <div
          ><dt>{{ uiText('累计提问') }}</dt
          ><dd>{{ uiText('{0} 条', summary.total) }}</dd></div
        >
        <div
          ><dt>{{ uiText('最近提问') }}</dt
          ><dd>{{ formatDateTime(summary.lastAskedAt, uiText('暂无提问')) }}</dd></div
        >
        <div
          ><dt>{{ uiText('最近同步') }}</dt
          ><dd>{{ formatDateTime(summary.lastSyncedAt, uiText('尚未同步')) }}</dd></div
        >
      </dl>
      <section class="retention">
        <div class="retention-heading">
          <h3>{{ uiText('记忆保留期限') }}</h3>
          <ElButton
            v-if="summary.canManage && !editing"
            link
            type="primary"
            @click="editRetention"
            >{{ uiText('修改') }}</ElButton
          >
        </div>
        <p v-if="!editing">{{ retentionLabel(summary.retentionDays) }}</p>
        <form v-else @submit.prevent="saveRetention">
          <ElRadioGroup v-model="limited" :aria-label="uiText('记忆保留方式')" :disabled="saving">
            <ElRadio :value="false">{{ uiText('长期保留') }}</ElRadio>
            <ElRadio :value="true">{{ uiText('按天保留') }}</ElRadio>
          </ElRadioGroup>
          <div v-if="limited" class="days">
            <ElInputNumber
              v-model="days"
              :min="1"
              :max="3650"
              :step="1"
              step-strictly
              :disabled="saving"
              :aria-label="uiText('保留天数')"
            />
            {{ uiText('天') }}
          </div>
          <div>
            <ElButton :disabled="saving" @click="editing = false">{{ uiText('取消') }}</ElButton>
            <ElButton
              native-type="submit"
              type="primary"
              :loading="saving"
              :disabled="!validRetention"
              >{{ uiText('保存') }}</ElButton
            >
          </div>
        </form>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { computed, ref, shallowRef, watch } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import {
    getDeviceMemorySummary,
    updateDeviceMemoryRetention,
    type DeviceMemorySummary
  } from '@/api/conversation-records'
  import { formatDateTime } from '@/utils/date'
  import { schoolError } from '@/views/school/shared/school-data'

  const props = defineProps<{ deviceId: number }>()
  defineEmits<{ 'view-records': [] }>()
  const summary = shallowRef<DeviceMemorySummary>()
  const loading = ref(true)
  const refresh = ref(0)
  const loadError = ref(false)
  const editing = ref(false)
  const saving = ref(false)
  const limited = ref(false)
  const days = ref<number | undefined>(365)
  const validRetention = computed(
    () =>
      !limited.value || (Number.isInteger(days.value) && days.value! >= 1 && days.value! <= 3650)
  )
  watch(
    [() => props.deviceId, refresh],
    async ([id], _, onCleanup) => {
      let active = true
      onCleanup(() => {
        active = false
      })
      editing.value = false
      loadError.value = false
      loading.value = true
      summary.value = undefined
      try {
        const result = await getDeviceMemorySummary(id)
        if (active) summary.value = result
      } catch {
        if (active) loadError.value = true
      } finally {
        if (active) loading.value = false
      }
    },
    { immediate: true }
  )

  function retentionLabel(value: number | null) {
    return value == null ? uiText('长期保留') : uiText('保留 {0} 天', value)
  }

  function editRetention() {
    const value = summary.value?.retentionDays
    limited.value = value != null
    days.value = value ?? 365
    editing.value = true
  }

  async function saveRetention() {
    const item = summary.value
    if (!item?.canManage || !validRetention.value || saving.value) return
    const value = limited.value ? days.value! : null
    if (value === item.retentionDays) {
      editing.value = false
      return
    }
    saving.value = true
    try {
      if (value != null && (item.retentionDays == null || value < item.retentionDays)) {
        try {
          await ElMessageBox.confirm(
            uiText('超过 {0} 天的问答记忆将被清理，确定缩短保留期限？', value),
            uiText('修改保留期限'),
            {
              type: 'warning',
              confirmButtonText: uiText('确认修改'),
              cancelButtonText: uiText('取消')
            }
          )
        } catch {
          return
        }
      }
      await updateDeviceMemoryRetention(item.deviceId, value)
      if (props.deviceId !== item.deviceId) return
      ElMessage.success(uiText('记忆保留期限已更新'))
      refresh.value++
    } catch (error) {
      ElMessage.error(schoolError(error, uiText('记忆保留期限保存失败')))
    } finally {
      saving.value = false
    }
  }
</script>

<style scoped>
  .device-memory {
    padding-block: 8px;
  }

  header,
  .retention-heading,
  .days {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  header,
  .retention-heading {
    justify-content: space-between;
  }

  h3,
  dl,
  dt,
  dd,
  p {
    margin: 0;
  }

  h3 {
    font-size: 16px;
    font-weight: 600;
  }

  .metrics {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(155px, 100%), 1fr));
    gap: 12px;
    padding: 16px;
    margin: 14px 0 22px;
    background: var(--el-fill-color-lighter);
    border-radius: 8px;
  }

  dt {
    margin-bottom: 5px;
    font-size: 13px;
    color: var(--el-text-color-regular);
  }

  dd {
    font-variant-numeric: tabular-nums;
  }

  .retention {
    padding-top: 16px;
    border-top: 1px solid var(--el-border-color-lighter);
  }

  .retention-heading {
    margin-bottom: 8px;
  }

  form {
    display: grid;
    gap: 12px;
    justify-items: start;
  }
</style>
