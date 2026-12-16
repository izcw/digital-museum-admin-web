<!-- 系统用户和学校管理员共用同一份头像。 -->
<template>
  <div class="flex items-center gap-3">
    <ElAvatar :size="64" :src="modelValue || undefined">
      <ArtSvgIcon icon="ri:user-3-line" class="text-2xl" />
    </ElAvatar>
    <div>
      <input
        ref="input"
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        @change="change"
      />
      <ElButton size="small" :loading="busy" :disabled="disabled" @click="input?.click()">
        {{ modelValue ? uiText('更换头像') : uiText('上传头像') }}
      </ElButton>
      <ElButton
        v-if="modelValue"
        size="small"
        text
        type="danger"
        :disabled="disabled || busy"
        @click="modelValue = null"
      >
        {{ uiText('移除头像') }}
      </ElButton>
      <div class="mt-1 text-xs text-g-500">{{ uiText('支持 JPG、PNG、WebP，最大 5 MB') }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage } from 'element-plus'
  import { uiText } from '@/locales/labels'
  const modelValue = defineModel<string | null>()
  const busy = defineModel<boolean>('busy', { default: false })
  defineProps<{ disabled?: boolean }>()
  const input = ref<HTMLInputElement>()
  let active = true
  onBeforeUnmount(() => {
    active = false
  })

  async function change() {
    const file = input.value?.files?.[0]
    if (!file || !input.value) return
    input.value.value = ''
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      ElMessage.warning(uiText('支持 JPG、PNG、WebP，最大 5 MB'))
      return
    }
    busy.value = true
    let bitmap: ImageBitmap | undefined
    try {
      bitmap = await createImageBitmap(file)
      const side = Math.min(bitmap.width, bitmap.height)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 128
      const ctx = canvas.getContext('2d')
      if (!ctx || !side) throw new Error()
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(
        bitmap,
        (bitmap.width - side) / 2,
        (bitmap.height - side) / 2,
        side,
        side,
        0,
        0,
        128,
        128
      )
      if (active) modelValue.value = canvas.toDataURL('image/png')
    } catch {
      if (active) ElMessage.error(uiText('图片无法读取，请重新选择'))
    } finally {
      bitmap?.close()
      if (active) busy.value = false
    }
  }
</script>
