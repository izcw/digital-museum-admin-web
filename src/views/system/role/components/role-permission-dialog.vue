<template>
  <ElDialog
    v-model="visible"
    :title="uiText('菜单权限 - {0}', roleTitle(roleData?.roleCode || '', roleData?.roleName))"
    width="560px"
    align-center
    class="el-dialog-border"
    :close-on-click-modal="false"
    @close="resetTree"
  >
    <ElAlert
      v-if="readOnly || roleData?.schoolScoped"
      :closable="false"
      type="info"
      class="mb-3"
      :title="
        readOnly
          ? uiText('平台管理员固定拥有全部权限')
          : uiText('仅可分配下列菜单，学校和设备数据仅限所属学校')
      "
    />
    <ElScrollbar v-loading="loading" max-height="56vh">
      <ElTree
        ref="treeRef"
        :data="menuTree"
        show-checkbox
        check-strictly
        node-key="menuId"
        :default-expand-all="isExpandAll"
        :props="treeProps"
        @check="handleTreeCheck"
      >
        <template #default="{ data }">
          <span>{{ formatMenuTitle(data.menuName) }}</span>
          <ElTag v-if="data.menuType === 'button'" class="ml-2" size="small" type="warning">
            {{ uiText('按钮') }}
          </ElTag>
        </template>
      </ElTree>
    </ElScrollbar>
    <template #footer>
      <ElButton :disabled="loading || saving" @click="toggleExpandAll">
        {{ isExpandAll ? uiText('全部收起') : uiText('全部展开') }}
      </ElButton>
      <ElButton
        v-if="!readOnly"
        :disabled="loading || saving || !menuTree.length"
        @click="toggleSelectAll"
      >
        {{ isSelectAll ? uiText('取消全选') : uiText('全部选择') }}
      </ElButton>
      <ElButton
        v-if="!readOnly"
        type="primary"
        :disabled="loading || !menuTree.length"
        :loading="saving"
        @click="savePermission"
        >{{ uiText('保存') }}</ElButton
      >
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { ElMessage } from 'element-plus'
  import { fetchGetRoleMenuIds, fetchUpdateRoleMenus } from '@/api/system-manage'
  import { linkedDeviceGrant, permissionTree, roleTitle } from '../../user/accounts'
  import { formatMenuTitle } from '@/utils/router'

  type RoleListItem = Api.SystemManage.RoleListItem
  type MenuListItem = Api.SystemManage.MenuListItem

  const props = withDefaults(defineProps<{ modelValue: boolean; roleData?: RoleListItem }>(), {
    modelValue: false,
    roleData: undefined
  })
  const emit = defineEmits<{
    (event: 'update:modelValue', value: boolean): void
    (event: 'success'): void
  }>()

  const visible = computed({
    get: () => props.modelValue,
    set: (value) => emit('update:modelValue', value)
  })
  const treeRef = ref()
  const menuTree = ref<MenuListItem[]>([])
  const loading = ref(false)
  const saving = ref(false)
  const isExpandAll = ref(true)
  const isSelectAll = ref(false)
  const readOnly = ref(false)
  const allowed = ref(new Set<number>())
  let version = 0
  const treeProps = { children: 'children', label: 'menuName' }

  const loadPermission = async () => {
    if (!props.roleData) return
    const request = ++version
    loading.value = true
    try {
      const permission = await fetchGetRoleMenuIds(props.roleData.roleId)
      if (request !== version) return
      readOnly.value = permission.readOnly
      allowed.value = new Set(permission.allowedMenuIds)
      menuTree.value = permissionTree(permission.tree, allowed.value, readOnly.value)
      await nextTick()
      treeRef.value?.setCheckedKeys(permission.menuIds)
      handleTreeCheck()
    } catch (error) {
      ElMessage.error(getErrorMessage(error, uiText('角色菜单权限加载失败')))
    } finally {
      if (request === version) loading.value = false
    }
  }
  watch(
    () => props.modelValue,
    (open) => open && loadPermission()
  )

  const savePermission = async () => {
    if (
      !props.roleData ||
      !treeRef.value ||
      readOnly.value ||
      !menuTree.value.length ||
      loading.value
    )
      return
    saving.value = true
    try {
      const menuIds = (treeRef.value.getCheckedKeys() as Array<string | number>).map(Number)
      await fetchUpdateRoleMenus(props.roleData.roleId, menuIds)
      ElMessage.success(uiText('菜单权限保存成功'))
      emit('success')
      visible.value = false
    } catch (error) {
      ElMessage.error(getErrorMessage(error, uiText('菜单权限保存失败')))
    } finally {
      saving.value = false
    }
  }
  const toggleExpandAll = () => {
    if (!treeRef.value) return
    Object.values(treeRef.value.store.nodesMap).forEach((node: any) => {
      node.expanded = !isExpandAll.value
    })
    isExpandAll.value = !isExpandAll.value
  }
  const toggleSelectAll = () => {
    if (!treeRef.value) return
    treeRef.value.setCheckedKeys(isSelectAll.value ? [] : [...allowed.value])
    isSelectAll.value = !isSelectAll.value
  }
  const handleTreeCheck = (changed?: MenuListItem) => {
    if (changed && props.roleData?.schoolScoped) {
      const link = linkedDeviceGrant(menuTree.value, treeRef.value.getCheckedKeys(), changed)
      if (link?.id && allowed.value.has(link.id)) {
        treeRef.value.setChecked(link.id, link.selected, false)
      }
    }
    const checked = treeRef.value?.getCheckedKeys() ?? []
    isSelectAll.value = allowed.value.size > 0 && checked.length === allowed.value.size
  }
  const resetTree = () => {
    version++
    readOnly.value = false
    allowed.value.clear()
    treeRef.value?.setCheckedKeys([])
    menuTree.value = []
    isSelectAll.value = false
  }
  const getErrorMessage = (error: unknown, fallback: string) => {
    const message = (error as { response?: { data?: { message?: string | string[] } } })?.response
      ?.data?.message
    return Array.isArray(message) ? message.join('；') : message || fallback
  }
</script>
