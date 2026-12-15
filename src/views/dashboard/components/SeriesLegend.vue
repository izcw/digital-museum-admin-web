<template>
  <div class="trend-sources" role="group">
    <button
      v-for="item in items"
      :key="item.key"
      type="button"
      :aria-pressed="!hidden.includes(item.key)"
      @click="toggle(item.key)"
    >
      <i :style="{ backgroundColor: item.color }"></i>
      {{ item.name }} <b>{{ item.value }}</b>
    </button>
  </div>
</template>

<script setup lang="ts">
  defineProps<{ items: readonly { key: string; name: string; color: string; value: string }[] }>()
  const hidden = defineModel<string[]>({ required: true })

  function toggle(key: string) {
    hidden.value = hidden.value.includes(key)
      ? hidden.value.filter((item) => item !== key)
      : [...hidden.value, key]
  }
</script>
