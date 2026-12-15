<template>
  <section class="turn-memory" :aria-label="uiText('问答记忆')">
    <header>
      <h3>{{ uiText('本轮引用的历史问答') }}</h3>
      <ElButton v-if="editable" link type="primary" @click="openEditor">{{
        uiText('管理本条记忆')
      }}</ElButton>
    </header>
    <div class="policy">
      <span>{{
        record.excluded
          ? uiText('已排除记忆')
          : record.shared
            ? uiText('本机共享')
            : uiText('本次对话')
      }}</span>
      <span v-if="record.correctedAnswer">{{ uiText('已更正') }}</span>
    </div>
    <p v-if="record.sourceInvalidated && record.excluded" class="empty">
      {{ uiText('本轮使用的历史问答已变更，系统已暂停使用这条记忆。') }}
    </p>
    <p v-if="!record.memoryReferences?.length" class="empty">
      {{
        record.memoryReferences
          ? uiText('本轮没有标明引用的历史问答。')
          : uiText('本轮未记录历史问答引用。')
      }}
    </p>
    <ul v-else class="references">
      <li v-for="(source, index) in record.memoryReferences" :key="source.id || index">
        <template v-if="source.available">
          <div class="source-heading">
            <strong>{{
              source.deviceNumber
                ? uiText('本机第 {0} 问', source.deviceNumber)
                : uiText('历史提问')
            }}</strong>
            <ElButton
              v-if="canBrowse && source.id && source.sessionId"
              link
              type="primary"
              @click="emit('open-source', source)"
              >{{ uiText('查看原记录') }}</ElButton
            >
          </div>
          <p>{{ source.question || uiText('提问原文未记录') }}</p>
          <details v-if="source.usedAnswerAvailable && source.answer"
            ><summary>{{ uiText('当时参考的回答') }}</summary
            ><p>{{ source.answer }}</p></details
          >
          <p v-else-if="source.usedAnswerAvailable === false" class="empty">{{
            uiText('当时参考的答复未留存。')
          }}</p>
        </template>
        <span v-else class="empty"
          >{{ source.deviceNumber ? uiText('本机第 {0} 问 · ', source.deviceNumber) : ''
          }}{{ uiText('原记录不可用') }}</span
        >
      </li>
    </ul>

    <ElDialog
      v-if="editable"
      v-model="editing"
      :title="uiText('管理本条记忆')"
      width="min(540px, 94vw)"
      append-to-body
      destroy-on-close
      :close-on-click-modal="false"
      :show-close="!saving"
      :close-on-press-escape="!saving"
    >
      <ElForm label-position="top" @submit.prevent>
        <ElFormItem :label="uiText('记忆使用范围')">
          <ElRadioGroup
            v-model="draft.scope"
            :aria-label="uiText('记忆使用范围')"
            :disabled="saving"
          >
            <ElRadio value="private">{{ uiText('本次对话') }}</ElRadio>
            <ElRadio value="shared" :disabled="record.status !== 'completed'">{{
              uiText('本机共享')
            }}</ElRadio>
            <ElRadio value="excluded">{{ uiText('排除记忆') }}</ElRadio>
          </ElRadioGroup>
          <p v-if="draft.scope === 'shared'" class="hint">{{
            uiText('这条问答可用于同一学校、同一设备上其他访客的回答。')
          }}</p>
          <p v-else-if="draft.scope === 'excluded'" class="hint">{{
            uiText('保留原始记录，后续回答会跳过这条记忆。')
          }}</p>
        </ElFormItem>
        <ElFormItem :label="uiText('更正后的回答')">
          <ElInput
            v-model="draft.correction"
            type="textarea"
            :rows="5"
            :maxlength="12000"
            show-word-limit
            :aria-label="uiText('更正后的回答')"
            :disabled="saving"
            :placeholder="uiText('填写供后续回答采用的更正内容。')"
          />
          <p v-if="record.sourceInvalidated && draft.scope !== 'excluded'" class="hint">
            {{ uiText('历史来源已变更，请核实并提交独立于原回答的更正内容。') }}
          </p>
        </ElFormItem>
      </ElForm>
      <template #footer>
        <div class="actions">
          <ElButton type="danger" link :disabled="saving" @click="remove">{{
            uiText('删除记忆')
          }}</ElButton>
          <div
            ><ElButton :disabled="saving" @click="editing = false">{{ uiText('取消') }}</ElButton
            ><ElButton type="primary" :loading="saving" :disabled="needsCorrection" @click="save">{{
              uiText('保存')
            }}</ElButton></div
          >
        </div>
      </template>
    </ElDialog>
  </section>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { computed, reactive, ref } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import {
    deleteTurnMemory,
    updateTurnMemory,
    type TurnDetailRecord,
    type MemoryReference,
    type MemoryChange
  } from '@/api/conversation-records'
  import { schoolError } from '@/views/school/shared/school-data'

  const props = defineProps<{ record: TurnDetailRecord; canBrowse: boolean; example: boolean }>()
  const emit = defineEmits<{ 'open-source': [source: MemoryReference]; updated: []; deleted: [] }>()
  const editable = computed(
    () => !!props.record.canManage && props.record.deviceId != null && !props.example
  )
  const editing = ref(false)
  const saving = ref(false)
  const draft = reactive({ scope: 'private', correction: '' })
  const needsCorrection = computed(
    () =>
      !!props.record.sourceInvalidated &&
      draft.scope !== 'excluded' &&
      (!draft.correction.trim() || draft.correction.trim() === props.record.answer)
  )

  function openEditor() {
    if (!editable.value) return
    draft.scope = props.record.excluded ? 'excluded' : props.record.shared ? 'shared' : 'private'
    draft.correction = props.record.correctedAnswer || ''
    editing.value = true
  }
  async function save() {
    const { record } = props
    if (!editable.value || record.deviceId == null || saving.value || needsCorrection.value) return
    const change: MemoryChange = {}
    const excluded = draft.scope === 'excluded'
    const shared = draft.scope === 'shared'
    const correction = draft.correction.trim() || null
    if (excluded !== !!record.excluded) change.excluded = excluded
    if (shared !== !!record.shared) change.shared = shared
    const restoring = record.sourceInvalidated && record.excluded && !excluded
    if (restoring || correction !== (record.correctedAnswer || null)) {
      change.correctedAnswer = correction
    }
    if (!Object.keys(change).length) {
      editing.value = false
      return
    }
    saving.value = true
    try {
      await updateTurnMemory(record.deviceId, record.id, change)
      ElMessage.success(uiText('问答记忆已更新'))
      editing.value = false
      emit('updated')
    } catch (error) {
      ElMessage.error(schoolError(error, uiText('问答记忆保存失败')))
    } finally {
      saving.value = false
    }
  }
  async function remove() {
    const { record } = props
    if (!editable.value || record.deviceId == null || saving.value) return
    saving.value = true
    try {
      try {
        await ElMessageBox.confirm(
          uiText(
            '删除本机第 {0} 问的原文和回答？此操作无法撤销，后续问答的编号保持原值。',
            record.deviceNumber
          ),
          uiText('删除问答记忆'),
          {
            type: 'warning',
            confirmButtonText: uiText('删除记忆'),
            cancelButtonText: uiText('取消')
          }
        )
      } catch {
        return
      }
      await deleteTurnMemory(record.deviceId, record.id)
      ElMessage.success(uiText('问答记忆已删除'))
      editing.value = false
      emit('deleted')
    } catch (error) {
      ElMessage.error(schoolError(error, uiText('问答记忆删除失败')))
    } finally {
      saving.value = false
    }
  }
</script>
<style scoped>
  .turn-memory {
    padding-top: 18px;
    margin-top: 18px;
    border-top: 1px solid var(--el-border-color-lighter);
  }

  header,
  .actions,
  .source-heading {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 10px;
    align-items: center;
    justify-content: space-between;
  }

  h3,
  p,
  ul {
    margin: 0;
  }

  h3 {
    font-size: 16px;
  }

  .references {
    display: grid;
    gap: 8px;
    padding: 0;
    list-style: none;
  }

  .references li {
    padding: 10px 14px;
    border: 1px solid var(--el-border-color-light);
    border-radius: 8px;
  }

  .references p {
    margin-top: 5px;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }

  .references details {
    margin-top: 7px;
  }

  .references summary {
    width: fit-content;
    font-size: 13px;
    color: var(--el-text-color-regular);
    cursor: pointer;
  }

  .policy {
    display: flex;
    gap: 6px;
    margin-block: 8px 12px;
  }

  .policy span {
    padding: 2px 7px;
    font-size: 12px;
    color: var(--el-text-color-regular);
    background: var(--el-fill-color-light);
    border-radius: 4px;
  }

  .source-heading strong {
    font-size: 13px;
  }

  .hint,
  .empty {
    font-size: 13px;
    color: var(--el-text-color-regular);
  }

  .hint {
    flex-basis: 100%;
  }
</style>
