<template>
  <figure>
    <div class="portrait-picker" :class="{ empty: !src }">
      <img v-if="src" :src="src" :alt="label" />
      <ElTag v-if="badge" class="photo-badge" size="small" type="warning">{{ badge }}</ElTag>
      <button
        class="photo-action view-photo"
        type="button"
        :aria-label="uiText('查看') + label"
        :disabled="!src"
        @click="previewPhoto = src"
      >
        <span v-if="src"
          ><ElIcon><ZoomIn /></ElIcon>{{ uiText('查看大图') }}</span
        >
        <ElIcon v-else class="empty-photo-icon"><Picture /></ElIcon>
      </button>
      <label v-if="editable" class="photo-action upload-photo">
        <span
          ><ElIcon><Upload /></ElIcon
          >{{ loading ? uiText('正在读取…') : src ? uiText('更换照片') : uiText('上传照片') }}</span
        >
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          :aria-label="(src ? uiText('更换') : uiText('上传')) + label"
          :disabled="disabled"
          @change="emit('select', $event)"
        />
      </label>
    </div>
    <figcaption>{{ label }}</figcaption>
  </figure>
  <ElImageViewer
    v-if="previewPhoto"
    :url-list="[previewPhoto]"
    teleported
    hide-on-click-modal
    @close="previewPhoto = undefined"
  />
</template>
<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { Picture, Upload, ZoomIn } from '@element-plus/icons-vue'
  withDefaults(
    defineProps<{
      badge?: string
      label: string
      src?: string
      disabled?: boolean
      loading?: boolean
      editable?: boolean
    }>(),
    { editable: true }
  )
  const emit = defineEmits<{ select: [event: Event] }>()
  const previewPhoto = ref<string>()
</script>
<style scoped>
  .photo-badge {
    position: absolute;
    top: 6px;
    left: 6px;
    z-index: 1;
    pointer-events: none;
  }

  figure {
    min-width: 0;
    margin: 0;
    overflow: hidden;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: var(--guide-card-radius, 12px);
  }

  figcaption {
    padding: 8px;
    font-size: 13px;
    font-weight: 500;
    color: var(--el-text-color-regular);
    text-align: center;
  }

  .portrait-picker {
    position: relative;
    display: grid;
    grid-template-rows: repeat(2, minmax(0, 1fr));
    width: 100%;
    aspect-ratio: 2 / 3;
    overflow: hidden;
    background: #f0f2f5;
  }

  .portrait-picker img {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .photo-action {
    position: relative;
    display: grid;
    place-items: center;
    padding: 0;
    font: inherit;
    cursor: pointer;
    background: transparent;
    border: 0;
    transition: background-color 0.15s;
  }

  .view-photo:enabled {
    cursor: zoom-in;
  }

  .view-photo:disabled {
    cursor: default;
  }

  .upload-photo input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    cursor: pointer;
    opacity: 0;
  }

  .photo-action:focus-visible,
  .upload-photo:focus-within {
    outline: 2px solid var(--el-color-primary);
    outline-offset: -2px;
  }

  .photo-action span {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    padding: 5px 10px;
    font-size: 13px;
    line-height: 20px;
    color: #fff;
    background: rgb(25 34 48 / 84%);
    border-radius: 20px;
    opacity: 0;
    transition: opacity 0.15s;
  }

  .empty-photo-icon {
    align-self: end;
    font-size: 28px;
    color: #8a96a7;
  }

  .empty .upload-photo span {
    align-self: start;
    margin-top: 8px;
    color: #344358;
    background: #fff;
  }

  .photo-action:is(:hover, :focus-within):not(:disabled) {
    background-color: rgb(25 34 48 / 10%);
  }

  .portrait-picker:is(:hover, :focus-within, .empty) span {
    opacity: 1;
  }

  @media (hover: none) {
    .photo-action span {
      opacity: 1;
    }
  }

  .portrait-picker:has(.view-photo:only-child) {
    grid-template-rows: 1fr;
  }
</style>
