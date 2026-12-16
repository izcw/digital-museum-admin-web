<!-- 用户管理页面 -->
<template>
  <div class="user-page art-full-height">
    <UserSearch
      v-model="searchForm"
      :options="options"
      @search="handleSearch"
      @reset="resetSearchParams"
    />

    <ElCard class="art-table-card">
      <ArtTableHeader v-model:columns="columnChecks" :loading="loading" @refresh="refreshData">
        <template #left>
          <ElButton v-ripple @click="showDialog('add')">{{ uiText('新增用户') }}</ElButton>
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

    <UserDialog
      v-model:visible="dialogVisible"
      :type="dialogType"
      :user-data="currentUserData"
      :loading="saving"
      :options="options"
      :options-loading="optionsLoading"
      @submit="handleDialogSubmit"
    />
  </div>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { ElAvatar, ElMessage, ElMessageBox, ElTag } from 'element-plus'
  import { useUserStore } from '@/store/modules/user'
  import { roleTitle } from './accounts'
  import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
  import { useTable } from '@/hooks/core/useTable'
  import {
    fetchUserOptions,
    fetchCreateUser,
    fetchDeleteUser,
    fetchGetUserList,
    fetchUpdateUser
  } from '@/api/system-manage'
  import { formatDateTime } from '@/utils/date'
  import UserDialog from './components/user-dialog.vue'
  import UserSearch from './components/user-search.vue'

  defineOptions({ name: 'User' })

  type UserListItem = Api.SystemManage.UserListItem
  type DialogType = 'add' | 'edit'

  const dialogType = ref<DialogType>('add')
  const dialogVisible = ref(false)
  const saving = ref(false)
  const currentUserData = ref<Partial<UserListItem>>({})
  const userStore = useUserStore()
  const options = ref<Api.SystemManage.UserOptions>({ roles: [], schools: [] })
  const optionsLoading = ref(false)
  async function loadOptions() {
    if (optionsLoading.value) return
    optionsLoading.value = true
    try {
      options.value = await fetchUserOptions()
    } catch {
      options.value = { roles: [], schools: [] }
      ElMessage.error(uiText('角色列表加载失败'))
    } finally {
      optionsLoading.value = false
    }
  }
  onMounted(loadOptions)
  let activated = false
  onActivated(() => {
    if (activated) {
      void loadOptions()
      void refreshData()
    }
    activated = true
  })

  const searchForm = ref<Api.SystemManage.UserSearchParams>({
    userName: undefined,
    schoolId: undefined,
    roleCode: undefined,
    userGender: undefined,
    userPhone: undefined,
    userEmail: undefined,
    status: undefined
  })

  const USER_STATUS_CONFIG = {
    enabled: { type: 'success' as const, text: uiText('启用') },
    disabled: { type: 'info' as const, text: uiText('停用') }
  } as const

  const GENDER_LABELS: Record<string, string> = {
    unknown: uiText('未知'),
    male: uiText('男'),
    female: uiText('女')
  }

  const getUserStatusConfig = (status: string) =>
    USER_STATUS_CONFIG[status as keyof typeof USER_STATUS_CONFIG] || {
      type: 'info' as const,
      text: status || uiText('未知')
    }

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
      apiFn: fetchGetUserList,
      apiParams: { current: 1, size: 20, ...searchForm.value },
      columnsFactory: () => [
        { type: 'index', width: 70, label: uiText('序号') },
        {
          prop: 'userName',
          label: uiText('用户名'),
          minWidth: 176,
          formatter: (row: UserListItem) =>
            h('div', { class: 'flex items-center gap-2' }, [
              h(ElAvatar, { size: 32, src: row.avatar || undefined, class: 'shrink-0' }, () =>
                row.userName.slice(0, 1).toUpperCase()
              ),
              h('span', { class: 'truncate', title: row.userName }, row.userName)
            ])
        },
        {
          prop: 'realName',
          label: uiText('姓名'),
          minWidth: 110,
          formatter: (row: UserListItem) => row.realName || '—'
        },
        {
          prop: 'schoolName',
          label: uiText('所属学校'),
          minWidth: 186,
          showOverflowTooltip: true,
          formatter: (row: UserListItem) => row.schoolName || '—'
        },
        {
          prop: 'userGender',
          label: uiText('性别'),
          width: 90,
          formatter: (row) => GENDER_LABELS[row.userGender] || uiText('未知')
        },
        { prop: 'nickName', label: uiText('昵称'), minWidth: 140 },
        { prop: 'userPhone', label: uiText('手机号'), minWidth: 140 },
        { prop: 'userEmail', label: uiText('邮箱'), minWidth: 200 },
        {
          prop: 'status',
          label: uiText('状态'),
          width: 100,
          formatter: (row) => {
            const config = getUserStatusConfig(row.status)
            return h(ElTag, { type: config.type }, () => config.text)
          }
        },
        {
          prop: 'userRoles',
          label: uiText('角色权限'),
          minWidth: 180,
          formatter: (row: UserListItem) =>
            row.userRoles.length
              ? h(
                  'div',
                  { class: 'flex flex-wrap gap-1' },
                  row.userRoles.map((role) => {
                    const item = options.value.roles.find((r) => r.code === role)
                    return h(
                      ElTag,
                      { key: role, type: item?.status === 'disabled' ? 'info' : 'primary' },
                      () =>
                        roleTitle(role, item?.name) +
                        (item?.status === 'disabled' ? uiText('（已停用）') : '')
                    )
                  })
                )
              : h('span', { class: 'text-g-500' }, uiText('未分配'))
        },
        {
          prop: 'createTime',
          label: uiText('创建时间'),
          minWidth: 180,
          sortable: true,
          formatter: (row: UserListItem) => formatDateTime(row.createTime)
        },
        {
          prop: 'updateTime',
          label: uiText('更新时间'),
          minWidth: 180,
          sortable: true,
          formatter: (row: UserListItem) => formatDateTime(row.updateTime)
        },
        {
          prop: 'operation',
          label: uiText('操作'),
          width: 120,
          fixed: 'right',
          formatter: (row: UserListItem) =>
            h('div', { class: 'flex items-center' }, [
              h(ArtButtonTable, { type: 'edit', onClick: () => showDialog('edit', row) }),
              row.status === 'enabled' && row.id !== userStore.info.userId
                ? h(ArtButtonTable, { type: 'delete', onClick: () => disableUser(row) })
                : null
            ])
        }
      ]
    }
  })

  const handleSearch = (params: Api.SystemManage.UserSearchParams) => {
    replaceSearchParams(params)
    getData()
  }

  const showDialog = (type: DialogType, row?: UserListItem) => {
    void loadOptions()
    dialogType.value = type
    currentUserData.value = row ? { ...row } : {}
    dialogVisible.value = true
  }

  const handleDialogSubmit = async (payload: Api.SystemManage.UserMutation) => {
    saving.value = true
    try {
      if (dialogType.value === 'add') {
        await fetchCreateUser(payload)
        await refreshCreate()
        ElMessage.success(uiText('用户新增成功'))
      } else {
        await fetchUpdateUser(currentUserData.value.id!, payload)
        await refreshUpdate()
        ElMessage.success(uiText('用户更新成功'))
      }
      dialogVisible.value = false
      currentUserData.value = {}
    } catch (error) {
      ElMessage.error(getErrorMessage(error, uiText('保存用户失败')))
    } finally {
      saving.value = false
    }
  }

  const disableUser = async (row: UserListItem) => {
    try {
      await ElMessageBox.confirm(
        uiText('确定要注销用户“{0}”吗？注销后将无法登录。', row.userName),
        uiText('注销用户'),
        {
          confirmButtonText: uiText('确定注销'),
          cancelButtonText: uiText('取消'),
          type: 'warning'
        }
      )
      await fetchDeleteUser(row.id)
      await refreshRemove()
      ElMessage.success(uiText('用户已注销'))
    } catch (error) {
      if (error === 'cancel' || error === 'close') return
      ElMessage.error(getErrorMessage(error, uiText('注销用户失败')))
    }
  }

  const getErrorMessage = (error: unknown, fallback: string) => {
    const message = (error as { response?: { data?: { message?: string | string[] } } })?.response
      ?.data?.message
    return Array.isArray(message) ? message.join('；') : message || fallback
  }
</script>
