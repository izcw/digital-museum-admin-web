<template>
  <section class="analysis" :aria-label="uiText('本轮分析')">
    <header
      ><h3>{{ uiText('本轮耗时') }}</h3
      ><span v-if="known(record.trace?.totalMs)">{{
        uiText('服务端处理 {0}', duration(record.trace?.totalMs))
      }}</span></header
    >
    <template v-if="data.lipQuality || data.lipRendererVersion || data.lipDriverVersion">
      <h4>OpenLipSync · {{ uiText('首次播报') }}</h4>
      <dl class="kpis lip-kpis">
        <div>
          <dt>{{ uiText('引擎版本') }}</dt>
          <dd>{{ data.lipRendererVersion || data.lipDriverVersion || '—' }}</dd>
          <small v-if="data.lipDriverVersion && data.lipDriverVersion !== data.lipRendererVersion">
            {{ uiText('服务端驱动') }} {{ data.lipDriverVersion }}
          </small>
        </div>
        <div>
          <dt>{{ uiText('播报动作') }}</dt>
          <dd>{{ data.lipMotion ? uiText(motionNames[data.lipMotion]) : '—' }}</dd>
        </div>
        <div>
          <dt>{{ uiText('口型合成方案') }}</dt>
          <dd>{{ data.lipQuality ? uiText(qualityNames[data.lipQuality]) : '—' }}</dd>
          <small v-if="data.lipCompare"
            >{{ uiText('嘴部对比') }} ·
            {{ uiText(data.lipCompare === 'on' ? '开启' : '关闭') }}</small
          >
        </div>
        <div>
          <dt>{{ uiText('绘制 FPS') }}</dt>
          <dd>{{ data.lipRenderFps?.toFixed(1) ?? '—' }}</dd>
          <small>{{ uiText('首个采样窗口') }}</small>
        </div>
        <div>
          <dt>{{ uiText('口型采样 FPS') }}</dt>
          <dd>{{ data.lipSampleFps?.toFixed(1) ?? '—' }}</dd>
          <small>{{ uiText('首个采样窗口') }}</small>
        </div>
      </dl>
    </template>
    <dl class="kpis">
      <div v-for="[key, label, description] in stages" :key="key" :title="uiText(description)">
        <dt>{{ uiText(label) }}</dt>
        <dd>{{ inactive(key) ? uiText('不适用') : duration(data[key]) }}</dd>
        <small v-if="data.stageRanges?.[key]"
          >{{ clock(data.stageRanges[key].start) }} ～ {{ clock(data.stageRanges[key].end) }}</small
        >
      </div>
      <div
        v-if="known(data.voiceOnset) && known(data.mouthFirstOpen)"
        :title="uiText('比较浏览器有声采样和开口绘制，25 帧/秒')"
      >
        <dt>{{ uiText('开口与发声时差') }}</dt>
        <dd
          >{{ data.mouthFirstOpen! >= data.voiceOnset! ? uiText('晚') : uiText('早') }}
          {{ Math.abs(data.mouthFirstOpen! - data.voiceOnset!) }} ms</dd
        >
        <small>{{
          uiText('{0} 帧', (Math.abs(data.mouthFirstOpen! - data.voiceOnset!) / 40).toFixed(1))
        }}</small>
      </div>
    </dl>
    <GuideTurnTimeline :live="live" :key="record.id" :trace="record.trace" />
    <div v-if="bars.length && !timeline.rows.length" class="stages">
      <h4>{{ uiText('阶段耗时对比') }}</h4>
      <div v-for="stage in bars" :key="stage.label" class="bar-row">
        <span>{{ uiText(stage.label) }}</span
        ><div class="bar-track"><i :style="{ width: (100 * stage.value) / maxStage + '%' }" /></div
        ><b>{{ duration(stage.value) }}</b>
      </div>
    </div>
    <div v-if="data.answerTextParts?.length" class="table-block">
      <h4>{{ uiText('回答文字分段返回') }}</h4>
      <table
        ><thead
          ><tr
            ><th>{{ uiText('批次') }}</th
            ><th>{{ uiText('字数') }}</th
            ><th>{{ uiText('提交后用时') }}</th
            ><th>{{ uiText('与上段间隔') }}</th
            ><th>{{ uiText('记录时刻') }}</th></tr
          ></thead
        >
        <tbody
          ><tr v-for="(part, index) in data.answerTextParts" :key="index">
            <td>{{ index + 1 }} · {{ uiText(speechPartNames[part.kind] || part.kind) }}</td
            ><td>{{ count(part.chars) }}</td
            ><td>{{ duration(part.readyMs) }}</td> <td>{{ duration(arrivalGap(index)) }}</td
            ><td
              >{{ clock(part.readyAt) }}
              <small v-if="part.source === 'server'">{{ uiText('服务端就绪') }}</small></td
            >
          </tr></tbody
        ></table
      >
    </div>
    <div v-if="data.synthesisParts?.length" class="table-block">
      <h4>{{ uiText('分段合成') }}</h4
      ><table
        ><thead
          ><tr
            ><th>{{ uiText('分段') }}</th
            ><th>{{ uiText('字数') }}</th
            ><th>{{ uiText('合成耗时') }}</th
            ><th>{{ uiText('音频长度') }}</th
            ><th>{{ uiText('状态') }}</th></tr
          ></thead
        >
        <tbody
          ><tr v-for="(part, index) in data.synthesisParts" :key="index">
            <td>{{ uiText(speechPartNames[part.kind] || part.kind) }}</td
            ><td>{{ count(part.textChars) }}</td
            ><td>{{ duration(part.durationMs) }}</td
            ><td>{{ duration(part.audioDurationMs) }}</td
            ><td>{{
              part.discarded
                ? uiText('预合成未采用')
                : uiText(statusNames[part.status || ''] || part.status || '—')
            }}</td>
          </tr></tbody
        ></table
      >
    </div>
    <h3>{{ uiText('用量与费用') }}</h3>
    <div class="charts">
      <MetricBreakdown
        :title="uiText('Token 分布')"
        :parts="breakdown.tokens"
        :total="breakdown.total"
        :format="count"
      />
      <MetricBreakdown
        :title="uiText('预估费用分布')"
        :parts="breakdown.costs"
        :total="breakdown.cost"
        :format="money"
      />
    </div>
    <details v-if="facts.length" class="more"
      ><summary>{{ uiText('耗时与用量明细') }}</summary
      ><dl>
        <div v-for="[name, value] in facts" :key="name"
          ><dt>{{ name }}</dt
          ><dd>{{ value }}</dd></div
        >
      </dl></details
    >
    <p class="note">{{
      data.resultWarning || uiText('破折号表示未采集。费用为已记录的项目小计，以供应商账单为准。')
    }}</p>
  </section>
</template>
<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import type { LiveTurnClock } from '@/guide-sdk/turnTimeline'
  import { computed } from 'vue'
  import type { TurnAnalytics, TurnDetailRecord } from '@/api/conversation-records'
  import GuideTurnTimeline from '@/guide-sdk/GuideTurnTimeline.vue'
  import { turnTimeline } from '@/guide-sdk/turnTimeline'
  import MetricBreakdown from './MetricBreakdown.vue'
  import {
    count,
    duration,
    known,
    knownSum,
    money,
    speechPartNames,
    stages,
    statusNames,
    turnAnalysis,
    usageBreakdown,
    usageTokens
  } from './analytics'
  const props = defineProps<{ record: TurnDetailRecord; live?: LiveTurnClock }>()
  const timeline = computed(() => turnTimeline(props.record.trace))
  const motionNames = { auto: '自动动作', speaking: '抬手讲解', idle: '自然站立' }
  const qualityNames = { basic: '唇部形变', balanced: '素材融合', detail: '精细渲染' }
  const data = computed<ReturnType<typeof turnAnalysis>>(() => {
    const metrics = turnAnalysis(props.record)
    return { ...metrics, mouthFirstOpen: metrics.mouthFirstOpen ?? metrics.lipFirstMs }
  })
  const breakdown = computed(() => usageBreakdown(data.value))
  const clock = (time?: number) =>
    time != null && Number.isFinite(time) && !Number.isNaN(new Date(time).valueOf())
      ? new Date(time).toLocaleTimeString('zh-CN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
          fractionalSecondDigits: 3
        })
      : '—'
  const inactive = (stage: string) =>
    (props.record.trace?.answerMode === 'direct' &&
      ['understanding', 'answerTextGeneration'].includes(stage)) ||
    (stage === 'recognition' &&
      ['text', 'narration', 'synthesis'].includes(props.record.trace?.inputMode || ''))
  const bars = computed(() => {
    const values = [
      { label: uiText('首段字幕'), value: data.value.firstCaptionVisible },
      ...stages.slice(0, 4).map(([key, label]) => ({ label, value: data.value[key] }))
    ]
    return values.flatMap(({ label, value }) => (known(value) ? [{ label, value }] : []))
  })
  const maxStage = computed(() => Math.max(1, ...bars.value.map((i) => i.value)))
  function arrivalGap(index: number) {
    const items = data.value.answerTextParts
    const current = items?.[index]?.readyMs,
      previous = items?.[index - 1]?.readyMs
    return known(current) && known(previous) && current >= previous ? current - previous : null
  }
  const timeFields: [keyof TurnAnalytics, string][] = [
    ['firstCaptionVisible', uiText('首段字幕')],
    ['firstCaptionFromAudioMs', uiText('音频首包至转写')],
    ['asrConnectionMs', uiText('识别连接就绪')],
    ['firstCaptionFromLevelMs', uiText('有效音量至首字（估测）')],
    ['audioMs', uiText('输入音频时长')],
    ['replyAudioMs', uiText('回答音频时长')],
    ['firstAnswerText', uiText('提交至首批回答文字')],
    ['providerFirstTextMs', uiText('提交至模型最早返回正文')],
    ['synthesisStart', uiText('提交至开始合成')],
    ['speechQueueMs', uiText('合成排队')],
    ['firstAudioPacket', uiText('合成请求至首个音频包')],
    ['packetToFirstSound', uiText('音频首包至首次出声')],
    ['finished', uiText('整轮播完')]
  ]
  const facts = computed(() => {
    const t = data.value
    const pairs: [string, string][] = []
    const add = (name: string, value: unknown, fmt: (v: unknown) => string = count) => {
      if (known(value)) pairs.push([name, fmt(value)])
    }
    const put = (name: string, value?: string) => {
      if (value) pairs.push([name, value])
    }
    for (const [key, label] of timeFields) {
      const retryStart = key === 'synthesisStart' && t.synthesisStartOrigin === 'speechRequest'
      add(retryStart ? uiText('重新合成请求至开始合成') : label, t[key], duration)
    }
    add(uiText('本轮等待识别连接升级'), t.asrConnection?.upgradeMs, duration)
    add(uiText('识别任务启动'), t.asrConnection?.taskReadyMs, duration)
    put(uiText('合成方式'), t.synthesisMode)
    function handoff(name: string, gap?: number, state?: string) {
      if (known(gap)) add(name, gap, duration)
      else if (state)
        put(
          name,
          state === 'not-applicable'
            ? uiText('不适用')
            : state === 'pending'
              ? uiText('待测')
              : uiText('未测得')
        )
    }
    handoff(uiText('首段接播停顿'), t.splitHandoffGapMs, t.splitHandoffStatus)
    handoff(uiText('衔接段至余文停顿'), t.bridgeHandoffGapMs, t.bridgeHandoffStatus)
    if (props.record.question) add(uiText('输入字符'), Array.from(props.record.question).length)
    if (props.record.answer) add(uiText('回答字符'), Array.from(props.record.answer).length)
    for (const [name, item] of [
      [uiText('识别'), t.asrUsage],
      [uiText('回答'), t.usage],
      [uiText('相关问题'), t.relatedUsage],
      [uiText('复核'), t.reviewUsage]
    ] as const) {
      if (!item) continue
      add(name + ' Token', usageTokens(item))
      add(name + uiText('输入 Token'), item.input)
      add(name + uiText('输出 Token'), item.output)
      add(name + uiText('音频输入 Token'), item.audio)
      add(name + uiText('缓存命中 Token'), item.cached)
      add(name + uiText('费用'), item.cost, money)
      put(name + uiText('计费模型'), item.model)
      if (item.rates) {
        for (const [key, label] of [
          ['input', uiText('输入')],
          ['cached', uiText('缓存命中')],
          ['audio', uiText('音频输入')],
          ['output', uiText('输出')]
        ] as const) {
          add(name + label + uiText('单价'), item.rates[key], (v) =>
            uiText('{0} 元 / 百万 Token', v)
          )
        }
      }
    }
    const usages = [t.usage, t.relatedUsage, t.asrUsage, t.reviewUsage].filter(Boolean)
    if (usages.length) {
      put(
        uiText('Token 来源'),
        usages.some((u) => u?.estimated) ? uiText('含估算') : uiText('平台返回')
      )
      if (usages.some((u) => u?.partial)) put(uiText('用量覆盖'), uiText('部分用量未返回'))
    }
    add(
      uiText('音频输入 Token'),
      t.asrUsage ? t.asrUsage.audio : t.usage?.audio,
      t.asrUsage?.estimatedAudio || t.usage?.estimatedAudio
        ? (v) => uiText('约 ') + count(v)
        : count
    )
    add(uiText('输入 Token 总计'), knownSum(usages.map((u) => u?.input)))
    add(uiText('输出 Token 总计'), knownSum(usages.map((u) => u?.output)))
    add(
      uiText('合成计费字符'),
      t.billedChars,
      t.estimatedChars ? (v) => uiText('约 ') + count(v) : count
    )
    add(uiText('合成字符单价'), t.speechRatePer10k, (v) => uiText('{0} 元 / 万字符', v))
    add(uiText('合成次数'), t.speechCalls)
    add(uiText('合成失败次数'), t.speechFailedCalls)
    add(uiText('近 60 秒合成请求'), t.speechRequestCount)
    put(uiText('合成失败阶段'), t.speechFailureStage)
    put(uiText('合成请求 ID'), t.speechTraceId)
    put(uiText('合成流 ID'), t.speechStreamTraceId)
    return pairs
  })
</script>
<style scoped>
  .analysis {
    display: grid;
    gap: 14px;
    margin: 10px 0 16px;
    color: var(--el-text-color-primary);
  }

  header,
  .bar-row {
    display: flex;
    gap: 10px;
    align-items: center;
  }

  header {
    justify-content: space-between;
  }

  header span,
  dt,
  .note {
    font-size: 12px;
    color: var(--el-text-color-regular);
  }

  h3,
  h4,
  dl,
  dd,
  p {
    margin: 0;
  }

  h3 {
    font-size: 16px;
  }

  h4 {
    margin-bottom: 10px;
    font-size: 14px;
  }

  .kpis,
  .charts {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }

  .kpis.lip-kpis {
    margin-bottom: 14px;
    overflow-wrap: anywhere;
  }

  .kpis div {
    padding: 12px;
    background: var(--el-fill-color-lighter);
    border-radius: 8px;
  }

  .kpis dd {
    margin-top: 5px;
    font-size: 16px;
    font-weight: 600;
  }

  .kpis small {
    font-size: 10px;
    color: var(--el-text-color-secondary);
    overflow-wrap: anywhere;
  }

  .charts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .stages,
  .table-block,
  .more {
    padding: 14px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 9px;
  }

  .bar-row {
    margin-top: 7px;
    font-size: 12px;
  }

  .bar-row span {
    width: 8em;
  }

  .bar-row b {
    min-width: 65px;
    text-align: right;
  }

  .bar-track {
    flex: 1;
    height: 6px;
    overflow: hidden;
    background: var(--el-fill-color-light);
    border-radius: 3px;
  }

  .bar-track i {
    display: block;
    height: 100%;
    background: var(--el-color-primary);
    border-radius: inherit;
  }

  .table-block {
    overflow-x: auto;
  }

  table {
    width: 100%;
    font-size: 12px;
    text-align: left;
    border-spacing: 0;
  }

  th,
  td {
    padding: 6px 4px;
  }

  th {
    color: var(--el-text-color-secondary);
  }

  summary {
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
  }

  .more dl {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-top: 12px;
  }

  .more dd {
    font-size: 13px;
    overflow-wrap: anywhere;
  }

  @media (width <= 560px) {
    .kpis div {
      min-width: 0;
      padding: 8px;
      overflow-wrap: anywhere;
    }

    .charts {
      grid-template-columns: 1fr;
    }

    .table-block {
      padding: 8px;
    }

    .bar-row span {
      width: 7em;
    }
  }
</style>
