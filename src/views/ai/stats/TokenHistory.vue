<template>
  <section class="token-history">
    <section class="history-card usage-bars">
      <header
        ><h3>{{ uiText('Token 用量') }}</h3>
        <div class="controls">
          <ElRadioGroup v-model="period" size="small" :aria-label="uiText('统计粒度')">
            <ElRadioButton v-for="p in periods" :key="p" :value="p">{{
              p === '每日' ? uiText('最近一周') : uiText('最近一年')
            }}</ElRadioButton>
          </ElRadioGroup>
        </div>
      </header>
      <p class="usage-total"
        ><small>{{ uiText('历史累计 Token') }}</small> <strong>{{ display(total) }}</strong></p
      >
      <UsageTrend
        bars
        :data="chart.map((x) => x.value)"
        :labels="chart.map((x) => x.label)"
        :label="uiText(period) + ' Token'"
      />
    </section>
    <section class="history-card heatmap">
      <header
        ><h3>{{ uiText('调用热力图') }}</h3
        ><small>{{ uiText('{0} – {1} · 北京时间', calendar[0].day, history.asOf) }}</small></header
      >
      <div class="scroll"
        ><div class="calendar">
          <span
            v-for="(name, i) in weekdays"
            :key="name"
            class="weekday"
            :style="{ gridColumn: 1, gridRow: i + 2 }"
            >{{ name }}</span
          >
          <template v-for="(cell, i) in calendar" :key="cell.day">
            <small
              v-if="
                i % 7 === 0 && (i === 0 || cell.day.slice(5, 7) !== calendar[i - 7].day.slice(5, 7))
              "
              :style="{ gridColumn: column(i), gridRow: 1 }"
              >{{ monthLabel(Number(cell.day.slice(5, 7))) }}</small
            >
            <span
              class="cell"
              tabindex="0"
              :data-level="level(cell)"
              :aria-label="description(cell)"
              :style="{ gridColumn: column(i), gridRow: (i % 7) + 2 }"
              @mouseenter="showDay($event, cell)"
              @mouseleave="hideDay($event)"
              @focus="showDay($event, cell)"
              @blur="hideDay($event)"
              @keydown.esc="hoverDay = undefined"
            />
          </template> </div
      ></div>
      <div class="legend"
        ><span>{{ uiText('少') }}</span
        ><i v-for="n in 5" :key="n" :data-level="n - 1" /><span>{{ uiText('多') }}</span
        ><i data-level="unknown" /><span>{{ uiText('用量未记录') }}</span></div
      >
      <ElTooltip
        virtual-triggering
        :virtual-ref="anchor"
        :visible="!!hoverDay"
        :content="hoverDay ? description(hoverDay) : ''"
        placement="top"
        :enterable="false"
      />
      <footer>
        <div
          ><strong>{{ display(measuredDays.length || !activeDays ? rangeTotal : null) }}</strong
          ><small>{{ uiText('区间累计 Token') }}</small></div
        >
        <div
          ><strong>{{ display(measuredDays.length || !activeDays ? peak : null) }}</strong
          ><small>{{ uiText('单日峰值 Token') }}</small></div
        >
        <div
          ><strong>{{ activeDays }}</strong
          ><small>{{ uiText('有问答的天数') }}</small></div
        >
      </footer>
    </section>
  </section>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { displayLanguage } from '@/locales/languages'
  import { LanguageEnum } from '@/enums/appEnum'
  import { computed, ref, shallowRef } from 'vue'
  import type { TokenDay, UsageSummary } from '@/api/conversation-records'
  import UsageTrend from './UsageTrend.vue'

  const props = defineProps<{
    history: NonNullable<UsageSummary['tokenHistory']>
    total: number | null
  }>()
  const months = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' })
  const monthLabel = (month: number) =>
    displayLanguage.value === LanguageEnum.EN
      ? months.format(Date.UTC(2000, month - 1, 1))
      : uiText('{0}月', month)
  const periods = ['每日', '每月'] as const
  const period = ref<(typeof periods)[number]>('每日')
  const anchor = shallowRef<HTMLElement>()
  const hoverDay = shallowRef<TokenDay>()
  function showDay(event: Event, day: TokenDay) {
    anchor.value = event.currentTarget as HTMLElement
    hoverDay.value = day
  }
  function hideDay(event: Event) {
    if (anchor.value === event.currentTarget) hoverDay.value = undefined
  }
  const weekdays = [
    uiText('一'),
    uiText('二'),
    uiText('三'),
    uiText('四'),
    uiText('五'),
    uiText('六'),
    uiText('日')
  ]
  const dayMs = 86400000
  const dateKey = (ms: number) => new Date(ms).toISOString().slice(0, 10)
  const column = (i: number) => Math.floor(i / 7) + 2
  const byDay = computed(() => new Map(props.history.days.map((d) => [d.day, d])))
  function bucket(day: string): TokenDay {
    return byDay.value.get(day) ?? { day, turns: 0, tokenTurns: 0, tokens: 0 }
  }
  function measured(d: TokenDay) {
    return d.turns === 0 || d.tokenTurns > 0 ? d.tokens : null
  }
  const chart = computed(() => {
    if (period.value === '每月') {
      const sums = new Map<string, TokenDay>()
      for (const d of props.history.days) {
        const key = d.day.slice(0, 7)
        const sum = sums.get(key) ?? { day: key, tokens: 0, turns: 0, tokenTurns: 0 }
        sum.tokens += d.tokens
        sum.turns += d.turns
        sum.tokenTurns += d.tokenTurns
        sums.set(key, sum)
      }
      const end = new Date(props.history.asOf)
      return Array.from({ length: 12 }, (_, i) => {
        const key = dateKey(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 11 + i, 1)).slice(
          0,
          7
        )
        const sum = sums.get(key)
        return { label: monthLabel(Number(key.slice(5))), value: sum ? measured(sum) : 0 }
      })
    }
    const end = Date.parse(props.history.asOf)
    return Array.from({ length: 7 }, (_, i) => {
      const day = dateKey(end - (6 - i) * dayMs)
      return { label: day.slice(5), value: measured(bucket(day)) }
    })
  })
  const calendar = computed(() => {
    const end = Date.parse(props.history.asOf)
    const offset = (new Date(end).getUTCDay() + 6) % 7
    const length = 25 * 7 + offset + 1
    return Array.from({ length }, (_, i) => bucket(dateKey(end - (length - 1 - i) * dayMs)))
  })
  const activeDays = computed(() => calendar.value.filter((d) => d.turns > 0).length)
  const measuredDays = computed(() => calendar.value.filter((d) => d.tokenTurns > 0))
  const rangeTotal = computed(() => measuredDays.value.reduce((sum, d) => sum + d.tokens, 0))
  const peak = computed(() => Math.max(0, ...measuredDays.value.map((d) => d.tokens)))
  function level(d: TokenDay) {
    if (measured(d) === null) return 'unknown'
    return d.tokens && peak.value ? Math.ceil(4 * Math.sqrt(d.tokens / peak.value)) : 0
  }
  const display = (n: number | null) => (n === null ? '—' : n.toLocaleString('zh-CN'))
  function description(d: TokenDay) {
    return (
      d.day +
      ' · ' +
      uiText(
        '{0} 轮问答 · {1}',
        d.turns,
        measured(d) === null ? uiText('Token 用量未记录') : display(d.tokens) + ' Token'
      ) +
      (d.tokenTurns < d.turns ? uiText('（{0} 轮有用量记录）', d.tokenTurns) : '')
    )
  }
</script>

<style scoped>
  header,
  .controls,
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }

  header {
    justify-content: space-between;
    margin-bottom: 14px;
  }

  h3,
  p {
    margin: 0;
  }

  h3 {
    font-size: 16px;
  }

  .token-history {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    align-items: stretch;
  }

  .usage-bars {
    flex: 1 1 390px;
  }

  .heatmap {
    box-sizing: border-box;
    flex: 1.15 1 420px;
    max-width: 600px;
  }

  .history-card {
    min-width: 0;
    padding: 18px;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 12px;
  }

  @media (width <= 600px) {
    .history-card {
      padding: 12px;
    }
  }

  .usage-total strong {
    margin-inline-start: 6px;
    font-size: 20px;
    font-variant-numeric: tabular-nums;
  }

  small,
  .weekday,
  .legend {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .scroll {
    overflow-x: auto;
  }

  .calendar {
    display: grid;
    grid-template-columns: 16px repeat(26, minmax(9px, 18px));
    gap: 3px;
    width: 100%;
    min-width: 328px;
    max-width: 562px;
  }

  .calendar:lang(en) {
    grid-template-columns: 29px repeat(26, minmax(9px, 18px));
  }

  .calendar small {
    justify-self: start;
    width: max-content;
    white-space: nowrap;
  }

  .weekday {
    align-self: center;
  }

  .cell,
  .legend i {
    border: 0;
    border-radius: 3px;
  }

  .cell {
    align-self: center;
    aspect-ratio: 1;
    padding: 0;
  }

  .cell:focus-visible,
  .cell:hover {
    outline: 2px solid var(--el-text-color-primary);
    outline-offset: -2px;
  }

  [data-level='0'] {
    background: var(--el-fill-color-light);
  }

  [data-level='1'] {
    background: #cce7ff;
  }

  [data-level='2'] {
    background: #81b8ff;
  }

  [data-level='3'] {
    background: #3678e8;
  }

  [data-level='4'] {
    background: #1148ad;
  }

  [data-level='unknown'] {
    background: repeating-linear-gradient(
      135deg,
      var(--el-fill-color-light) 0 3px,
      var(--el-border-color) 3px 5px
    );
  }

  .legend {
    gap: 4px;
    justify-content: flex-end;
    max-width: 562px;
    margin: 6px 0;
  }

  .legend i {
    width: 12px;
    height: 12px;
  }

  p {
    padding: 6px 0;
    font-size: 13px;
  }

  footer {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    justify-content: space-between;
    max-width: 562px;
    margin-top: 8px;
  }

  footer strong,
  footer small {
    display: block;
  }

  footer strong {
    margin-bottom: 4px;
    font-size: 20px;
  }
</style>
