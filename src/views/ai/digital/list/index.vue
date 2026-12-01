<template>
  <main>
    <GuideDetail v-if="route.name === 'AiDigitalDetail'" :publication="publication" />
    <GuideGallery
      v-else
      :rows="guideRows"
      @add="addGuide"
      @remove="removeGuide"
      @reorder="reorderGuides"
    />
  </main>
</template>
<script setup lang="ts">
  import { computed } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import {
    sceneState,
    guideConfiguration,
    guideGender,
    resolveGuideRelease
  } from '../../shared/scene-store'
  import GuideGallery from './components/GuideGallery.vue'
  import GuideDetail from '../detail/index.vue'
  import { accessActionGroups } from '../detail/action-groups'
  import defaultGuideAvatar from '@/assets/images/avatar/avatar1.webp'
  type Guide = (typeof sceneState.identities)[number]
  function latestGuideRelease(id: string) {
    return sceneState.guideReleases.find((r) => r.guideId === id)
  }
  function guideStatus(id: string): 'draft' | 'published' | 'withdrawn' {
    if (!latestGuideRelease(id)) return 'draft'
    const targets = sceneState.guideReleases
      .filter((r) => r.guideId === id)
      .flatMap((r) => r.schools.map((s) => s.id))
    return ['', ...targets].some((school) => resolveGuideRelease(id, school))
      ? 'published'
      : 'withdrawn'
  }
  function guideScope(id: string) {
    if (guideStatus(id) !== 'published') return '未开放'
    const targeted = new Map(
      sceneState.guideReleases
        .filter((r) => r.guideId === id)
        .flatMap((r) => r.schools.map((s) => [s.id, s.name] as const))
    )
    const global = resolveGuideRelease(id, '')
    const available = [...targeted].filter(([school]) => resolveGuideRelease(id, school))
    const blocked = [...targeted].filter(([school]) => !resolveGuideRelease(id, school))
    return global
      ? `全部学校${targeted.size ? '（含学校专属配置）' : ''}${blocked.length ? `；${blocked.length} 所学校已撤回` : ''}`
      : available.map(([, name]) => name).join('、')
  }
  function hasDraftChanges(row: Guide) {
    const last = latestGuideRelease(row.id)
    return (
      !!last &&
      (JSON.stringify(row) !== JSON.stringify(last.snapshot) ||
        JSON.stringify(guideConfiguration(row.id)) !== JSON.stringify(last.configuration))
    )
  }
  const route = useRoute()
  const router = useRouter()
  const publication = computed(() => {
    const guide = sceneState.identities.find((p) => p.id === route.params.id)
    if (!guide) return
    const release = latestGuideRelease(guide.id)
    return {
      scope: guideScope(guide.id),
      version: release?.version,
      publishedAt: release?.at,
      dirty: hasDraftChanges(guide)
    }
  })
  const guideRows = computed(() =>
    sceneState.identities.map((p) => ({
      id: p.id,
      name: p.name,
      gender: guideGender(p),
      role: p.role,
      avatar: p.avatar || defaultGuideAvatar,
      voice: sceneState.guideConfigurations[p.id]?.speech?.voiceName || p.voice,
      device: sceneState.guideDeviceCodes[p.id] || '',
      status: guideStatus(p.id)
    }))
  )
  function addGuide() {
    void router.push({ name: 'AiDigitalDetail', params: { id: 'new' } })
  }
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
      ElMessage.warning('此数字人有已发布版本，请先撤回发布')
      return
    }

    try {
      await ElMessageBox.confirm('删除此数字人草稿？已发布快照仍保留。', '删除数字人')
    } catch {
      return
    }
    try {
      await accessActionGroups(id, 'delete')
      delete sceneState.guideConfigurations[id]
      delete sceneState.guideDeviceCodes[id]
      sceneState.identities = sceneState.identities.filter((p) => p.id !== id)
    } catch {
      ElMessage.error('数字人草稿删除失败，请重试')
    }
  }
</script>
