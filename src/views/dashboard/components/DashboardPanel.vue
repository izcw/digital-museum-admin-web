<template>
  <section class="board-panel">
    <header class="panel-header">
      <div class="panel-title">
        <h2>{{ title }}</h2>
        <ElTooltip v-if="hint" :content="hint" placement="top" :show-after="180">
          <button type="button" class="panel-info" :aria-label="uiText('{0}，{1}', title, hint)">
            <ArtSvgIcon icon="ri:information-line" />
          </button>
        </ElTooltip>
        <span v-if="note" class="panel-note">{{ note }}</span>
      </div>
      <slot name="tools" />
      <DashboardLink
        v-if="to"
        :to="to"
        class="panel-more"
        hide-unavailable
        :aria-label="uiText('查看{0}', title)"
        :title="uiText('查看{0}', title)"
      >
        <slot name="link" />
        <ArtSvgIcon icon="ri:arrow-right-s-line" />
      </DashboardLink>
    </header>
    <slot />
  </section>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import DashboardLink from './DashboardLink.vue'
  defineProps<{ title: string; note?: string; hint?: string; to?: string | string[] }>()
</script>
