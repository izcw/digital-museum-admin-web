<template>
  <figure class="breakdown">
    <figcaption
      >{{ title }}<strong v-if="total !== undefined">{{ format(total) }}</strong></figcaption
    >
    <div v-if="sum > 0" class="strip" aria-hidden="true">
      <i
        v-for="(item, index) in parts"
        :key="item.label"
        :style="{
          flexGrow: known(item.value) ? item.value : 0,
          background: colors[index % colors.length]
        }"
      />
    </div>
    <dl>
      <div v-for="(item, index) in parts" :key="item.label">
        <dt><i :style="{ background: colors[index % colors.length] }" />{{ uiText(item.label) }}</dt
        ><dd>{{ format(item.value) }}</dd>
      </div>
    </dl>
  </figure>
</template>
<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { computed } from 'vue'
  import { known, knownSum, type ChartPart } from './analytics'
  const props = defineProps<{
    title: string
    parts: ChartPart[]
    format: (v: unknown) => string
    total?: number | null
  }>()
  const colors = ['#557aed', '#24a59a', '#a583da', '#df9560', '#77909e']
  const sum = computed(() => knownSum(props.parts.map((p) => p.value)) ?? 0)
</script>
<style scoped>
  .breakdown {
    min-width: 0;
    padding: 14px 16px;
    margin: 0;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 10px;
  }

  figcaption {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: baseline;
    justify-content: space-between;
    font-size: 14px;
    font-weight: 600;
  }

  figcaption strong {
    font-variant-numeric: tabular-nums;
  }

  .strip {
    display: flex;
    gap: 0;
    height: 7px;
    margin-top: 12px;
    overflow: hidden;
    border-radius: 8px;
  }

  .strip i {
    flex-basis: 0;
  }

  dl {
    display: grid;
    gap: 7px;
    margin: 12px 0 0;
    font-size: 12px;
  }

  dl div,
  dt {
    display: flex;
    gap: 7px;
    align-items: center;
  }

  dl div {
    justify-content: space-between;
  }

  dt {
    color: var(--el-text-color-regular);
  }

  dt i {
    width: 8px;
    height: 8px;
    border-radius: 2px;
  }

  dd {
    margin: 0;
    font-variant-numeric: tabular-nums;
  }
</style>
