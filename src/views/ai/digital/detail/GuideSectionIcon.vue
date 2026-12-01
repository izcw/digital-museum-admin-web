<template>
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <g v-if="kind === 'appearance'">
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <circle cx="12" cy="10" r="3" />
      <path d="M6.8 18a5.5 5.5 0 0 1 10.4 0" />
    </g>
    <path v-else-if="kind === 'voice'" d="M3 10v4m4-8v12m5-16v20m5-16v12m4-8v4" />
    <g v-else-if="kind === 'brain'">
      <path
        d="M12 5a3 3 0 0 0-5.9-.7A4 4 0 0 0 3.5 11a4.2 4.2 0 0 0 .8 7.3A4 4 0 0 0 12 18V5Zm0 0a3 3 0 0 1 5.9-.7 4 4 0 0 1 2.6 6.7 4.2 4.2 0 0 1-.8 7.3A4 4 0 0 1 12 18"
      />
      <path d="M6 9c1 0 2 1 2 2m0 5c0-1.4.7-2.2 2-2.6M18 9c-1 0-2 1-2 2m0 5c0-1.4-.7-2.2-2-2.6" />
    </g>
    <g v-else-if="kind === 'actions'">
      <circle cx="15" cy="4" r="1.8" />
      <path d="m4 12 4-4 5 1 3 4 4 1M13 9l-3 6 4 2 2 5m-6-7-3 5H3" />
    </g>
    <g v-else-if="kind === 'debug'">
      <rect x="2.5" y="3.5" width="19" height="14" rx="2.5" />
      <path d="m10 7 5 3.5-5 3.5V7Zm2 10.5V21m-4 0h8" />
    </g>
    <g v-else>
      <path d="M3 6h7m5 0h6M3 12h2m5 0h11M3 18h10m5 0h3" />
      <circle cx="12.5" cy="6" r="2.5" />
      <circle cx="7.5" cy="12" r="2.5" />
      <circle cx="15.5" cy="18" r="2.5" />
    </g>
  </svg>
</template>
<script setup lang="ts">
  defineProps<{ kind: string }>()
</script>
