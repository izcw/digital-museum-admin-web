<template>
  <div class="identity-page art-full-height">
    <ElCard shadow="never">
      <template #header>
        <div class="header">
          <div>
            <h2>{{ uiText('设备身份管理') }}</h2>
            <p>{{ uiText('首次注册自动加入白名单；拉黑后设备不能重新注册。') }}</p>
          </div>
          <ElButton :loading="loading" @click="load">{{ uiText('刷新') }}</ElButton>
        </div>
      </template>
      <ElTabs v-model="activeTab">
        <ElTabPane :label="uiText('白名单（{0}）', data.allowlist.length)" name="allowlist">
          <ElTable :data="data.allowlist" v-loading="loading" row-key="serialNumber">
            <ElTableColumn prop="serialNumber" :label="uiText('设备序列号')" min-width="260" />
            <ElTableColumn prop="deviceName" :label="uiText('设备名称')" min-width="150">
              <template #default="{ row }">{{
                row.deviceName || uiText('设备数据已清除')
              }}</template>
            </ElTableColumn>
            <ElTableColumn prop="clientVersion" :label="uiText('客户端版本')" width="130">
              <template #default="{ row }">{{ row.clientVersion || '—' }}</template>
            </ElTableColumn>
            <ElTableColumn :label="uiText('状态')" width="110">
              <template #default="{ row }">
                <ElTag :type="row.status === 'active' ? 'success' : 'danger'">
                  {{ row.status === 'active' ? uiText('允许注册') : uiText('已拉黑') }}
                </ElTag>
              </template>
            </ElTableColumn>
            <ElTableColumn prop="lastRegisteredAt" :label="uiText('最近注册')" min-width="180" />
            <ElTableColumn :label="uiText('操作')" width="100" fixed="right">
              <template #default="{ row }">
                <ElButton v-if="row.status === 'active'" link type="danger" @click="block(row)">{{
                  uiText('拉黑')
                }}</ElButton>
              </template>
            </ElTableColumn>
          </ElTable>
        </ElTabPane>
        <ElTabPane :label="uiText('黑名单（{0}）', data.blocklist.length)" name="blocklist">
          <ElTable :data="data.blocklist" v-loading="loading" row-key="serialNumber">
            <ElTableColumn prop="serialNumber" :label="uiText('设备序列号')" min-width="260" />
            <ElTableColumn prop="reason" :label="uiText('拉黑原因')" min-width="220" />
            <ElTableColumn prop="blockedByName" :label="uiText('操作人')" width="140" />
            <ElTableColumn prop="blockedAt" :label="uiText('拉黑时间')" min-width="180" />
            <ElTableColumn :label="uiText('操作')" width="110" fixed="right">
              <template #default="{ row }">
                <ElButton link type="primary" @click="unblock(row)">{{
                  uiText('解除拉黑')
                }}</ElButton>
              </template>
            </ElTableColumn>
          </ElTable>
        </ElTabPane>
      </ElTabs>
    </ElCard>
  </div>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { apiServerRequest } from '@/api/auth'
  import { subscribeDeviceRealtime } from '../shared/device-realtime'

  interface Identity {
    serialNumber: string
    credentialVersion: number
    lastRegisteredAt: string
    status: 'active' | 'blocked'
    deviceId: number | null
    deviceName: string
    clientVersion: string
  }
  interface BlockedIdentity {
    serialNumber: string
    reason: string
    blockedByName: string
    blockedAt: string
  }

  const activeTab = ref('allowlist')
  const loading = ref(false)
  const data = reactive<{ allowlist: Identity[]; blocklist: BlockedIdentity[] }>({
    allowlist: [],
    blocklist: []
  })

  async function load() {
    if (loading.value) return
    loading.value = true
    try {
      Object.assign(data, (await apiServerRequest.get('/device-identities')).data)
    } catch {
      ElMessage.error(uiText('加载设备身份失败'))
    } finally {
      loading.value = false
    }
  }
  async function block(row: Identity) {
    try {
      const { value } = await ElMessageBox.prompt(
        uiText('拉黑会清除该设备的数据并阻止它重新注册，请填写原因。'),
        uiText('拉黑并删除'),
        {
          inputPlaceholder: uiText('请输入拉黑原因'),
          inputValidator: (value) => !!value.trim() || uiText('请输入原因')
        }
      )
      await apiServerRequest.post(
        `/device-identities/${encodeURIComponent(row.serialNumber)}/block`,
        {
          reason: value
        }
      )
      ElMessage.success(uiText('设备已拉黑并清除运行数据'))
      await load()
    } catch (error) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(uiText('拉黑设备失败'))
    }
  }
  async function unblock(row: BlockedIdentity) {
    try {
      await ElMessageBox.confirm(
        uiText('解除后客户端可以自动重新注册，是否继续？'),
        uiText('解除拉黑')
      )
      await apiServerRequest.delete(
        `/device-identities/${encodeURIComponent(row.serialNumber)}/block`
      )
      ElMessage.success(uiText('已解除拉黑'))
      await load()
    } catch (error) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(uiText('解除拉黑失败'))
    }
  }
  const unsubscribeRealtime = subscribeDeviceRealtime((event) => {
    if (event.type === 'realtime.ready' || event.type === 'device.changed') void load()
  })
  onMounted(load)
  onBeforeUnmount(unsubscribeRealtime)
</script>

<style scoped lang="scss">
  .identity-page {
    padding: 16px;
  }

  .header {
    display: flex;
    gap: 16px;
    align-items: flex-start;
    justify-content: space-between;
  }

  h2 {
    margin: 0 0 6px;
    font-size: 20px;
  }

  p {
    margin: 0;
    color: var(--el-text-color-secondary);
  }
</style>
