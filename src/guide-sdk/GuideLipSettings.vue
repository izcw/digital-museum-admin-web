<script setup lang="ts">
  defineProps<{
    version?: string
    driverState?: string
    driverHint?: string
    hasChoices: boolean
    uiText: (label: string) => string
  }>()
  const speechMotion = defineModel<'auto' | 'idle' | 'speaking'>('motion', { required: true })
  const lipQuality = defineModel<'basic' | 'balanced' | 'detail'>('quality', { required: true })
  const inspectMouth = defineModel<boolean>('inspect', { required: true })
</script>
<template>
  <aside class="lip-controls" aria-label="OpenLipSync">
    <div class="lip-toolbar">
      <span class="lip-title" :data-state="driverState" :title="driverHint">
        OpenLipSync
        <b v-if="version">v{{ version }}</b>
      </span>
      <select v-if="hasChoices" v-model="speechMotion" :aria-label="uiText('播报动作')">
        <option value="auto">{{ uiText('自动动作') }}</option>
        <option value="speaking">{{ uiText('抬手讲解') }}</option>
        <option value="idle">{{ uiText('自然站立') }}</option>
      </select>
      <select v-model="lipQuality" :aria-label="uiText('口型合成方案')">
        <option value="basic">{{ uiText('唇部形变') }}</option>
        <option value="balanced">{{ uiText('素材融合') }}</option>
        <option value="detail">{{ uiText('精细渲染') }}</option>
      </select>
      <button type="button" :aria-pressed="inspectMouth" @click="inspectMouth = !inspectMouth">
        {{ uiText('嘴部对比') }}
      </button>
    </div>
    <slot />
  </aside>
</template>
<style scoped>
  .lip-controls {
    width: 100%;
    box-sizing: border-box;
    font:
      500 clamp(11px, 1.06cqw, 14px) / 1.4 system-ui,
      sans-serif;
    color: var(--el-text-color-primary, #203046);
    background: var(--el-bg-color, #fff);
    border: 1px solid var(--el-border-color-lighter, #dfe7ed);
    border-radius: 12px;
    box-shadow: 0 6px 20px #273c581a;
  }

  .lip-toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    padding: 6px;
  }

  .lip-title {
    padding-inline: 6px;
    font-weight: 650;
    letter-spacing: -0.025em;
  }

  .lip-title b {
    font:
      600 0.93em/1.4 ui-monospace,
      monospace;
    color: var(--el-color-primary, #3070cc);
    letter-spacing: normal;
  }

  .lip-title::before {
    display: inline-block;
    width: 7px;
    height: 7px;
    margin-inline-end: 6px;
    vertical-align: 0.12em;
    content: '';
    background: var(--el-text-color-placeholder, #adb5c2);
    border-radius: 50%;
  }

  .lip-title[data-state='ready']::before {
    background: var(--el-color-success, #2a996e);
  }

  .lip-title[data-state='fallback']::before {
    background: var(--el-color-warning, #c98627);
  }

  .lip-controls :is(select, button) {
    height: 30px;
    padding: 0 6px;
    font: inherit;
    color: inherit;
    cursor: pointer;
    background: var(--el-fill-color-light, #f3f6f9);
    border: 1px solid transparent;
    border-radius: 7px;
  }

  .lip-controls button[aria-pressed='true'],
  .lip-controls :is(button, select):hover {
    color: var(--el-color-primary, #3070cc);
    background: var(--el-color-primary-light-9, #ebf4ff);
    border-color: var(--el-color-primary-light-7, #b8d6ff);
  }

  .lip-controls small {
    display: block;
    max-width: 24em;
    padding: 0 10px 8px;
    font-size: 12px;
    color: var(--el-color-warning-dark-2, #a76411);
  }

  @container kiosk-stage (max-width: 960px) {
    .lip-toolbar {
      gap: 3px;
    }

    .lip-title {
      padding-inline: 3px;
    }
  }

  @container kiosk-stage (max-width: 560px) {
    .lip-title {
      flex-basis: 100%;
    }

    .lip-toolbar {
      gap: 3px;
      padding: 3px;
    }

    .lip-controls :is(select, button) {
      height: 24px;
      padding: 0 2px;
    }
  }
</style>
