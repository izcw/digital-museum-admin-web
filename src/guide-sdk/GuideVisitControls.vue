<script setup lang="ts">
  import { ref } from 'vue'

  const props = defineProps<{
    resumeCode?: string
    canResume: boolean
    disabled?: boolean
    translate?: (text: string) => string
    lock: () => void | Promise<void>
    resume: (code: string) => Promise<void>
  }>()
  const tr = (text: string) => props.translate?.(text) ?? text
  const code = ref('')
  const showCode = ref(false)
  const pending = ref(false)
  const error = ref('')

  function onToggle(event: Event) {
    if ((event.currentTarget as HTMLDetailsElement).open) return
    showCode.value = false
    code.value = ''
    error.value = ''
  }

  async function changeVisit(restore: boolean) {
    if (pending.value || props.disabled || (restore && !code.value.trim())) return
    error.value = ''
    pending.value = true
    try {
      if (restore) await props.resume(code.value.trim())
      else await props.lock()
      code.value = ''
      showCode.value = false
    } catch (e) {
      error.value = e instanceof Error ? e.message : tr('操作未完成，请重试。')
    } finally {
      pending.value = false
    }
  }
</script>

<template>
  <details v-if="resumeCode || canResume" class="visit-controls" @toggle="onToggle">
    <summary>{{ tr('访客会话') }}</summary>
    <div class="visit-content">
      <div v-if="resumeCode" class="visit-actions">
        <button type="button" :aria-expanded="showCode" @click="showCode = !showCode">
          {{ tr(showCode ? '隐藏续聊码' : '查看本次续聊码') }}
        </button>
        <button type="button" :disabled="disabled || pending" @click="changeVisit(false)">
          {{ tr('结束本次对话') }}
        </button>
      </div>
      <output v-if="showCode && resumeCode">{{ resumeCode }}</output>
      <form v-if="canResume" @submit.prevent="changeVisit(true)">
        <input
          v-model.trim="code"
          type="password"
          :aria-label="tr('续聊码')"
          autocomplete="off"
          maxlength="32"
          :placeholder="tr('输入本机续聊码')"
        />
        <button :disabled="!code || disabled || pending">{{ tr('继续对话') }}</button>
      </form>
      <p v-if="error" role="alert">{{ error }}</p>
    </div>
  </details>
</template>

<style scoped>
  .visit-controls {
    width: 100%;
    font-size: 13px;
    color: #475569;
  }

  summary {
    width: fit-content;
    cursor: pointer;
  }

  .visit-content {
    display: grid;
    gap: 8px;
    margin-top: 8px;
  }

  .visit-actions,
  form {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  button,
  input {
    padding: 5px 9px;
    font: inherit;
    color: inherit;
    background: white;
    border: 1px solid #d8e0ea;
    border-radius: 8px;
  }

  input {
    flex: 1;
    min-width: 0;
  }

  button {
    cursor: pointer;
  }

  button:disabled {
    cursor: default;
    opacity: 0.55;
  }

  output {
    font-family: monospace;
    letter-spacing: 0.12em;
  }

  p {
    margin: 0;
    color: #b42318;
  }
</style>
