<template>
  <span
    class="file-menu"
    @click.stop
    @dblclick.stop
    @keydown.stop
    @pointerdown.stop
    @mousedown.stop
    @dragstart.stop.prevent
  >
    <ElDropdown trigger="click" placement="bottom-end">
      <ArtButtonTable v-if="table" type="more" :label="resource.name + uiText(' 文件操作')" />
      <button
        v-else
        type="button"
        class="file-menu__trigger"
        :aria-label="resource.name + uiText(' 文件操作')"
      >
        <ElIcon aria-hidden="true"><MoreFilled /></ElIcon>
      </button>
      <template #dropdown>
        <ElDropdownMenu>
          <ElDropdownItem :icon="EditPen" @click="emit('edit')">
            {{
              ['text', 'markdown'].includes(resource.type) ? uiText('编辑正文') : uiText('编辑说明')
            }}
          </ElDropdownItem>
          <ElDropdownItem
            v-if="['解析失败', '等待解析', '待解析'].includes(resource.parseStatus)"
            :icon="Refresh"
            @click="emit('process')"
            >{{ uiText('重新解析') }}</ElDropdownItem
          >
          <ElDropdownItem
            :icon="ChatDotRound"
            :disabled="resource.status !== 'enabled' && resource.parseStatus !== '已完成'"
            @click="emit('participation')"
          >
            {{ resource.status === 'enabled' ? uiText('不参与问答') : uiText('参与问答') }}
          </ElDropdownItem>
          <ElDropdownItem divided class="file-menu__remove" :icon="Delete" @click="emit('remove')">
            {{ uiText('删除文件') }}
          </ElDropdownItem>
        </ElDropdownMenu>
      </template>
    </ElDropdown>
  </span>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { ChatDotRound, Delete, EditPen, MoreFilled, Refresh } from '@element-plus/icons-vue'
  import type { KnowledgeResource } from '../../shared/ai-store'

  defineProps<{ resource: KnowledgeResource; table?: boolean }>()
  const emit = defineEmits<{ edit: []; process: []; participation: []; remove: [] }>()
</script>

<style scoped>
  .file-menu {
    display: inline-flex;
    flex: none;
    vertical-align: middle;
  }

  .file-menu__trigger {
    display: inline-grid;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 0;
    font-size: 17px;
    color: var(--el-text-color-regular);
    cursor: pointer;
    background: transparent;
    border: 0;
    border-radius: 6px;
  }

  .file-menu__trigger:hover,
  .file-menu__trigger[aria-expanded='true'] {
    color: var(--el-text-color-primary);
    background: var(--el-fill-color-light);
  }

  .file-menu__trigger:focus-visible {
    outline: 2px solid var(--el-color-primary);
    outline-offset: -2px;
  }

  .file-menu__remove.el-dropdown-menu__item {
    color: var(--el-color-danger);
  }

  .file-menu__remove.el-dropdown-menu__item:focus {
    background: var(--el-color-danger-light-9);
  }

  @media (pointer: coarse) {
    .file-menu__trigger {
      width: 44px;
      height: 44px;
    }
  }
</style>
