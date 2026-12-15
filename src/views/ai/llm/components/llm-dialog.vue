<template>
  <ElDialog
    v-model="dialogVisible"
    :title="type === 'add' ? uiText('新增模型') : uiText('编辑模型')"
    width="min(860px, 94vw)"
    :close-on-click-modal="false"
    align-center
  >
    <ElForm ref="formRef" :model="formData" :rules="rules" label-width="140px">
      <ElFormItem :label="uiText('配置名称')" prop="name"
        ><ElInput v-model="formData.name" maxlength="60"
      /></ElFormItem>
      <ElFormItem v-for="group in capabilityGroups" :key="group.key" :label="uiText(group.label)">
        <div class="capability-cards" role="group" :aria-label="uiText(group.label)">
          <label v-for="(icon, tag) in capabilityIcons" :key="tag" class="capability-card">
            <input v-model="formData[group.key]" type="checkbox" :value="tag" />
            <ElIcon class="capability-icon" aria-hidden="true"><component :is="icon" /></ElIcon>
            <span>{{ uiText(tag) }}</span>
            <ElIcon class="selection-mark" aria-hidden="true"><Check /></ElIcon>
          </label>
        </div>
      </ElFormItem>
      <ElFormItem :label="uiText('语言标签')">
        <ElSelect
          v-model="formData.languages"
          multiple
          clearable
          :placeholder="uiText('选择支持的语言')"
        >
          <ElOption v-for="tag in languageTags" :key="tag" :label="uiText(tag)" :value="tag" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem :label="uiText('模型标识')" prop="model"
        ><ElInput v-model="formData.model" :placeholder="uiText('服务提供方的模型标识')"
      /></ElFormItem>
      <ElFormItem :label="uiText('接口地址')" prop="baseUrl">
        <ElInput
          v-model="formData.baseUrl"
          :placeholder="uiText('请输入模型服务的完整接口地址')"
          autocomplete="off"
          clearable
        />
      </ElFormItem>
      <ElFormItem :label="uiText('连接协议')">
        <span>{{
          uiText(connectionProtocol(formData.baseUrl)) || uiText('输入接口地址后自动识别')
        }}</span>
      </ElFormItem>
      <ElFormItem label="API Key" prop="apiKey">
        <ElInput
          :model-value="editingKey ? formData.apiKey : keyPreview"
          :type="editingKey ? 'password' : 'text'"
          autocomplete="new-password"
          :placeholder="
            props.modelData?.apiKeyConfigured && !keyPreview
              ? uiText('请重新输入旧版密钥')
              : uiText('输入新的 API Key')
          "
          @focus="editingKey = true"
          @blur="editingKey = false"
          @update:model-value="formData.apiKey = $event"
        />
      </ElFormItem>
      <ElFormItem :label="uiText('连接测试')">
        <ElButton
          :loading="testing"
          :disabled="
            !formData.model || !formData.baseUrl || (!formData.apiKey && !formData.credentialToken)
          "
          @click="testDraft"
          >{{ uiText('测试连接') }}</ElButton
        >
        <span v-if="testResult" role="status" class="probe-result"
          >{{ connectionLabel(testResult) }} · {{ uiText(testResult.message) }}</span
        >
        <small v-if="formData.baseUrl === modelEndpoints.tts[0].value" class="probe-note">{{
          uiText('测试会合成一个字，按平台规则计费。')
        }}</small>
      </ElFormItem>
      <ElCollapse
        ><ElCollapseItem :title="uiText('高级调用设置')" name="advanced"
          ><ElFormItem v-if="formData.purpose === 'chat'" :label="uiText('最大输出 Token')"
            ><ElInputNumber v-model="formData.maxTokens" :min="1" :max="200000" /></ElFormItem
          ><ElFormItem v-if="formData.purpose === 'chat'" label="Temperature"
            ><ElInputNumber
              v-model="formData.temperature"
              :min="0"
              :max="2"
              :step="0.1" /></ElFormItem
          ><ElFormItem v-if="formData.purpose === 'chat'" label="Top P"
            ><ElInputNumber v-model="formData.topP" :min="0" :max="1" :step="0.1" /></ElFormItem
          ><ElFormItem :label="uiText('超时（秒）')"
            ><ElInputNumber v-model="formData.timeout" :min="1" :max="600" /></ElFormItem
          ><ElFormItem v-if="formData.purpose === 'chat'" :label="uiText('流式响应')"
            ><ElSwitch v-model="formData.stream" /></ElFormItem></ElCollapseItem
      ></ElCollapse>
      <ElFormItem :label="uiText('设为默认模型')"
        ><ElSwitch v-model="formData.isDefault" /></ElFormItem
      ><ElFormItem :label="uiText('可用状态')"
        ><ElSwitch
          v-model="formData.status"
          active-value="enabled"
          inactive-value="disabled" /></ElFormItem
      ><ElFormItem :label="uiText('备注')"
        ><ElInput v-model="formData.remark" type="textarea" :rows="2"
      /></ElFormItem> </ElForm
    ><template #footer
      ><ElButton :disabled="loading" @click="dialogVisible = false">{{ uiText('取消') }}</ElButton
      ><ElButton type="primary" :loading="loading" @click="handleSubmit">{{
        uiText('保存')
      }}</ElButton></template
    >
  </ElDialog>
</template>
<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { type FormInstance, type FormRules } from 'element-plus'
  import { maskModelKey, testModelConnection, type ConnectionResult } from '@/api/ai-models'
  import { connectionLabel } from '../../shared/model-connection'
  import { Check } from '@element-plus/icons-vue'
  import {
    capabilityGroups,
    capabilityIcons,
    orderedCapabilities,
    connectionProtocol
  } from '../types'
  import { languageTags, modelEndpoints, orderedModelLanguages } from '../../shared/ai-store'
  import type { LlmModel, LlmModelMutation } from '../types'

  interface Props {
    tts?: boolean
    visible: boolean
    type: 'add' | 'edit'
    modelData?: Partial<LlmModel>
    loading?: boolean
  }

  const props = withDefaults(defineProps<Props>(), { loading: false })
  const emit = defineEmits<{
    (e: 'update:visible', value: boolean): void
    (e: 'submit', payload: LlmModelMutation): void
  }>()

  const dialogVisible = computed({
    get: () => props.visible,
    set: (value) => {
      if (!props.loading) emit('update:visible', value)
    }
  })

  const createEmptyForm = (): LlmModelMutation => ({
    purpose: props.tts ? 'tts' : 'chat',
    inputCapabilities: [],
    outputCapabilities: [],
    languages: [],
    apiKeyConfigured: false,
    maskedKey: '',
    credentialToken: '',
    name: '',
    model: '',
    baseUrl: '',
    apiKey: '',
    maxTokens: 8192,
    temperature: 0.7,
    topP: 1,
    timeout: 60,
    stream: true,
    isDefault: false,
    status: 'enabled',
    remark: ''
  })

  const formRef = ref<FormInstance>()
  const formData = reactive<LlmModelMutation>(createEmptyForm())
  const editingKey = ref(false)
  const keyPreview = computed(() =>
    formData.apiKey ? maskModelKey(formData.apiKey.trim()) : formData.maskedKey || ''
  )
  const testing = ref(false)
  const testResult = ref<ConnectionResult>()
  let revision = 0
  watch(
    () => [
      props.visible,
      formData.apiKey,
      formData.baseUrl,
      formData.model,
      formData.credentialToken
    ],
    () => {
      revision++
      testing.value = false
      testResult.value = undefined
    },
    { flush: 'sync' }
  )
  async function testDraft() {
    if (testing.value) return
    const run = ++revision
    testing.value = true
    const result = await testModelConnection(formData)
    if (run === revision) {
      testing.value = false
      testResult.value = result
    }
  }
  const rules: FormRules<LlmModelMutation> = {
    name: [{ required: true, message: uiText('请输入配置名称'), trigger: 'blur' }],
    model: [{ required: true, message: uiText('请输入 Model'), trigger: 'blur' }],
    baseUrl: [
      { required: true, message: uiText('请输入接口地址'), trigger: 'blur' },
      {
        validator: (_rule, value, callback) => {
          callback(
            connectionProtocol(value)
              ? undefined
              : new Error(uiText('请输入完整的 HTTP(S) 或 WebSocket 接口地址'))
          )
        },
        trigger: 'blur'
      }
    ],

    maxTokens: [{ required: true, message: uiText('请输入 Max Tokens'), trigger: 'change' }],
    timeout: [{ required: true, message: uiText('请输入超时时间'), trigger: 'change' }],
    temperature: [{ required: true, message: uiText('请输入 Temperature'), trigger: 'change' }],
    topP: [{ required: true, message: uiText('请输入 Top P'), trigger: 'change' }]
  }

  watch(
    () => [props.visible, props.type, props.modelData] as const,
    ([visible]) => {
      if (!visible) return
      const nextData =
        props.type === 'edit' && props.modelData ? props.modelData : createEmptyForm()
      editingKey.value = false
      Object.assign(formData, createEmptyForm(), nextData, {
        apiKey: nextData.apiKey || '',
        inputCapabilities: [...(nextData.inputCapabilities ?? [])],
        outputCapabilities: [...(nextData.outputCapabilities ?? [])],
        languages: [...(nextData.languages ?? [])]
      })
      nextTick(() => formRef.value?.clearValidate())
    }
  )

  const handleSubmit = async () => {
    if (!formRef.value || !(await formRef.value.validate())) return
    emit('submit', {
      ...formData,
      languages: orderedModelLanguages(formData.languages),
      inputCapabilities: orderedCapabilities(formData.inputCapabilities),
      outputCapabilities: orderedCapabilities(formData.outputCapabilities),
      name: formData.name.trim(),
      model: formData.model.trim(),
      provider: connectionProtocol(formData.baseUrl),
      baseUrl: formData.baseUrl.trim().replace(/\/$/, ''),
      apiKey: (formData.apiKey || '').trim(),
      apiKeyConfigured: Boolean(formData.apiKey?.trim() || props.modelData?.apiKeyConfigured),
      remark: formData.remark.trim()
    })
  }
</script>

<style scoped lang="scss">
  .probe-result {
    margin-left: 10px;
  }

  .probe-note {
    width: 100%;
    color: var(--el-text-color-secondary);
  }

  .capability-cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(128px, 100%), 1fr));
    gap: 8px;
    width: 100%;
  }

  .capability-card {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 6px;
    align-items: flex-start;
    padding: 10px 12px;
    line-height: 1.4;
    color: var(--el-text-color-regular);
    cursor: pointer;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color);
    border-radius: 8px;

    &:hover {
      border-color: var(--el-color-primary-light-5);
    }

    &:has(input:checked) {
      color: var(--el-color-primary);
      background: var(--el-color-primary-light-9);
      border-color: var(--el-color-primary);
    }

    &:has(input:focus-visible) {
      outline: 2px solid var(--el-color-primary);
      outline-offset: 2px;
    }

    input {
      position: absolute;
      width: 1px;
      height: 1px;
      opacity: 0;
    }

    .capability-icon {
      font-size: 20px;
    }

    .selection-mark {
      position: absolute;
      top: 8px;
      right: 8px;
      visibility: hidden;
    }

    input:checked ~ .selection-mark {
      visibility: visible;
    }
  }

  :deep(input[type='password']::-ms-reveal),
  :deep(input[type='password']::-ms-clear) {
    display: none;
  }
</style>
