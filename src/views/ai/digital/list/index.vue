<template>
  <main>
    <GuideDetail v-if="route.name === 'AiDigitalDetail' && !legacyCreate" @edit="editGuide" />
    <GuideGallery
      v-else
      :rows="guideRows"
      @add="editor = {}"
      @edit="editGuide"
      @publish="publishingId = $event"
      @remove="removeGuide"
      @reorder="reorderGuides"
    />
    <GuideIdentityDialog
      v-if="editor"
      :guide-id="editor.id"
      @created="showCreatedGuide"
      @closed="closeEditor"
    />
    <ElDialog
      :model-value="!!publishingId"
      :title="uiText('发布与版本')"
      width="min(800px, 94vw)"
      @close="publishingId = ''"
    >
      <GuidePublishing v-if="publishingId" :key="publishingId" :guide-id="publishingId" />
    </ElDialog>
  </main>
</template>
<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { computed, defineAsyncComponent } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { aiState } from '../../shared/ai-store'
  import {
    sceneState,
    guideUsageScope,
    guideGender,
    activeGuideRelease
  } from '../../shared/scene-store'
  import GuideGallery from './components/GuideGallery.vue'
  import GuideDetail from '../detail/index.vue'
  import { accessActionGroups } from '../detail/action-groups'
  import defaultGuideAvatar from '@/assets/images/avatar/avatar1.webp'
  import GuidePublishing from '../../shared/GuidePublishing.vue'
  const GuideIdentityDialog = defineAsyncComponent(
    () => import('../detail/GuideIdentityDialog.vue')
  )
  const publishingId = ref('')
  function guideStatus(id: string): 'draft' | 'published' | 'withdrawn' {
    if (!sceneState.guideReleases.some((r) => r.guideId === id && r.publicationId)) return 'draft'
    const targets = sceneState.guideReleases
      .filter((r) => r.guideId === id)
      .flatMap((r) => r.schools.map((s) => s.id))
    return ['', ...targets].some((school) => activeGuideRelease(id, school)?.publicationId)
      ? 'published'
      : 'withdrawn'
  }
  const route = useRoute()
  const router = useRouter()
  const guideRows = computed(() =>
    sceneState.identities.map((p) => {
      const scope = guideUsageScope(p.id)
      return {
        id: p.id,
        isDefault: p.id === sceneState.defaultGuideId,
        name: p.name,
        gender: guideGender(p),
        role: p.role,
        avatar: p.avatar || defaultGuideAvatar,
        voice: sceneState.guideConfigurations[p.id]?.speech?.voiceName || p.voice,
        scope: scope.kind,
        scopeLabel:
          scope.kind === 'device'
            ? scope.codes.join('、')
            : scope.kind === 'school'
              ? scope.schools.map((s) => s.name).join('、')
              : '公共形象',
        status: guideStatus(p.id)
      }
    })
  )
  // 兼容收藏的 /new 入口，正常新增和修改不离开当前列表。
  const legacyCreate = computed(() => route.name === 'AiDigitalDetail' && route.params.id === 'new')
  const editor = ref<{ id?: string } | undefined>(legacyCreate.value ? {} : undefined)

  function editGuide(id: string) {
    editor.value = { id }
  }

  function closeEditor() {
    editor.value = undefined
    if (legacyCreate.value) void router.replace({ name: 'AiDigitalList' })
  }

  function showCreatedGuide(id: string) {
    editor.value = undefined
    const detail = { name: 'AiDigitalDetail', params: { id } }
    if (legacyCreate.value) void router.replace(detail)
    else void router.push(detail)
  }

  onDeactivated(() => {
    editor.value = undefined
  })

  function reorderGuides(ids: string[]) {
    const byId = new Map(sceneState.identities.map((guide) => [guide.id, guide]))
    const visibleIds = new Set(ids)
    if (visibleIds.size !== ids.length || ids.some((id) => !byId.has(id))) return
    let index = 0
    sceneState.identities = sceneState.identities.map((guide) =>
      visibleIds.has(guide.id) ? byId.get(ids[index++])! : guide
    )
  }
  async function removeGuide(id: string) {
    if (
      sceneState.guideReleases.some(
        (r) => r.guideId === id && !sceneState.withdrawnGuideReleases.includes(r.id)
      )
    ) {
      ElMessage.warning(uiText('此数字人有已发布版本，请先撤回发布'))
      return
    }

    const scripts = aiState.script.filter(
      (script) => script.scope === 'digital' && script.digitalId === id
    )
    if (scripts.length) {
      ElMessage.warning(
        uiText('请先调整此数字人的专属话术：{0}', scripts.map((script) => script.name).join('、'))
      )
      return
    }
    try {
      await ElMessageBox.confirm(
        uiText('删除此数字人草稿？已发布快照仍保留。'),
        uiText('删除数字人')
      )
    } catch {
      return
    }
    try {
      await accessActionGroups(id, 'delete')
      delete sceneState.guideConfigurations[id]
      delete sceneState.guideDeviceCodes[id]
      sceneState.identities = sceneState.identities.filter((p) => p.id !== id)
    } catch {
      ElMessage.error(uiText('数字人草稿删除失败，请重试'))
    }
  }
</script>
