<template>
  <div class="art-full-height">
    <ArtSearchBar
      v-model="searchForm"
      :items="searchItems"
      @search="handleSearch"
      @reset="resetSearchParams"
    />
    <ElCard class="art-table-card">
      <ArtTableHeader v-model:columns="columnChecks" :loading="loading" @refresh="refreshData">
        <template #left
          ><ElButton v-if="canManage" v-ripple @click="showDialog()">{{
            uiText('新增学校管理员')
          }}</ElButton></template
        >
      </ArtTableHeader>
      <ArtTable
        :loading="loading"
        :data="data"
        :columns="columns"
        :pagination="pagination"
        @pagination:size-change="handleSizeChange"
        @pagination:current-change="handleCurrentChange"
      />
    </ElCard>
    <EditDialog
      v-model:visible="dialogVisible"
      :row="currentRow"
      :loading="saving"
      @submit="save"
    />
  </div>
</template>
<script setup lang="ts">
  import AccountAvatar from '@/components/business/account/AccountAvatar.vue'
  import { $t, uiText } from '@/locales'
  import { ElButton, ElMessage, ElMessageBox, ElTag } from 'element-plus'
  import { useUserStore } from '@/store/modules/user'
  import { useTable } from '@/hooks/core/useTable'
  import { formatDateTime } from '@/utils/date'
  import {
    listAdmins,
    removeSchoolAdmin,
    saveSchoolAdmin,
    schools,
    loadSchoolOptions,
    schoolError,
    type AdminMutation,
    statusOptions,
    type SchoolAdmin,
    type SearchParams
  } from '../shared/school-data'
  import EditDialog from './components/edit-dialog.vue'

  defineOptions({ name: 'SchoolAdmin' })
  const userStore = useUserStore()
  const canManage = computed(() => !userStore.info.schoolId)
  const searchForm = ref<SearchParams>({})
  const searchItems = computed(() => [
    {
      key: 'nickName',
      label: uiText('昵称'),
      type: 'input',
      props: { clearable: true, placeholder: uiText('请输入昵称') }
    },
    {
      key: 'email',
      label: uiText('邮箱'),
      type: 'input',
      props: { clearable: true, placeholder: uiText('请输入邮箱') }
    },
    {
      key: 'schoolId',
      label: uiText('所属学校'),
      type: 'select',
      props: {
        clearable: true,
        filterable: true,
        placeholder: uiText('请选择学校'),
        options: schools.map((school) => ({ label: school.name, value: school.id }))
      }
    },
    {
      key: 'status',
      label: uiText('状态'),
      type: 'select',
      props: {
        clearable: true,
        placeholder: uiText('请选择状态'),
        options: statusOptions.map((option) => ({ ...option, label: uiText(option.label) }))
      }
    }
  ])
  const saving = ref(false)
  const dialogVisible = ref(false)
  const currentRow = ref<SchoolAdmin>()
  const {
    columns,
    columnChecks,
    data,
    loading,
    pagination,
    getData,
    replaceSearchParams,
    resetSearchParams,
    handleSizeChange,
    handleCurrentChange,
    refreshData,
    refreshCreate,
    refreshUpdate,
    refreshRemove
  } = useTable({
    core: {
      apiFn: listAdmins,
      apiParams: { current: 1, size: 20 },
      columnsFactory: () => [
        { type: 'index', width: 70, label: uiText('序号') },
        {
          prop: 'avatar',
          label: uiText('头像'),
          width: 84,
          align: 'center' as const,
          formatter: (row: SchoolAdmin) => h(AccountAvatar, { user: row })
        },
        { prop: 'nickName', label: uiText('昵称'), minWidth: 128, showOverflowTooltip: true },
        { prop: 'email', label: uiText('邮箱'), minWidth: 220, showOverflowTooltip: true },
        {
          prop: 'schoolId',
          label: uiText('所属学校'),
          minWidth: 220,
          formatter: (row) => row.schoolName
        },
        {
          prop: 'status',
          label: uiText('状态'),
          width: 100,
          formatter: (row) =>
            h(ElTag, { type: row.status === 'enabled' ? 'success' : 'info' }, () =>
              row.status === 'enabled' ? uiText('启用') : uiText('停用')
            )
        },
        { prop: 'remark', label: uiText('备注'), minWidth: 180 },
        {
          prop: 'createTime',
          label: uiText('创建时间'),
          minWidth: 180,
          sortable: true,
          formatter: (row) => formatDateTime(row.createTime)
        },
        {
          prop: 'updateTime',
          label: uiText('更新时间'),
          minWidth: 180,
          sortable: true,
          formatter: (row) => formatDateTime(row.updateTime)
        },
        ...(canManage.value
          ? [
              {
                prop: 'operation',
                label: uiText('操作'),
                width: 200,
                fixed: 'right' as const,
                formatter: (row: SchoolAdmin) =>
                  h('div', { class: 'flex items-center' }, [
                    h(
                      ElButton,
                      {
                        link: true,
                        type: 'primary',
                        onClick: () => showDialog(row)
                      },
                      () => uiText('编辑')
                    ),
                    h(
                      ElButton,
                      {
                        link: true,
                        type: row.status === 'enabled' ? 'danger' : 'success',
                        onClick: () => toggleStatus(row)
                      },
                      () => (row.status === 'enabled' ? $t('common.disable') : $t('common.enable'))
                    ),
                    h(
                      ElButton,
                      {
                        link: true,
                        type: 'danger',
                        disabled: row.status === 'enabled',
                        title: row.status === 'enabled' ? uiText('请先停用学校管理员') : '',
                        onClick: () => handleDelete(row)
                      },
                      () => uiText('删除')
                    )
                  ])
              }
            ]
          : [])
      ]
    }
  })
  function handleSearch(params: SearchParams) {
    replaceSearchParams(params)
    getData()
  }
  function showDialog(row?: SchoolAdmin) {
    currentRow.value = row ? { ...row } : undefined
    dialogVisible.value = true
  }
  async function save(payload: AdminMutation) {
    if (saving.value) return
    saving.value = true
    try {
      await saveSchoolAdmin(payload, currentRow.value?.id)
      dialogVisible.value = false
      if (currentRow.value) await refreshUpdate()
      else await refreshCreate()
      ElMessage.success(uiText('学校管理员已保存'))
    } catch (error) {
      ElMessage.error(schoolError(error))
    } finally {
      saving.value = false
    }
  }
  async function toggleStatus(row: SchoolAdmin) {
    const action = row.status === 'enabled' ? $t('common.disable') : $t('common.enable')
    try {
      await ElMessageBox.confirm(
        uiText(
          '确定{0}“{1}”吗？{2}',
          action,
          row.email,
          row.status === 'enabled' ? uiText('停用后无法登录，已有会话将失效。') : ''
        ),
        uiText('{0}学校管理员', action),
        {
          type: 'warning',
          confirmButtonText: uiText('确定{0}', action),
          cancelButtonText: uiText('取消')
        }
      )
    } catch {
      return
    }
    try {
      await saveSchoolAdmin({ status: row.status === 'enabled' ? 'disabled' : 'enabled' }, row.id)
      await refreshUpdate()
      ElMessage.success(row.status === 'enabled' ? uiText('已停用') : uiText('已启用'))
    } catch (error) {
      ElMessage.error(schoolError(error))
    }
  }
  async function handleDelete(row: SchoolAdmin) {
    try {
      await ElMessageBox.confirm(
        uiText('确定删除已停用的学校管理员“{0}”吗？删除后该账号将无法恢复。', row.email),
        uiText('删除学校管理员'),
        { type: 'warning', confirmButtonText: uiText('确定删除'), cancelButtonText: uiText('取消') }
      )
    } catch {
      return
    }
    try {
      await removeSchoolAdmin(row.id)
      await refreshRemove()
      ElMessage.success(uiText('学校管理员已删除'))
    } catch (error) {
      ElMessage.error(schoolError(error, uiText('学校管理员删除失败')))
    }
  }

  // 路由使用 keep-alive；再次进入时同步另一个页面的学校和管理员修改。
  onActivated(() => {
    refreshData()
    loadSchoolOptions().catch((error) =>
      ElMessage.error(schoolError(error, uiText('学校选项加载失败')))
    )
  })
</script>
