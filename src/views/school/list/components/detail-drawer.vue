<template>
  <ElDrawer
    v-model="visible"
    :title="uiText('学校详情')"
    direction="rtl"
    size="min(860px, 100vw)"
    destroy-on-close
  >
    <ElSkeleton v-if="loading" :rows="8" animated />
    <ElEmpty v-else-if="loadError" :description="loadError"
      ><ElButton @click="loadDetail">{{ uiText('重试') }}</ElButton></ElEmpty
    >
    <template v-else-if="school">
      <ElDescriptions :title="uiText('学校信息')" :column="width < 600 ? 1 : 2" border>
        <ElDescriptionsItem :label="uiText('学校名称')">{{ school.name }}</ElDescriptionsItem>
        <ElDescriptionsItem :label="uiText('学校编码')">{{ school.code }}</ElDescriptionsItem>
        <ElDescriptionsItem :label="uiText('所在地区')">{{ school.region }}</ElDescriptionsItem>
        <ElDescriptionsItem :label="uiText('状态')">
          <ElTag :type="school.status === 'enabled' ? 'success' : 'info'">
            {{ school.status === 'enabled' ? uiText('启用') : uiText('停用') }}
          </ElTag>
        </ElDescriptionsItem>
        <ElDescriptionsItem :label="uiText('学校地址')" :span="2">{{
          school.address
        }}</ElDescriptionsItem>
        <ElDescriptionsItem :label="uiText('创建时间')">{{
          formatDateTime(school.createTime)
        }}</ElDescriptionsItem>
        <ElDescriptionsItem :label="uiText('更新时间')">{{
          formatDateTime(school.updateTime)
        }}</ElDescriptionsItem>
        <ElDescriptionsItem :label="uiText('备注')" :span="2">{{
          school.remark || '—'
        }}</ElDescriptionsItem>
      </ElDescriptions>

      <section v-if="canViewAdmins" class="mt-6">
        <ArtListTable
          :page="adminPage"
          :data="relatedAdmins"
          :loading="loading"
          @refresh="loadDetail"
          row-key="id"
        >
          <template #left>
            <ElButton
              v-ripple
              v-if="canManageAdmins"
              :disabled="school.status === 'disabled'"
              :title="
                school.status === 'disabled'
                  ? uiText('请先启用学校再新增管理员')
                  : uiText('新增管理员')
              "
              @click="openAdmin()"
              >{{ uiText('新增管理员') }}</ElButton
            >
            <h3 class="text-base font-semibold">{{ uiText('关联学校管理员') }}</h3>
            <ElTag type="info">{{ uiText('共 {0} 人', adminTotal) }}</ElTag>
          </template>
          <template #empty>
            <ElEmpty
              :description="
                !canManageAdmins
                  ? uiText('暂无关联管理员')
                  : school.status === 'disabled'
                    ? uiText('暂无关联管理员，请先启用学校再添加')
                    : uiText('暂无关联管理员，可点击上方新增管理员添加')
              "
            />
          </template>
          <ElTableColumn prop="avatar" :label="uiText('头像')" width="84" align="center">
            <template #default="{ row }"><AccountAvatar :user="row" /></template>
          </ElTableColumn>
          <ElTableColumn
            prop="nickName"
            :label="uiText('昵称')"
            min-width="128"
            show-overflow-tooltip
          />
          <ElTableColumn
            prop="email"
            :label="uiText('邮箱')"
            min-width="200"
            show-overflow-tooltip
          />
          <ElTableColumn prop="status" :label="uiText('状态')" width="90">
            <template #default="{ row }">
              <ElTag :type="row.status === 'enabled' ? 'success' : 'info'">
                {{ row.status === 'enabled' ? uiText('启用') : uiText('停用') }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn
            prop="remark"
            :label="uiText('备注')"
            min-width="160"
            show-overflow-tooltip
          />
          <ElTableColumn
            v-if="canManageAdmins"
            :label="uiText('操作')"
            :width="actionColumnWidth(1)"
            column-key="operation"
            fixed="right"
          >
            <template #default="{ row }">
              <ArtButtonTable type="edit" @click="openAdmin(row)" />
            </template>
          </ElTableColumn>
          <template #pagination>
            <ArtPagination
              v-if="adminTotal"
              :total="adminTotal"
              :size="adminSize"
              :current="adminPage"
              :disabled="loading"
              @update:current="changeAdminPage"
              @update:size="changeAdminSize"
            />
          </template>
        </ArtListTable>
      </section>
    </template>
    <ElEmpty v-else :description="uiText('学校信息不存在')" />
    <template #footer>
      <ElButton @click="visible = false">{{ uiText('关闭') }}</ElButton>
    </template>
  </ElDrawer>
  <AdminDialog
    v-model:visible="adminVisible"
    :row="currentAdmin"
    :default-school-id="schoolId"
    :loading="saving"
    @submit="saveAdmin"
  />
</template>

<script setup lang="ts">
  import ArtPagination from '@/components/core/tables/art-pagination/index.vue'
  import { actionColumnWidth } from '@/utils/table/columnLayout'
  import AccountAvatar from '@/components/business/account/AccountAvatar.vue'
  import { uiText } from '@/locales/labels'
  import { useWindowSize } from '@vueuse/core'
  import { ElMessage } from 'element-plus'
  import { formatDateTime } from '@/utils/date'
  import {
    getSchool,
    listSchoolAdmins,
    saveSchoolAdmin,
    schoolError,
    type School,
    type SchoolAdmin,
    type AdminMutation
  } from '../../shared/school-data'
  import { useUserStore } from '@/store/modules/user'
  import AdminDialog from '../../admin/components/edit-dialog.vue'

  const props = defineProps<{ schoolId: string }>()
  const visible = defineModel<boolean>('visible', { required: true })
  const emit = defineEmits<{ saved: [] }>()
  const adminVisible = ref(false)
  const currentAdmin = ref<SchoolAdmin>()
  const { width } = useWindowSize()
  const school = ref<School>()
  const relatedAdmins = ref<SchoolAdmin[]>([])
  const loading = ref(false)
  const saving = ref(false)
  const loadError = ref('')
  const adminPage = ref(1)
  const adminSize = ref(20)
  const adminTotal = ref(0)
  const userStore = useUserStore()
  const canViewAdmins = computed(
    () => !userStore.info.schoolId || userStore.info.buttons?.includes('menu:school-admin')
  )
  const canManageAdmins = computed(
    () =>
      !userStore.info.schoolId &&
      (userStore.info.buttons?.includes('*') ||
        userStore.info.buttons?.includes('menu:school-admin'))
  )
  let requestVersion = 0
  async function loadDetail() {
    const version = ++requestVersion
    loading.value = true
    loadError.value = ''
    try {
      const [detail, page] = await Promise.all([
        getSchool(props.schoolId),
        canViewAdmins.value
          ? listSchoolAdmins(props.schoolId, adminPage.value, adminSize.value)
          : { records: [], total: 0 }
      ])
      if (version !== requestVersion) return
      school.value = detail
      relatedAdmins.value = page.records
      adminTotal.value = page.total
      const lastPage = Math.max(1, Math.ceil(page.total / adminSize.value))
      if (adminPage.value > lastPage) {
        adminPage.value = lastPage
        await loadDetail()
      }
    } catch (error) {
      if (version === requestVersion)
        loadError.value = schoolError(error, uiText('学校详情加载失败'))
    } finally {
      if (version === requestVersion) loading.value = false
    }
  }
  function changeAdminSize(size: number) {
    adminSize.value = size
    changeAdminPage(1)
  }
  function changeAdminPage(page: number) {
    adminPage.value = page
    loadDetail()
  }
  function openAdmin(row?: SchoolAdmin) {
    currentAdmin.value = row ? { ...row } : undefined
    adminVisible.value = true
  }
  async function saveAdmin(payload: AdminMutation) {
    if (saving.value) return
    saving.value = true
    try {
      await saveSchoolAdmin(payload, currentAdmin.value?.id)
      adminVisible.value = false
      ElMessage.success(uiText('学校管理员已保存'))
      await loadDetail()
      emit('saved')
    } catch (error) {
      ElMessage.error(schoolError(error))
    } finally {
      saving.value = false
    }
  }
  watch(
    () => [visible.value, props.schoolId] as const,
    ([value]) => {
      if (!value) {
        requestVersion++
        adminVisible.value = false
        return
      }
      school.value = undefined
      relatedAdmins.value = []
      adminPage.value = 1
      loadDetail()
    }
  )
</script>
