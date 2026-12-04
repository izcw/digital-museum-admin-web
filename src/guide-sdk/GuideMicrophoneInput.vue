<template>
  <div class="mic-input">
    <label>
      <span>输入设备</span>
      <select v-model="selected" aria-label="录音麦克风" :disabled="disabled" @focus="refresh">
        <option value="">浏览器默认麦克风</option>
        <option v-for="input in inputs" :key="input.deviceId" :value="input.deviceId">
          {{ input.label }}
        </option>
        <option v-if="missing" :value="selected">上次选择的麦克风（当前未列出）</option>
      </select>
    </label>
    <div v-if="activeLabel" class="mic-level">
      <span :title="activeLabel">{{ activeLabel }}</span>
      <meter min="0" max="1" :value="level" aria-label="麦克风输入电平" />
    </div>
  </div>
</template>

<script setup lang="ts">
  import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
  const selected = defineModel<string>({ required: true })
  const props = defineProps<{ disabled: boolean; activeLabel: string; level: number }>()
  const inputs = shallowRef<MediaDeviceInfo[]>([])
  const missing = computed(
    () => selected.value && !inputs.value.some((input) => input.deviceId === selected.value)
  )
  const devices = navigator.mediaDevices
  let revision = 0
  async function refresh() {
    const current = ++revision
    try {
      const devicesList = await devices?.enumerateDevices()
      if (current !== revision || !devicesList) return
      inputs.value = devicesList.filter(
        (input) =>
          input.kind === 'audioinput' &&
          input.label &&
          input.deviceId &&
          !['default', 'communications'].includes(input.deviceId)
      )
    } catch {
      // Permission and availability errors are reported when the operator starts recording.
    }
  }
  onMounted(() => {
    void refresh()
    devices?.addEventListener?.('devicechange', refresh)
  })
  watch(
    () => props.activeLabel,
    (label) => {
      if (label) void refresh()
    }
  )
  onBeforeUnmount(() => {
    revision++
    devices?.removeEventListener?.('devicechange', refresh)
  })
</script>

<style scoped>
  .mic-input {
    display: grid;
    gap: 6px;
    width: 100%;
    min-width: 0;
    font-size: 13px;
    text-align: start;
  }

  .mic-input label,
  .mic-level {
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
  }

  .mic-input select {
    flex: 1;
    min-width: 0;
    height: 34px;
    padding-inline: 9px;
    font: inherit;
    color: var(--panel-text);
    text-overflow: ellipsis;
    background: var(--panel-surface);
    border: 1px solid var(--panel-line);
    border-radius: 7px;
  }

  .mic-input select:focus-visible {
    outline: 2px solid var(--panel-accent);
    outline-offset: 2px;
  }

  .mic-level span {
    overflow: hidden;
    font-size: 12px;
    color: var(--el-text-color-secondary, #68788b);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .mic-level meter {
    flex: 0 0 30%;
    height: 12px;
  }
</style>
