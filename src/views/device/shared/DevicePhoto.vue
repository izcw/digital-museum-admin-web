<template>
  <ElImage v-if="src" class="device-photo" :src="src" :alt="alt" fit="contain" loading="lazy">
    <template #error>
      <span class="photo-fallback"><ArtSvgIcon icon="ri:device-line" /></span>
    </template>
  </ElImage>
  <span v-else class="device-photo photo-fallback"><ArtSvgIcon icon="ri:device-line" /></span>
</template>

<script setup lang="ts">
  defineProps<{ src?: string; alt: string }>()
</script>

<style scoped>
  .device-photo {
    flex: none;
    width: 100%;
    height: 100%;
    overflow: hidden;
    vertical-align: middle;
    background: var(--el-fill-color-light);
    border-radius: 8px;
  }

  .photo-fallback {
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    color: var(--el-text-color-placeholder);
  }
</style>
