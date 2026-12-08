<template>
  <section v-if="chart.rows.length" class="flow" aria-label="整轮流程耗时">
    <header
      ><strong>流程耗时</strong
      ><span
        >{{ running ? '进行中' : chart.complete ? '整轮' : '已记录' }}
        {{ exact(chart.total) }}</span
      ></header
    >
    <div
      ref="plot"
      class="plot"
      @wheel="wheel"
      :class="{ dragging: drag !== undefined }"
      @pointerdown="beginDrag"
      @pointermove="movePointer"
      @pointerup="endDrag"
      @pointercancel="cancelDrag"
      @lostpointercapture="cancelDrag"
      @contextmenu.prevent
      @pointerleave="clearSelection"
      @keydown.esc="clearSelection"
    >
      <div class="time-grid" aria-hidden="true" :style="gridStyle" />
      <div
        v-if="chart.zero > 0 && chart.zero >= start && chart.zero <= end"
        class="crosshair release"
        aria-label="结束录音，计时零点"
      >
        <i :style="{ left: pos(chart.zero) }" />
      </div>
      <div v-if="cursor !== undefined" class="crosshair" aria-hidden="true"
        ><i class="cursor" :style="{ left: pos(cursor) }"
      /></div>
      <i
        v-if="cursor !== undefined && cursorY !== undefined"
        class="cursor-horizontal"
        aria-hidden="true"
        :style="{ top: cursorY + '%' }"
      />
      <div class="row axis"
        ><span>阶段</span
        ><div ref="axis"
          ><i
            v-for="tick in ticks"
            :key="tick"
            :class="{ first: tick === start, last: tick === end }"
            :style="{ left: pos(tick) }"
            >{{ tickLabel(tick) }}</i
          ><b v-if="showZero" class="zero-label" :style="{ left: pos(chart.zero) }">0 s</b></div
        ></div
      >
      <div
        v-for="row in chart.rows"
        :key="row.label"
        class="row stage-row"
        :style="{ '--stage-color': stageStyle(row.label).color }"
      >
        <button
          type="button"
          class="stage-label"
          aria-haspopup="dialog"
          :aria-expanded="stageName === row.label"
          @click="openStage($event, row.label)"
          ><svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path :d="stageStyle(row.label).icon" /></svg
          >{{ row.label }}</button
        >
        <div class="lanes">
          <div v-for="(lane, i) in lanes(row.spans)" :key="i" class="track">
            <button
              v-for="s in lane.filter(visible)"
              :key="s.label + s.start"
              type="button"
              :aria-label="describe(s)"
              :class="{ point: s.start === s.end }"
              :style="{
                left:
                  s.start === s.end
                    ? 'clamp(0px, calc(' + pos(s.start) + ' - 5px), calc(100% - 10px))'
                    : pos(Math.max(start, s.start)),
                width:
                  s.end === s.start
                    ? undefined
                    : percent(Math.min(end, s.end) - Math.max(start, s.start)),
                background: 'var(--stage-color)'
              }"
              @focus="focusSpan($event, s)"
              @blur="clearSelection"
              @click="focusSpan($event, s)"
            />
          </div>
        </div>
      </div>
    </div>
    <div
      ref="stagePanel"
      popover="auto"
      class="stage-panel"
      role="dialog"
      :aria-label="stageName + '详情'"
      @toggle="onPanelToggle"
    >
      <template v-if="stage">
        <header
          ><strong :style="{ color: stageStyle(stage.label).color }">{{ stage.label }}详情</strong
          ><button type="button" aria-label="关闭阶段详情" @click="stagePanel?.hidePopover()"
            >×</button
          ></header
        >
        <ul
          ><li v-for="(item, i) in stage.spans" :key="i"
            ><strong>{{ item.label }}</strong
            ><span>{{ describe(item, false) }}</span></li
          ></ul
        >
      </template>
    </div>
    <footer
      ><span
        ><b v-if="chart.zero > 0" class="zero-key">结束录音 · 0 秒 </b>绘图区滚轮缩放 · Ctrl +
        滚轮或右键拖动平移</span
      ><button v-if="zoomed" type="button" @click="reset">显示全部</button></footer
    >
    <details class="timing-note"
      ><summary>计时说明</summary>
      <p
        >各阶段按开始时间排列，同一阶段的分段按段号连续显示。区间条表示耗时，事件短条标记发生时刻，悬停可看毫秒值。</p
      >
      <p
        >服务端和客户端分别计时，按提交或结束录音对齐，跨端位置可能有传输偏差。缺少起止时间的环节不会绘制。{{
          chart.complete ? '本轮已记录播放结束。' : '当前显示到最后一个可定位的时间点。'
        }}</p
      >
    </details>
    <Teleport v-if="cursor !== undefined" :to="portal">
      <div
        ref="tooltip"
        role="tooltip"
        class="flow-tooltip"
        :style="{ left: tipX + 'px', top: tipY + 'px' }"
      >
        <strong>{{ selected?.label || '流程详情' }}</strong
        ><span>时间点 · {{ relative(cursor) }}</span>
        <span v-if="selected">{{ describe(selected, false) }}</span>
        <span v-if="activeLabels">此时进行 · {{ activeLabels }}</span>
      </div>
    </Teleport>
  </section>
</template>

<script setup lang="ts">
  import { computed, nextTick, onMounted, onBeforeUnmount, ref, watch, watchPostEffect } from 'vue'
  import { type GuideAnalysisTurn } from './analysis'
  import { turnTimeline, type TimelineSpan, type LiveTurnClock } from './turnTimeline'
  const props = defineProps<{ trace?: GuideAnalysisTurn['trace']; live?: LiveTurnClock }>()
  const clock = ref(performance.now())
  const running = computed(() => !!props.live && props.live.finished === undefined)
  watch(
    running,
    (active, _, cleanup) => {
      if (!active) return
      clock.value = performance.now()
      const timer = window.setInterval(() => {
        clock.value = performance.now()
      }, 100)
      cleanup(() => window.clearInterval(timer))
    },
    { immediate: true }
  )
  const chart = computed(() => turnTimeline(props.trace, props.live, clock.value))
  const selected = ref<TimelineSpan>()
  const cursor = ref<number>()
  const cursorY = ref<number>()
  const activeLabels = computed(() => {
    const at = cursor.value
    if (at === undefined) return ''
    return chart.value.rows
      .flatMap((row) =>
        row.spans.filter((span) => span.start <= at && at <= span.end).map((span) => span.label)
      )
      .join('、')
  })
  const axis = ref<HTMLElement>()
  const plot = ref<HTMLElement>()
  const tooltip = ref<HTMLElement>()
  const portal = ref<Element | string>('body')
  const tipX = ref(0),
    tipY = ref(0)
  const pointer = ref({ x: 0, y: 0 })
  const defaultWindow = 10_000
  const windowMs = ref<number | undefined>(defaultWindow)
  const followLive = ref(true)
  const offset = ref(0)
  // Leave room for a live bar to grow before expanding the time axis.
  const axisEnd = computed(() =>
    Math.max(
      defaultWindow,
      running.value ? Math.ceil(chart.value.total / 1000) * 1000 : chart.value.total
    )
  )
  const spanMs = computed(() => Math.min(axisEnd.value, windowMs.value ?? axisEnd.value))
  const zoomed = computed(() => spanMs.value < axisEnd.value)
  const start = computed(() =>
    clamp(
      followLive.value && props.live ? chart.value.total - spanMs.value : offset.value,
      0,
      axisEnd.value - spanMs.value
    )
  )
  const end = computed(() => start.value + spanMs.value)
  function clamp(n: number, min: number, max: number) {
    return Math.max(min, Math.min(max, n))
  }
  const percent = (ms: number) => (100 * ms) / (spanMs.value || 1) + '%'
  const pos = (ms: number) => percent(ms - start.value)
  const visible = (s: TimelineSpan) => s.end >= start.value && s.start <= end.value
  const showZero = computed(
    () => chart.value.zero > 0 && chart.value.zero >= start.value && chart.value.zero <= end.value
  )
  const gridStep = computed(() =>
    spanMs.value >= 1000 ? 1000 : 10 ** Math.floor(Math.log10(spanMs.value / 2))
  )
  const gridStyle = computed(() => {
    const step = gridStep.value
    const origin = (((chart.value.zero - start.value) % step) + step) % step
    return { '--grid-step': percent(step), '--grid-offset': percent(origin) }
  })
  const ticks = computed(() => {
    const step = Math.max(
      gridStep.value,
      Math.ceil(spanMs.value / (6 * gridStep.value)) * gridStep.value
    )
    const first = Math.ceil((start.value - chart.value.zero) / step)
    const labels = []
    for (let t = chart.value.zero + first * step; t <= end.value; t += step) {
      if (t !== chart.value.zero || !showZero.value) labels.push(t)
    }
    return labels
  })
  const tickLabel = (position: number) => {
    const ms = position - chart.value.zero
    return spanMs.value < 1000 ? Math.round(ms) + ' ms' : +(ms / 1000).toFixed(2) + ' s'
  }
  function clearSelection() {
    selected.value = undefined
    cursor.value = undefined
  }
  function reset() {
    followLive.value = false
    windowMs.value = undefined
    offset.value = 0
    clearSelection()
  }
  const stagePanel = ref<HTMLElement>()
  const stageName = ref('')
  const stage = computed(() => chart.value.rows.find((row) => row.label === stageName.value))
  let anchor: HTMLElement | undefined
  function placeStage() {
    const panel = stagePanel.value
    if (!panel?.matches(':popover-open') || !anchor) return
    const rect = anchor.getBoundingClientRect()
    const parent = plot.value?.getBoundingClientRect()
    if (!parent || rect.bottom < 0 || rect.top > window.innerHeight) return panel.hidePopover()
    const w = panel.offsetWidth,
      h = panel.offsetHeight,
      pad = 8
    const left = parent.left - w - pad >= pad ? parent.left - w - pad : rect.right + pad
    panel.style.left = clamp(left, pad, window.innerWidth - pad - w) + 'px'
    panel.style.top = clamp(rect.top, pad, window.innerHeight - pad - h) + 'px'
  }
  async function openStage(event: Event, label: string) {
    anchor = event.currentTarget as HTMLElement
    stageName.value = label
    clearSelection()
    await nextTick()
    stagePanel.value?.showPopover()
    placeStage()
  }
  function onPanelToggle() {
    if (!stagePanel.value?.matches(':popover-open')) stageName.value = ''
  }
  function inspect(e: { clientX: number; clientY: number; target: EventTarget | null }) {
    if (stagePanel.value?.matches(':popover-open')) return
    const rect = axis.value?.getBoundingClientRect()
    if (!rect?.width || e.clientX < rect.left || e.clientX > rect.right) return clearSelection()
    pointer.value = { x: e.clientX, y: e.clientY }
    const bounds = plot.value?.getBoundingClientRect()
    cursorY.value =
      bounds?.height && e.clientY >= rect.bottom && e.clientY <= bounds.bottom
        ? (100 * (e.clientY - bounds.top)) / bounds.height
        : undefined
    portal.value = document.fullscreenElement || 'body'
    cursor.value = start.value + clamp((e.clientX - rect.left) / rect.width, 0, 1) * spanMs.value
    const button =
      e.target instanceof Element ? e.target.closest<HTMLButtonElement>('button') : null
    selected.value = button
      ? chart.value.rows
          .flatMap((r) => r.spans)
          .find((s) => describe(s) === button.getAttribute('aria-label'))
      : undefined
  }
  function focusSpan(e: Event, s: TimelineSpan) {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    inspect({
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
      target: e.currentTarget
    })
    selected.value = s
  }
  const drag = ref<{ id: number; x: number; from: number; width: number; time: number }>()
  function beginDrag(e: PointerEvent) {
    const width = axis.value?.getBoundingClientRect().width
    if (e.button !== 2 || !zoomed.value || !width || !plot.value) return
    e.preventDefault()
    offset.value = start.value
    followLive.value = false
    drag.value = { id: e.pointerId, x: e.clientX, from: start.value, width, time: spanMs.value }
    plot.value.setPointerCapture(e.pointerId)
    clearSelection()
  }
  function movePointer(e: PointerEvent) {
    const d = drag.value
    if (!d) return inspect(e)
    if (e.pointerId === d.id)
      offset.value = clamp(
        d.from - ((e.clientX - d.x) * d.time) / d.width,
        0,
        axisEnd.value - d.time
      )
  }
  function cancelDrag() {
    drag.value = undefined
  }
  function endDrag(e: PointerEvent) {
    if (e.pointerId !== drag.value?.id) return
    cancelDrag()
    if (plot.value?.hasPointerCapture(e.pointerId)) plot.value.releasePointerCapture(e.pointerId)
    const target = document.elementFromPoint(e.clientX, e.clientY)
    if (plot.value?.contains(target)) inspect({ clientX: e.clientX, clientY: e.clientY, target })
  }
  function wheel(e: WheelEvent) {
    if (drag.value) return
    const rect = axis.value?.getBoundingClientRect()
    if (!rect?.width || !axisEnd.value || e.clientX < rect.left || e.clientX > rect.right) return
    e.preventDefault()
    const delta =
      (e.deltaY || e.deltaX) * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? rect.width : 1)
    const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1)
    const width = spanMs.value
    offset.value = start.value
    followLive.value = false
    if (e.ctrlKey)
      offset.value = clamp(start.value + (delta / rect.width) * width, 0, axisEnd.value - width)
    else {
      const next = clamp(
        width * Math.exp(clamp(delta, -500, 500) * 0.003),
        Math.min(4, axisEnd.value),
        axisEnd.value
      )
      offset.value = clamp(start.value + (width - next) * ratio, 0, axisEnd.value - next)
      windowMs.value = next === axisEnd.value ? undefined : next
    }
    void nextTick(() =>
      inspect({
        clientX: e.clientX,
        clientY: e.clientY,
        target: document.elementFromPoint(e.clientX, e.clientY)
      })
    )
  }
  watchPostEffect(() => {
    const el = tooltip.value,
      area = plot.value?.getBoundingClientRect()
    if (!el || !area || cursor.value === undefined) return
    // Read after content updates, including a longer stage name or a wrapped duration.
    const { x, y } = pointer.value,
      gap = 12,
      pad = 8
    const { width: w, height: h } = el.getBoundingClientRect()
    const right = window.innerWidth - w - pad,
      bottom = window.innerHeight - h - pad
    const candidates = [
      [area.right + gap, y - h / 2],
      [area.left - w - gap, y - h / 2],
      [x - w / 2, area.top - h - gap],
      [x - w / 2, area.bottom + gap]
    ]
    for (let i = 0; i < candidates.length; i++) {
      const [cx, cy] = candidates[i]
      if (i < 2 ? cx >= pad && cx <= right : cy >= pad && cy <= bottom) {
        tipX.value = clamp(cx, pad, right)
        tipY.value = clamp(cy, pad, bottom)
        return
      }
    }
    tipX.value = clamp(x < window.innerWidth / 2 ? x + gap : x - w - gap, pad, right)
    tipY.value = clamp(y < window.innerHeight / 2 ? y + gap : y - h - gap, pad, bottom)
  })
  function followScroll() {
    if (cursor.value === undefined) return
    const { x, y } = pointer.value
    const target = document.elementFromPoint(x, y)
    if (plot.value?.contains(target)) inspect({ clientX: x, clientY: y, target })
    else clearSelection()
  }
  onMounted(() => {
    window.addEventListener('resize', placeStage)
    window.addEventListener('scroll', placeStage, true)
    window.addEventListener('resize', clearSelection)
    window.addEventListener('scroll', followScroll, true)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('resize', placeStage)
    window.removeEventListener('scroll', placeStage, true)
    window.removeEventListener('resize', clearSelection)
    window.removeEventListener('scroll', followScroll, true)
  })
  const styles: Record<string, { color: string; icon: string }> = {
    麦克风准备: {
      color: '#64748b',
      icon: 'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 10v1a7 7 0 0 0 14 0v-1'
    },
    响应等待: { color: '#74558f', icon: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z M12 6v6l4 2' },
    实时转写: { color: '#177c87', icon: 'M3 6h18M3 12h12M3 18h8' },
    字幕纠正: { color: '#935c91', icon: 'M4 18v3h3L20 8l-3-3z' },
    录音: {
      color: '#48657d',
      icon: 'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 10v1a7 7 0 0 0 14 0v-1 M12 18v4 M8 22h8'
    },
    语音转写: { color: '#117a83', icon: 'M2 10v4 M6 6v12 M10 8v8 M14 5h8 M14 11h8 M14 17h6' },
    检索: { color: '#226d9e', icon: 'M16 16l5 5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0' },
    模型响应: {
      color: '#575ab1',
      icon: 'M6 6h12v12H6z M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4'
    },
    回答生成: { color: '#355fc3', icon: 'M4 5h16M4 10h13M4 15h8M4 20h5 M16 20l5-5-2-2-5 5-1 3z' },
    提问审核: {
      color: '#91558f',
      icon: 'M12 2l8 4v6c0 5-5 8-8 10-3-2-8-5-8-10V6z M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3v.1'
    },
    分段审核: { color: '#8054ac', icon: 'M3 5h9M3 11h9M3 17h7 M14 14l3 3 5-6' },
    回答审核: { color: '#a34e72', icon: 'M12 2l8 4v6c0 5-5 8-8 10-3-2-8-5-8-10V6z M8 11l3 3 5-6' },
    读取讲解稿: { color: '#4f729b', icon: 'M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8m-8 4h6' },
    合成排队: {
      color: '#907022',
      icon: 'M5 3h14M5 21h14M7 4c0 5 2 6 5 8-3 2-5 3-5 8m10-16c0 5-2 6-5 8 3 2 5 3 5 8'
    },
    语音合成: { color: '#ad652c', icon: 'M2 11v2m4-6v10m4-14v18m4-16v14m4-12v10m4-6v2' },
    衔接段文字: { color: '#53629a', icon: 'M3 4h18v13H9l-5 4v-4H3z M7 8h10m-10 4h7' },
    其余文字: { color: '#636196', icon: 'M3 4h18v13H9l-5 4v-4H3z M7 8h10m-10 4h7' },
    首段文字: { color: '#486c99', icon: 'M3 4h18v13H9l-5 4v-4H3z M7 8h10m-10 4h7' },
    音频首包: { color: '#996421', icon: 'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5m-9 5v10' },
    口型驱动: { color: '#885d93', icon: 'M3 12q9-10 18 0-9 10-18 0z M4 12h16' },
    口型首帧: { color: '#7861a0', icon: 'M3 5h18v14H3z M8 12h8' },
    语音发声: { color: '#397a74', icon: 'M3 10v4m4-7v10m5-14v18m5-14v10m4-7v4' },
    首次开口: { color: '#ac5268', icon: 'M3 12q9-12 18 0-9 12-18 0z' },
    首次出声: {
      color: '#237d67',
      icon: 'M3 9h4l5-5v16l-5-5H3z M16 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12'
    },
    音频就绪: { color: '#487e35', icon: 'M3 5h18v14H3z M7 12l3 3 6-7' },
    播放: { color: '#157254', icon: 'M5 3l15 9-15 9z' }
  }
  function stageStyle(label: string) {
    const base = label.split(' · 第')[0]
    if (styles[base]) return styles[base]
    if (/检索|查询/.test(base)) return styles['检索']
    if (/审核|获准/.test(base)) return styles['分段审核']
    if (/转写|字幕/.test(base)) return styles['实时转写']
    return styles['模型响应']
  }
  const exact = (ms: number) =>
    Math.round(ms) < 1000
      ? Math.round(ms) + ' 毫秒'
      : Math.floor(Math.round(ms) / 1000) + ' 秒 ' + (Math.round(ms) % 1000) + ' 毫秒'
  const relative = (position: number) => {
    const ms = Math.round(position - chart.value.zero)
    return (ms < 0 ? '−' : '') + exact(Math.abs(ms))
  }
  function describe(s: TimelineSpan, label = true) {
    const period =
      s.start === s.end
        ? '发生于 ' + relative(s.start)
        : relative(s.start) + ' → ' + relative(s.end) + '，耗时 ' + exact(s.end - s.start)
    return (label ? s.label + '，' : '') + period + (s.detail ? ' · ' + s.detail : '')
  }
  function lanes(spans: TimelineSpan[]) {
    const result: TimelineSpan[][] = []
    for (const span of [...spans].sort((a, b) => a.start - b.start)) {
      const lane = result.find(
        (items) => items[items.length - 1].end + chart.value.total * 0.035 < span.start
      )
      if (lane) lane.push(span)
      else result.push([span])
    }
    return result
  }
</script>

<style scoped>
  .flow {
    margin: 12px 0;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    color: var(--panel-text, #344258);
  }

  header,
  .row {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  header {
    justify-content: space-between;
    margin-bottom: 10px;
  }

  header span,
  .axis {
    color: var(--panel-muted, #667488);
  }

  .row > span,
  .row > .stage-label {
    flex: none;
    width: 8em;
  }

  .row {
    min-height: 20px;
  }

  .axis > div,
  .lanes {
    flex: 1;
    min-width: 0;
    margin-right: 5px;
  }

  .row.axis {
    position: sticky;
    top: var(--timeline-axis-top, 0);
    z-index: 3;
    background: var(--el-bg-color, var(--panel-surface, white));
  }

  .axis > div {
    position: relative;
    height: 20px;
  }

  .axis i {
    position: absolute;
    font-size: 10px;
    font-style: normal;
    white-space: nowrap;
    transform: translateX(-50%);
  }

  .zero-label {
    position: absolute;
    font-size: 10px;
    color: #934722;
    white-space: nowrap;
    background: var(--panel-surface, white);
    transform: translateX(-50%);
  }

  .axis i.first {
    transform: none;
  }

  .axis i.last {
    transform: translateX(-100%);
  }

  .lanes {
    position: relative;
    overflow: hidden;
  }

  .cursor {
    position: absolute;
    top: 0;
    bottom: 0;
    z-index: 1;
    pointer-events: none;
    border-left: 1px dashed #586780;
  }

  .cursor-horizontal {
    position: absolute;
    inset-inline: calc(8em + 8px) 5px;
    z-index: 2;
    pointer-events: none;
    border-top: 1px dashed #586780;
  }

  .track {
    position: relative;
    height: 15px;
  }

  .track button {
    position: absolute;
    top: 2px;
    min-width: 3px;
    height: 11px;
    padding: 0;
    cursor: crosshair;
    border: 0;
    border-radius: 0;
  }

  .track button.point {
    width: 10px;
  }

  .stage-label {
    display: flex;
    gap: 5px;
    align-items: center;
    padding: 0;
    font: inherit;
    font-weight: 550;
    color: var(--stage-color);
    text-align: left;
    cursor: pointer;
    background: transparent;
    border: 0;
  }

  .stage-label svg {
    flex: none;
    width: 14px;
    height: 14px;
  }

  .stage-row {
    padding-block: 2px;
    border-bottom: 1px solid var(--panel-line, #e9edf3);
  }

  button:hover,
  button:focus-visible {
    outline: 2px solid currentcolor;
    outline-offset: 1px;
  }

  .time-grid {
    position: absolute;
    inset: 20px 5px 0 calc(8em + 8px);
    overflow: hidden;
    pointer-events: none;
    box-shadow:
      inset 1px 0 #c7d0dc,
      inset -1px 0 #c7d0dc;
  }

  .time-grid::before {
    position: absolute;
    inset: 0;
    content: '';
    background: repeating-linear-gradient(
      to right,
      #cdd5e1 var(--grid-offset) calc(var(--grid-offset) + 1px),
      transparent calc(var(--grid-offset) + 1px) calc(var(--grid-offset) + var(--grid-step))
    );
    mask-image: repeating-linear-gradient(to bottom, black 0 3px, transparent 3px 6px);
  }

  .crosshair {
    position: absolute;
    inset: 17px 5px 0 calc(8em + 8px);
    z-index: 2;
    pointer-events: none;
  }

  .plot.dragging,
  .plot.dragging * {
    cursor: grabbing;
    user-select: none;
  }

  .plot {
    position: relative;
    cursor: crosshair;
  }

  footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 24px;
    font-size: 11px;
    color: var(--panel-muted, #667488);
  }

  footer button {
    font: inherit;
    color: var(--panel-accent, #486ad3);
    cursor: pointer;
    background: transparent;
    border: 0;
  }

  .timing-note {
    font-size: 11px;
    color: var(--panel-muted, #667488);
  }

  .timing-note summary {
    cursor: pointer;
  }

  .timing-note p {
    margin: 4px 0;
    line-height: 1.5;
  }

  .release i {
    position: absolute;
    inset-block: 0;
    border-left: 2px solid #ab592b;
  }

  .zero-key {
    font-weight: 600;
    color: #934722;
  }

  .stage-panel {
    position: fixed;
    inset: auto;
    box-sizing: border-box;
    width: min(300px, calc(100vw - 16px));
    max-height: min(320px, calc(100vh - 16px));
    padding: 14px;
    margin: 0;
    overflow: auto;
    font:
      13px/1.5 system-ui,
      sans-serif;
    color: #35465a;
    background: white;
    border: 1px solid #dbe2ed;
    border-radius: 10px;
    box-shadow: 0 6px 26px #22395825;
  }

  .stage-panel header {
    display: flex;
    justify-content: space-between;
  }

  .stage-panel button {
    font-size: 18px;
    cursor: pointer;
    background: transparent;
    border: 0;
  }

  .stage-panel ul {
    padding: 0;
    margin: 0;
    list-style: none;
  }

  .stage-panel li {
    display: grid;
    padding: 6px 0;
    border-top: 1px solid #eef1f5;
  }

  .flow-tooltip {
    position: fixed;
    z-index: 2147483646;
    box-sizing: border-box;
    display: grid;
    gap: 4px;
    width: max-content;
    max-width: min(280px, calc(100vw - 16px));
    padding: 10px 13px;
    font:
      12px/1.5 system-ui,
      sans-serif;
    font-variant-numeric: tabular-nums;
    color: #35465a;
    pointer-events: none;
    background: #fff;
    border: 1px solid #dbe2ed;
    border-radius: 8px;
    box-shadow: 0 4px 20px #22395824;
  }
</style>
