<template>
  <div ref="chartRef" class="trend" :style="{ height }" role="img" :aria-label="label" />
</template>

<script setup lang="ts">
  import { useChartComponent } from '@/hooks/core/useChart'
  import type { EChartsOption } from '@/plugins/echarts'
  import { getCssVar } from '@/utils/ui'

  const props = withDefaults(
    defineProps<{
      data: (number | null)[]
      labels: string[]
      label: string
      bars?: boolean
      height?: string
    }>(),
    { height: '224px' }
  )

  function options(): EChartsOption {
    return {
      color: [getCssVar('--el-color-primary')],
      grid: { top: 12, right: 16, bottom: 6, left: 4, containLabel: true },
      tooltip: { trigger: 'axis' },
      xAxis: {
        type: 'category',
        data: props.labels,
        boundaryGap: true,
        axisLabel: props.bars ? { interval: 0 } : undefined,
        axisTick: { show: false }
      },
      yAxis: {
        type: 'value',
        min: 0,
        splitLine: { lineStyle: { color: getCssVar('--el-border-color-lighter') } }
      },
      series: [
        {
          ...(props.bars
            ? { type: 'bar' as const, barMaxWidth: 48 }
            : { type: 'line' as const, symbol: 'circle', symbolSize: 7 }),
          name: props.label,
          data: props.data
        }
      ]
    }
  }

  const { chartRef } = useChartComponent({
    props,
    watchSources: [() => props.data, () => props.labels, () => props.label, () => props.bars],
    generateOptions: options
  })
</script>

<style scoped>
  .trend {
    width: 100%;
    min-width: 0;
  }
</style>
