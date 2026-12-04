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
  const pending = ref(false)
  const error = ref('')

  function onToggle(event: Event) {
    if ((event.currentTarget as HTMLDetailsElement).open) return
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
    } catch (e) {
      error.value = e instanceof Error ? e.message : tr('操作未完成，请重试。')
    } finally {
      pending.value = false
    }
  }
</script>

<template>
  <div v-if="resumeCode || canResume" class="visit-controls">
    <p v-if="resumeCode" class="current-code"
      >{{ tr('续聊码') }} <output>{{ resumeCode }}</output></p
    >
    <details @toggle="onToggle">
      <summary>
        {{ tr('续聊与结束') }}
      </summary>
      <div class="visit-content">
        <small>{{ tr('结束当前对话后，可在本机输入续聊码继续之前的对话。') }}</small>
        <div v-if="resumeCode" class="visit-actions">
          <button type="button" :disabled="disabled || pending" @click="changeVisit(false)">
            {{ tr('结束本次对话') }}
          </button>
        </div>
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
  </div>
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

  .current-code {
    margin: 0 0 6px;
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

  p[role='alert'] {
    margin: 0;
    color: #b42318;
  }
</style>
