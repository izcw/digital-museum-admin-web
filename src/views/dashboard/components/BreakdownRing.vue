<template>
  <div v-if="items.some((item) => item.value > 0)" class="breakdown">
    <div class="ring-plot">
      <ArtRingChart
        :data="items"
        :colors="palette"
        :radius="['71%', '88%']"
        :show-tooltip="false"
        :border-radius="4"
        height="168px"
      />
      <div class="ring-center">
        <strong>{{ center }}</strong>
        <small>{{ label }}</small>
      </div>
    </div>
    <div class="ring-legend">
      <div v-for="(slice, i) in items" :key="i" class="legend-line">
        <i :style="{ background: palette[i] }"></i>
        <span class="clip" :title="slice.name">{{ slice.name }}</span>
        <strong>{{ format(slice.value) }}</strong>
      </div>
    </div>
  </div>
  <ElEmpty v-else description="暂无数据" :image-size="68" />
</template>

<script setup lang="ts">
  import type { Slice } from '@/api/dashboard'
  import { useSettingStore } from '@/store/modules/setting'
  import { format } from '../metrics'

  const props = defineProps<{ items: Slice[]; center: string; label: string; colors?: string[] }>()
  const setting = useSettingStore()
  const palette = computed(
    () => props.colors || [setting.systemThemeColor, '#16c6a8', '#ffaf20', '#fa8a6c', '#86b7fb']
  )
</script>
