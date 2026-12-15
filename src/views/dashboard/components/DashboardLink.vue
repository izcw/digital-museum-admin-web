<template>
  <RouterLink v-if="name" :to="{ name }" class="board-link">
    <slot />
  </RouterLink>
  <div v-else-if="!hideUnavailable" class="board-static"><slot /></div>
</template>

<script setup lang="ts">
  const props = defineProps<{ to?: string | string[]; hideUnavailable?: boolean }>()
  const router = useRouter()
  const name = computed(() => {
    const routes = Array.isArray(props.to) ? props.to : [props.to]
    return routes.find((route) => route && router.hasRoute(route))
  })
</script>
