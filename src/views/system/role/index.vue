<!-- 角色管理页面 -->
<template>
  <div class="art-full-height">
    <RoleSearch
      v-show="showSearchBar"
      v-model="searchForm"
      @search="handleSearch"
      @reset="resetSearchParams"
    />

    <ElCard class="art-table-card" :style="{ 'margin-top': showSearchBar ? '12px' : '0' }">
      <ArtTableHeader
        v-model:columns="columnChecks"
        v-model:showSearchBar="showSearchBar"
        :loading="loading"
        @refresh="refreshData"
      >
        <template #left>
          <ElButton v-ripple @click="showDialog('add')">{{ uiText('新增角色') }}</ElButton>
        </template>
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

    <RoleEditDialog
      v-model="dialogVisible"
      :dialog-type="dialogType"
      :role-data="currentRoleData"
      @success="refreshData"
    />

    <RolePermissionDialog
      v-model="permissionDialog"
      :role-data="currentRoleData"
      @success="refreshData"
    />
  </div>
</template>

<script setup lang="ts">
  import { TABLE_TIME_WIDTH, actionColumnWidth } from '@/utils/table/columnLayout'
  import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
  import { uiText } from '@/locales/labels'
  import { ElMessage, ElMessageBox, ElTag } from 'element-plus'
  import { fetchDeleteRole, fetchGetRoleList } from '@/api/system-manage'
  import { useTable } from '@/hooks/core/useTable'
  import { formatDateTime } from '@/utils/date'
  import RoleEditDialog from './components/role-edit-dialog.vue'
  import RolePermissionDialog from './components/role-permission-dialog.vue'
  import RoleSearch from './components/role-search.vue'
  import { roleTitle } from '../user/accounts'

  defineOptions({ name: 'Role' })

  type RoleListItem = Api.SystemManage.RoleListItem
  type RoleSearchFormParams = Api.SystemManage.RoleSearchParams & { daterange?: string[] }

  const searchForm = ref<RoleSearchFormParams>({
    roleName: undefined,
    roleCode: undefined,
    description: undefined,
    enabled: undefined,
    daterange: undefined
  })
  const showSearchBar = ref(true)
  const dialogVisible = ref(false)
  const permissionDialog = ref(false)
  const currentRoleData = ref<RoleListItem | undefined>()
  const dialogType = ref<'add' | 'edit'>('add')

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
    refreshRemove
  } = useTable({
    core: {
      apiFn: fetchGetRoleList,
      apiParams: { current: 1, size: 20 },
      excludeParams: ['daterange'],
      columnsFactory: () => [
        { prop: 'index', label: uiText('序号'), width: 100 },
        {
          prop: 'roleName',
          label: uiText('角色名称'),
          minWidth: 132,
          formatter: (row: RoleListItem) => roleTitle(row.roleCode, row.roleName)
        },
        { prop: 'roleCode', label: uiText('角色编码'), minWidth: 120 },
        {
          prop: 'schoolScoped',
          label: uiText('数据范围'),
          minWidth: 128,
          formatter: (row: RoleListItem) => (row.schoolScoped ? uiText('所属学校') : uiText('平台'))
        },
        {
          prop: 'description',
          label: uiText('角色描述'),
          minWidth: 150,
          showOverflowTooltip: true
        },
        {
          prop: 'enabled',
          label: uiText('角色状态'),
          width: 100,
          formatter: (row) =>
            h(ElTag, { type: row.enabled ? 'success' : 'warning' }, () =>
              row.enabled ? uiText('启用') : uiText('禁用')
            )
        },
        {
          prop: 'createTime',
          label: uiText('创建时间'),
          width: TABLE_TIME_WIDTH,
          sortable: true,
          formatter: (row: RoleListItem) => formatDateTime(row.createTime)
        },
        {
          prop: 'updateTime',
          label: uiText('更新时间'),
          width: TABLE_TIME_WIDTH,
          sortable: true,
          formatter: (row: RoleListItem) => formatDateTime(row.updateTime)
        },
        {
          prop: 'operation',
          label: uiText('操作'),
          width: actionColumnWidth(3),
          fixed: 'right',
          formatter: (row: RoleListItem) =>
            h('div', { class: 'flex items-center' }, [
              h(ArtButtonTable, {
                icon: 'ri:shield-keyhole-line',
                label: uiText('菜单权限'),
                onClick: () => showPermissions(row)
              }),
              h(ArtButtonTable, {
                type: 'edit',
                label: uiText('编辑角色'),
                onClick: () => showDialog('edit', row)
              }),
              !row.builtIn
                ? h(ArtButtonTable, {
                    type: 'delete',
                    label: uiText('删除角色'),
                    onClick: () => deleteRole(row)
                  })
                : null
            ])
        }
      ]
    }
  })

  const showDialog = (type: 'add' | 'edit', row?: RoleListItem) => {
    dialogType.value = type
    currentRoleData.value = row
    dialogVisible.value = true
  }
  const handleSearch = (params: RoleSearchFormParams) => {
    const { daterange, ...filters } = params
    const [startTime, endTime] = Array.isArray(daterange) ? daterange : [null, null]
    replaceSearchParams({ ...filters, startTime, endTime })
    getData()
  }
  const showPermissions = (row: RoleListItem) => {
    currentRoleData.value = row
    permissionDialog.value = true
  }
  const deleteRole = async (row: RoleListItem) => {
    try {
      await ElMessageBox.confirm(
        uiText('确定删除角色“{0}”吗？', row.roleName),
        uiText('删除角色'),
        {
          confirmButtonText: uiText('确定删除'),
          cancelButtonText: uiText('取消'),
          type: 'warning'
        }
      )
      await fetchDeleteRole(row.roleId)
      await refreshRemove()
      ElMessage.success(uiText('角色删除成功'))
    } catch (error) {
      if (error === 'cancel' || error === 'close') return
      ElMessage.error(getErrorMessage(error, uiText('角色删除失败')))
    }
  }
  const getErrorMessage = (error: unknown, fallback: string) => {
    const message = (error as { response?: { data?: { message?: string | string[] } } })?.response
      ?.data?.message
    return Array.isArray(message) ? message.join('；') : message || fallback
  }
</script>
