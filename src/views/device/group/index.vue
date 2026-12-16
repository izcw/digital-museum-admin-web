<template>
  <div class="art-full-height">
    <ArtSearchBar
      :items="[
        {
          key: 'keyword',
          label: uiText('设备标签'),
          type: 'input',
          props: { clearable: true, placeholder: uiText('搜索标签名称或编码') }
        }
      ]"
      @search="search = $event.keyword || ''"
      @reset="search = ''"
    />
    <ElCard class="art-table-card">
      <ArtListTable
        :data="rows"
        :loading="loading"
        row-key="id"
        :empty-text="failed ? uiText('加载失败，请点击刷新重试') : uiText('暂无设备标签')"
        @refresh="load"
      >
        <template #left>
          <ElButton v-ripple @click="edit()">{{ uiText('新增标签') }}</ElButton>
        </template>
        <ElTableColumn prop="name" :label="uiText('标签名称')" min-width="140" />
        <ElTableColumn prop="code" :label="uiText('标签编码')" min-width="140" />
        <ElTableColumn prop="deviceCount" :label="uiText('设备数量')" width="110" />
        <ElTableColumn :label="uiText('状态')" width="100"
          ><template #default="{ row }"
            ><ElTag :type="row.status === 'enabled' ? 'success' : 'info'">{{
              row.status === 'enabled' ? uiText('启用') : uiText('停用')
            }}</ElTag></template
          ></ElTableColumn
        >
        <ElTableColumn
          prop="remark"
          :label="uiText('备注')"
          min-width="180"
          show-overflow-tooltip
        />
        <ElTableColumn :label="uiText('更新时间')" :width="TABLE_TIME_WIDTH">
          <template #default="{ row }">{{ formatDateTime(row.updatedAt) }}</template>
        </ElTableColumn>
        <ElTableColumn
          :label="uiText('操作')"
          :width="actionColumnWidth(2)"
          column-key="operation"
          fixed="right"
        >
          <template #default="{ row }">
            <ArtButtonTable type="edit" @click="edit(row)" />
            <ArtButtonTable type="delete" :disabled="row.deviceCount > 0" @click="remove(row)" />
          </template>
        </ElTableColumn>
      </ArtListTable>
    </ElCard>
    <ElDialog
      v-model="visible"
      :title="editingId ? uiText('编辑设备标签') : uiText('新增设备标签')"
      width="520px"
      :close-on-click-modal="false"
      :close-on-press-escape="!saving"
      :show-close="!saving"
    >
      <ElForm ref="formRef" :model="form" :rules="rules" label-width="100px">
        <ElFormItem :label="uiText('标签名称')" prop="name"
          ><ElInput
            v-model="form.name"
            maxlength="50"
            :placeholder="uiText('如：试点设备、低年级')"
        /></ElFormItem>
        <ElFormItem :label="uiText('标签编码')" prop="code"
          ><ElInput v-model="form.code" maxlength="50" :placeholder="uiText('如：PILOT')"
        /></ElFormItem>
        <ElFormItem :label="uiText('状态')"
          ><ElSwitch v-model="form.status" active-value="enabled" inactive-value="disabled"
        /></ElFormItem>
        <ElFormItem :label="uiText('备注')"
          ><ElInput v-model="form.remark" type="textarea" maxlength="300" show-word-limit
        /></ElFormItem>
      </ElForm>
      <template #footer
        ><ElButton :disabled="saving" @click="visible = false">{{ uiText('取消') }}</ElButton
        ><ElButton type="primary" :loading="saving" @click="save">{{
          uiText('保存')
        }}</ElButton></template
      >
    </ElDialog>
  </div>
</template>
<script setup lang="ts">
  import { TABLE_TIME_WIDTH, actionColumnWidth } from '@/utils/table/columnLayout'
  import { uiText } from '@/locales/labels'
  import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
  import { apiServerRequest } from '@/api/auth'
  import { schoolError } from '@/views/school/shared/school-data'
  import { formatDateTime } from '@/utils/date'
  import type { DeviceTag } from '../shared/device-store'
  defineOptions({ name: 'DeviceGroup' })
  const tags = ref<DeviceTag[]>([])
  const search = ref('')
  const loading = ref(false),
    failed = ref(false),
    saving = ref(false),
    visible = ref(false)
  const editingId = ref<number>()
  const formRef = ref<FormInstance>()
  const form = reactive({ name: '', code: '', status: 'enabled', remark: '' })
  const rows = computed(() =>
    tags.value.filter((t) =>
      `${t.name} ${t.code}`.toLowerCase().includes(search.value.toLowerCase())
    )
  )
  const rules: FormRules = {
    name: [
      { required: true, whitespace: true, message: uiText('请输入标签名称'), trigger: 'blur' }
    ],
    code: [
      {
        required: true,
        pattern: /^[A-Za-z0-9_-]+$/,
        message: uiText('编码仅支持字母、数字、下划线和短横线'),
        trigger: 'blur'
      }
    ]
  }
  const load = async () => {
    loading.value = true
    failed.value = false
    try {
      tags.value = (
        await apiServerRequest.get<DeviceTag[]>('/device-tags', { timeout: 15000 })
      ).data
    } catch (error) {
      failed.value = true
      tags.value = []
      ElMessage.error(schoolError(error))
    } finally {
      loading.value = false
    }
  }
  onMounted(load)
  let activated = false
  onActivated(() => {
    if (activated) void load()
    activated = true
  })
  const edit = (row?: DeviceTag) => {
    editingId.value = row?.id
    Object.assign(form, {
      name: row?.name ?? '',
      code: row?.code ?? '',
      status: row?.status ?? 'enabled',
      remark: row?.remark ?? ''
    })
    visible.value = true
    nextTick(() => formRef.value?.clearValidate())
  }
  const save = async () => {
    if (saving.value || !(await formRef.value?.validate().catch(() => false))) return
    saving.value = true
    try {
      const data = { ...form, name: form.name.trim(), code: form.code.trim() }
      if (editingId.value)
        await apiServerRequest.patch(`/device-tags/${editingId.value}`, data, { timeout: 15000 })
      else await apiServerRequest.post('/device-tags', data, { timeout: 15000 })
      visible.value = false
      ElMessage.success(uiText('标签已保存'))
      await load()
    } catch (error) {
      ElMessage.error(schoolError(error))
    } finally {
      saving.value = false
    }
  }
  const remove = async (row: DeviceTag) => {
    try {
      await ElMessageBox.confirm(uiText('确定删除标签“{0}”吗？', row.name), uiText('删除标签'), {
        type: 'warning'
      })
      await apiServerRequest.delete(`/device-tags/${row.id}`, { timeout: 15000 })
      ElMessage.success(uiText('标签已删除'))
      await load()
    } catch (error) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(schoolError(error))
    }
  }
</script>
