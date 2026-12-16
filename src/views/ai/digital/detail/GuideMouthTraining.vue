<template>
  <section class="mouth-training" aria-labelledby="mouth-heading">
    <header>
      <div class="training-heading">
        <h3 id="mouth-heading">{{
          hasOriginals ? 'OpenLipSync · ' + uiText('口型标定') : uiText('口型训练')
        }}</h3>
        <ElTag
          v-if="available"
          size="small"
          :type="busy ? 'primary' : !trainedSlots || changed ? 'warning' : 'success'"
          role="status"
        >
          {{
            busy
              ? uiText(hasOriginals ? '标定中' : '训练中')
              : !trainedSlots
                ? uiText(hasOriginals ? '待标定' : '待训练')
                : changed
                  ? uiText(hasOriginals ? '素材已更新，待重新标定' : '素材已更新，待重新训练')
                  : uiText(hasOriginals ? '已标定' : '已训练')
          }}
        </ElTag>
      </div>
      <ElButton
        v-if="editable"
        :loading="busy"
        :disabled="!available || uploading !== undefined || !complete"
        @click="train"
        >{{
          busy
            ? uiText(hasOriginals ? '标定中' : '训练中')
            : trainedSlots
              ? uiText(hasOriginals ? '重新标定' : '重新训练')
              : uiText(hasOriginals ? '标定口型' : '训练口型')
        }}</ElButton
      >
    </header>
    <p v-if="available && !complete">{{ uiText('请补齐十张口型素材后开始训练。') }}</p>
    <p v-if="hasOriginals && available">
      {{
        uiText('标定后，阿央调试页会根据这些照片匹配唇形、唇色和牙齿细节。更新照片后，请重新标定。')
      }}
    </p>
    <div class="mouth-grid">
      <GuidePhotoCard
        v-for="(name, i) in images"
        :key="name"
        :label="name.slice(0, -4)"
        :src="source(name, i)"
        :badge="
          available && trainedSlots && slots[i] !== trainedSlots[i]
            ? uiText(hasOriginals ? '待重新标定' : '待重新训练')
            : undefined
        "
        :editable="editable"
        :disabled="busy || uploading !== undefined || !available"
        :loading="uploading === i"
        @select="replacePhoto(i, $event)"
      />
    </div>
    <p v-if="notice" role="status">{{ notice }}</p>
  </section>
</template>
<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import GuidePhotoCard from './GuidePhotoCard.vue'
  import { apiServerRequest } from '@/api/auth'
  import { useUserStore } from '@/store/modules/user'
  const props = defineProps<{ guideId: string }>()
  const api = '/ai-debug/guides/' + encodeURIComponent(props.guideId) + '/mouth/'
  const hasOriginals = props.guideId === 'zhi-jin'

  const user = useUserStore()
  const editable = computed(() => !user.info.schoolId)
  const base = import.meta.env.BASE_URL + 'digital-human/ayang-dh/'
  const images = ref<string[]>([])
  const slots = ref<Record<number, string>>({})
  // Older checkpoints used the original ten images and have no slot overrides.
  const trainedSlots = ref<Record<number, string>>()
  const complete = computed(
    () =>
      images.value.length === 10 && (hasOriginals || images.value.every((_, i) => slots.value[i]))
  )
  const changed = computed(() =>
    images.value.some((_, i) => slots.value[i] !== trainedSlots.value?.[i])
  )
  const busy = ref(false),
    available = ref(false)
  const uploading = ref<number>()
  const notice = ref('')

  function source(name: string, i: number) {
    return slots.value[i]
      ? apiServerRequest.getUri({
          url: api + 'photos/' + i,
          params: { v: slots.value[i] }
        })
      : hasOriginals
        ? base + name
        : undefined
  }
  async function replacePhoto(i: number, event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file || uploading.value !== undefined || busy.value) return
    if (
      !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
      file.size > 8 * 1024 * 1024
    ) {
      notice.value = uiText('请选择 8 MB 以内的 PNG、JPG 或 WebP 图片。')
      return
    }
    uploading.value = i
    const form = new FormData()
    form.set('image', file)
    try {
      const { data } = await apiServerRequest.post(api + 'photos/' + i, form)
      slots.value = data.slots
      notice.value = ''
    } catch (e) {
      notice.value = failure(e, uiText('照片上传失败，请重试。'))
    } finally {
      uploading.value = undefined
    }
  }
  function failure(e: unknown, fallback: string) {
    const message = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
    return typeof message === 'string' ? message : fallback
  }
  async function train() {
    busy.value = true
    notice.value = ''
    try {
      const { data } = await apiServerRequest.post(api + 'train', {}, { timeout: 240000 })
      trainedSlots.value = data.training.slots ?? {}
    } catch (e) {
      notice.value = failure(
        e,
        uiText(hasOriginals ? '标定未完成，请稍后重试。' : '训练未完成，请稍后重试。')
      )
    } finally {
      busy.value = false
    }
  }
  onMounted(async () => {
    try {
      const res = await fetch(base + 'profile.json')
      if (!res.ok) throw new Error()
      images.value = (await res.json()).images
      const { data } = await apiServerRequest.post(api + 'status')
      slots.value = data.slots || {}
      trainedSlots.value = data.training ? (data.training.slots ?? {}) : undefined
      available.value = true
    } catch {
      notice.value = uiText('暂时无法读取口型素材状态。')
    }
  })
</script>
<style scoped>
  .mouth-training {
    margin-block: 28px;
  }

  header {
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }

  .training-heading {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  h3 {
    margin: 0;
    font-size: var(--guide-label-size, 14px);
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  .mouth-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 12px;
  }

  p {
    margin: 8px 0 0;
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }
</style>
