<template>
  <div class="prompt-versions">
    <ElAlert
      :title="uiText('发布后生成新版本。数字人调试使用已发布的规则，每轮对话会记录所用版本。')"
      type="info"
      :closable="false"
    />
    <ElInput
      v-model="note"
      :placeholder="uiText('本次修改说明')"
      maxlength="300"
      style="margin: 12px 0"
    />
    <ArtListTable @refresh="emit('refresh')" :data="row.releases || []">
      <template #left>
        <ElButton
          v-ripple
          :loading="saving"
          :disabled="!note.trim() || !row.content?.trim()"
          @click="publish"
          >{{ uiText('发布规则版本') }}</ElButton
        >
      </template>
      <ElTableColumn :label="uiText('版本')" width="80"
        ><template #default="{ row: r }">V{{ r.version }}</template></ElTableColumn
      ><ElTableColumn prop="note" :label="uiText('说明')" />
      <ElTableColumn
        :label="uiText('操作')"
        :width="actionColumnWidth(2)"
        column-key="operation"
        fixed="right"
      >
        <template #default="{ row: r }">
          <ArtButtonTable icon="ri:file-copy-2-line" :label="uiText('对比')" @click="compare = r" />
          <ArtButtonTable
            type="edit"
            icon="ri:history-line"
            :label="uiText('恢复草稿')"
            @click="restore(r)"
          />
        </template>
      </ElTableColumn>
    </ArtListTable>
    <div v-if="compare" class="compare"
      ><section
        ><h4>V{{ compare.version }}</h4
        ><pre>{{ compare.config.content }}</pre></section
      ><section
        ><h4>{{ uiText('当前草稿') }}</h4
        ><pre>{{ row.content }}</pre>
      </section></div
    >
  </div>
</template>
<script setup lang="ts">
  import { actionColumnWidth } from '@/utils/table/columnLayout'
  import { uiText } from '@/locales/labels'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { clone, type ConfigRow, type Release } from './ai-store'
  const emit = defineEmits<{ refresh: [] }>()
  const props = defineProps<{ row: ConfigRow; persist: (row: ConfigRow) => Promise<boolean> }>()
  const saving = ref(false)
  const note = ref(''),
    compare = ref<Release>()
  async function publish() {
    if (saving.value) return
    const row = clone(props.row)
    const names = [
      ...new Set(
        Array.from(String(row.content).matchAll(/\{\{\s*([a-zA-Z_]\w*)\s*\}\}/g), (m) => m[1])
      )
    ]
    if (names.some((name) => !row.variableDefs?.some((v: any) => v.name === name)))
      return void ElMessage.warning(uiText('请先在规则编辑中保存变量定义'))
    const version = Math.max(0, ...(row.releases || []).map((r: Release) => r.version)) + 1
    row.releases ??= []
    row.releases.unshift({
      version,
      at: new Date().toISOString(),
      note: note.value.trim(),
      config: clone({
        content: row.content,
        variableDefs: row.variableDefs || [],
        scene: row.scene
      }),
      resolved: {}
    })
    row.version = `V${version}`
    row.publishedVersion = version
    row.updatedAt = new Date().toISOString()
    saving.value = true
    try {
      if (!(await props.persist(row))) return
      note.value = ''
      ElMessage.success(uiText('已发布 V{0}', version))
    } finally {
      saving.value = false
    }
  }
  async function restore(r: Release) {
    try {
      await ElMessageBox.confirm(
        uiText('使用 V{0} 覆盖草稿？不会改变已发布内容。', r.version),
        uiText('恢复草稿')
      )
      const updated = Object.assign(clone(props.row), clone(r.config), {
        updatedAt: new Date().toISOString()
      })
      if (await props.persist(updated)) ElMessage.success(uiText('已恢复草稿'))
    } catch {
      /* 用户取消 */
    }
  }
</script>
<style scoped>
  .prompt-versions {
    margin-top: 20px;
  }

  .compare {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-top: 16px;
  }

  .compare section {
    min-width: 0;
    padding: 12px;
    background: var(--el-fill-color-light);
  }

  pre {
    word-break: break-word;
    white-space: pre-wrap;
  }
</style>
