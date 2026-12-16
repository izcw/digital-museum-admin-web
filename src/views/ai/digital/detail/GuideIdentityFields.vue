<template>
  <section class="identity-fields">
    <div class="profile">
      <strong>{{ guide.name }}</strong>
      <ElTag type="info" size="small">{{ uiText(guideGender(guide)) }}</ElTag>
      <ElButton type="primary" plain @click="emit('edit')">
        <ArtSvgIcon icon="ri:edit-line" />{{ uiText('编辑数字人') }}
      </ElButton>
    </div>
    <strong>{{ uiText('角色设定') }}</strong>
    <MarkdownEditor v-if="guide.role" class="role-preview" :model-value="guide.role" readonly />
    <p v-else>{{ uiText('未填写') }}</p>
    <strong>{{ uiText('形象照片') }}</strong>
    <div class="photo-grid">
      <GuidePhotoCard :label="uiText('全身照')" :src="guide.avatar" :editable="false" />
      <GuidePhotoCard :label="uiText('三视图')" :src="guide.threeView" :editable="false" />
      <GuidePhotoCard :label="uiText('脸部特写')" :src="guide.faceCloseup" :editable="false" />
    </div>
    <p v-if="photoError" role="alert">{{ photoError }}</p>
  </section>
</template>

<script setup lang="ts">
  import { defineAsyncComponent } from 'vue'
  import { uiText } from '@/locales/labels'
  import { guideGender, type sceneState } from '../../shared/scene-store'
  import { ensureMotionMaterials } from '../../shared/guide-runtime-publication'
  import GuidePhotoCard from './GuidePhotoCard.vue'

  const MarkdownEditor = defineAsyncComponent(
    () => import('../../knowledge/components/MarkdownEditor.vue')
  )
  const props = defineProps<{ guide: (typeof sceneState.identities)[number] }>()
  const emit = defineEmits<{ edit: [] }>()
  const photoError = ref('')

  // 详情页仍需为动作和口型训练准备原始素材，列表编辑弹窗仅在提交时写入。
  onMounted(async () => {
    const current = props.guide
    const before = { ...current }
    try {
      const saved = await ensureMotionMaterials(before)
      if (
        current.avatar !== before.avatar ||
        current.threeView !== before.threeView ||
        current.faceCloseup !== before.faceCloseup
      )
        return
      Object.assign(current, {
        avatar: saved.avatar || current.avatar,
        threeView: saved.threeView,
        faceCloseup: saved.faceCloseup
      })
    } catch {
      photoError.value = uiText('照片尚未同步，请检查网络和登录状态后重新打开形象页')
    }
  })
</script>

<style scoped lang="scss">
  .identity-fields {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    margin-top: var(--guide-section-gap, 20px);
  }

  .profile {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;

    strong {
      overflow-wrap: anywhere;
    }

    .el-button {
      margin-left: auto;
    }
  }

  .role-preview {
    min-height: 0;
    max-height: 32vh;
    overflow: auto;

    :deep(.milkdown),
    :deep(.ProseMirror) {
      min-height: 0;
      padding: 0;
    }

    :deep(.milkdown .ProseMirror) {
      padding: 10px 16px;
      font-size: 14px;
    }
  }

  .photo-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
  }
</style>
