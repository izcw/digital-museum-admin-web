<template>
  <section class="art-card board-panel">
    <header class="art-card-header">
      <div class="title">
        <h4>{{ title }}</h4>
        <p v-if="note">{{ note }}</p>
      </div>
      <slot name="tools" />
      <DashboardLink
        v-if="to"
        :to="to"
        class="panel-more"
        hide-unavailable
        :aria-label="'查看' + title"
        :title="'查看' + title"
      >
        <ArtSvgIcon icon="ri:arrow-right-s-line" />
      </DashboardLink>
    </header>
    <slot />
  </section>
</template>

<script setup lang="ts">
  import DashboardLink from './DashboardLink.vue'

  defineProps<{ title: string; note?: string; to?: string | string[] }>()
</script>
