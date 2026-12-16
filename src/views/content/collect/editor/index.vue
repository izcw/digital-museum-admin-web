<template>
  <ArtEditorDialog
    v-model="visible"
    :title="itemId ? uiText('编辑藏品') : uiText('新增藏品')"
    :saving="saving"
    :disabled="loading || galleryDragging"
    :is-dirty="isDirty"
    @save="saveDraft"
    @closed="emit('closed')"
  >
    <ElSkeleton v-if="loading" :rows="6" animated />
    <div v-else>
      <ElTabs v-model="editorTab" class="editor-tabs">
        <ElTabPane name="text">
          <template #label>
            <span class="tab-label"
              ><ArtSvgIcon icon="ri:file-text-line" />{{ uiText('文本资料') }}</span
            >
          </template>
          <ElForm :model="draft" label-width="104px" @submit.prevent>
            <ElRow :gutter="18">
              <ElCol :xs="24" :sm="12">
                <ElFormItem :label="uiText('藏品名称')" required>
                  <ElInput v-model="draft.title" :placeholder="uiText('请输入藏品名称')" />
                </ElFormItem>
              </ElCol>
              <ElCol :xs="24" :sm="12">
                <ElFormItem :label="uiText('分类')" required>
                  <ElSelect v-model="draft.category" class="w-full">
                    <ElOption
                      v-for="category in categories.slice(1)"
                      :key="category"
                      :label="uiText(category)"
                      :value="category"
                    />
                  </ElSelect>
                </ElFormItem>
              </ElCol>
              <ElCol :xs="24" :sm="12">
                <ElFormItem :label="uiText('年代')">
                  <ElSelect
                    v-model="draft.period"
                    filterable
                    allow-create
                    default-first-option
                    :placeholder="uiText('请选择或输入年代')"
                    class="w-full"
                  >
                    <ElOption
                      v-for="period in periodOptions"
                      :key="period.value"
                      :label="uiText(period.label)"
                      :value="period.value"
                    />
                  </ElSelect>
                </ElFormItem>
              </ElCol>
              <ElCol :xs="24" :sm="12">
                <ElFormItem :label="uiText('材质')"
                  ><ElInput v-model="draft.material"
                /></ElFormItem>
              </ElCol>
              <ElCol :xs="24" :sm="12">
                <ElFormItem :label="uiText('文物级别')"
                  ><ElInput v-model="draft.level"
                /></ElFormItem>
              </ElCol>
              <ElCol :xs="24" :sm="12">
                <ElFormItem :label="uiText('馆藏单位')"
                  ><ElInput v-model="draft.museum"
                /></ElFormItem>
              </ElCol>
              <ElCol :xs="24" :sm="12">
                <ElFormItem :label="uiText('尺寸')"
                  ><ElInput v-model="draft.dimensions"
                /></ElFormItem>
              </ElCol>
              <ElCol :xs="24" :sm="12">
                <ElFormItem :label="uiText('发布状态')">
                  <ElSwitch
                    v-model="draft.published"
                    :aria-label="uiText('发布状态')"
                    inline-prompt
                    :active-text="uiText('已发布')"
                    :inactive-text="uiText('未发布')"
                    :width="88"
                  />
                  <ElTooltip :content="uiText('发布后客户端才能加载并展示该藏品。')">
                    <ArtSvgIcon class="ml-2 text-g-500" icon="ri:information-line" />
                  </ElTooltip>
                </ElFormItem>
              </ElCol>
              <ElCol :span="24">
                <ElFormItem :label="uiText('文物介绍')" class="markdown-form-item">
                  <MarkdownEditor
                    ref="descriptionEditor"
                    v-model="draft.description"
                    :label="uiText('文物介绍（Markdown）')"
                    :placeholder="uiText('请输入内容...')"
                  />
                </ElFormItem>
              </ElCol>
              <ElCol :span="24">
                <ElFormItem class="treasure-setting">
                  <ElSwitch
                    v-model="draft.treasured"
                    :aria-label="uiText('藏宝（客户端自动下载并优先展示）')"
                  />
                  <span class="ml-2">{{ uiText('藏宝（客户端自动下载并优先展示）') }}</span>
                </ElFormItem>
              </ElCol>
            </ElRow>
          </ElForm>
        </ElTabPane>

        <ElTabPane name="gallery">
          <template #label>
            <span class="tab-label">
              <ArtSvgIcon icon="ri:image-2-line" />{{ uiText('图集') }}
              <ElBadge :value="editorGallery.length" type="info" />
            </span>
          </template>
          <div class="asset-panel">
            <div class="asset-panel-header">
              <div>
                <h3>{{ uiText('藏品图集') }}</h3>
                <p>{{ uiText('第一张图片将作为藏品卡片封面，拖动图片下方的手柄可调整顺序。') }}</p>
              </div>
              <ElUpload
                multiple
                accept="image/jpeg,image/png,image/webp"
                :auto-upload="false"
                :show-file-list="false"
                :on-change="handleGalleryChange"
              >
                <ElButton type="primary"
                  ><ArtSvgIcon icon="ri:add-line" />{{ uiText('添加图片') }}</ElButton
                >
              </ElUpload>
            </div>
            <VueDraggable
              v-if="editorGallery.length"
              v-model="editorGallery"
              class="gallery-editor-grid"
              :class="{ 'is-sorting': galleryDragging }"
              handle=".gallery-drag-handle"
              ghost-class="gallery-drag-placeholder"
              chosen-class="gallery-drag-chosen"
              drag-class="gallery-dragging"
              fallback-class="gallery-drag-fallback"
              :force-fallback="true"
              :fallback-on-body="true"
              :fallback-tolerance="4"
              :animation="220"
              easing="cubic-bezier(0.22, 1, 0.36, 1)"
              :swap-threshold="0.55"
              :invert-swap="true"
              :inverted-swap-threshold="0.72"
              :scroll="true"
              :scroll-sensitivity="80"
              :scroll-speed="10"
              :bubble-scroll="true"
              @start="handleGalleryDragStart"
              @end="handleGalleryDragEnd"
              @unchoose="handleGalleryDragEnd"
            >
              <div v-for="(image, index) in editorGallery" :key="image" class="gallery-editor-item">
                <div class="gallery-editor-media">
                  <ElImage
                    :src="image"
                    :preview-src-list="editorGallery"
                    :initial-index="index"
                    fit="contain"
                    preview-teleported
                    show-progress
                    @show="setImagePreviewBackground(true)"
                    @close="setImagePreviewBackground(false)"
                  />
                  <span v-if="index === 0" class="cover-label">{{ uiText('封面') }}</span>
                  <div class="gallery-item-actions">
                    <ElButton
                      text
                      circle
                      type="danger"
                      :aria-label="uiText('移除图片')"
                      @click="removeGalleryImage(index)"
                    >
                      <ArtSvgIcon icon="ri:delete-bin-line" />
                    </ElButton>
                  </div>
                </div>
                <div class="gallery-item-footer">
                  <span>{{ index + 1 }}/{{ editorGallery.length }}</span>
                  <button
                    class="gallery-drag-handle"
                    type="button"
                    :aria-label="uiText('拖拽调整顺序')"
                  >
                    <ArtSvgIcon icon="ri:drag-move-2-line" />
                    {{ uiText('移动') }}
                  </button>
                </div>
              </div>
            </VueDraggable>
            <ElEmpty v-else :description="uiText('尚未添加藏品图片')" :image-size="90" />
          </div>
        </ElTabPane>

        <ElTabPane name="model">
          <template #label>
            <span class="tab-label">
              <ArtSvgIcon icon="ri:box-3-line" />{{ uiText('3D 模型') }}
              <span v-if="editorModelName" class="status-dot"></span>
            </span>
          </template>
          <div class="asset-panel model-panel">
            <div v-if="editorModelName" class="editor-model-config">
              <div class="model-preview">
                <div class="model-preview-grid"></div>
                <div class="model-preview-content">
                  <span class="model-preview-icon"><ArtSvgIcon icon="ri:box-3-line" /></span>
                  <strong>{{ editorModelName }}</strong>
                  <small>{{ uiText('GLB 三维模型') }}</small>
                </div>
                <span class="model-preview-hint">
                  <ArtSvgIcon icon="ri:drag-move-2-line" />{{
                    uiText('模型预览器接入后可旋转查看')
                  }}
                </span>
              </div>
              <div class="model-file-card">
                <div class="model-file-icon"><ArtSvgIcon icon="ri:file-3-line" /></div>
                <div class="model-file-info">
                  <strong>{{ editorModelName }}</strong>
                  <span>{{ uiText('当前模型资源 · GLB 格式') }}</span>
                </div>
                <ElButton type="danger" plain @click="removeModel">{{
                  uiText('移除模型')
                }}</ElButton>
              </div>
            </div>
            <ElUpload
              v-else
              drag
              accept=".glb,model/gltf-binary"
              :auto-upload="false"
              :limit="1"
              :show-file-list="false"
              :on-change="handleModelChange"
            >
              <ArtSvgIcon icon="ri:box-3-line" class="model-upload-icon" />
              <div class="el-upload__text"
                >{{ uiText('将 GLB 文件拖到此处，或') }} <em>{{ uiText('点击选择') }}</em></div
              >
              <template #tip>
                <div class="el-upload__tip">{{
                  uiText('仅支持 GLB 格式，建议使用经过压缩的兼容版本。')
                }}</div>
              </template>
            </ElUpload>
            <ElAlert
              :title="uiText('模型保存后，藏品卡片右上角将显示 3D 标识。')"
              type="info"
              :closable="false"
              show-icon
              class="model-tip"
            />
          </div>
        </ElTabPane>
        <ElTabPane name="gcode">
          <template #label>
            <span class="tab-label"
              ><ArtSvgIcon icon="ri:printer-line" />{{ uiText('3D 打印') }}
              <span v-if="editorGcodeName" class="status-dot"></span>
            </span>
          </template>
          <div class="asset-panel model-panel">
            <div v-if="editorGcodeName" class="model-file-card">
              <div class="model-file-icon"><ArtSvgIcon icon="ri:printer-line" /></div>
              <div class="model-file-info">
                <strong>{{ editorGcodeName }}</strong>
                <span>{{ uiText('G-code 打印文件 · 保存后显示可打印') }}</span>
              </div>
              <ElButton type="danger" plain @click="removeGcode">{{ uiText('移除文件') }}</ElButton>
            </div>
            <ElUpload
              drag
              accept=".gcode"
              :auto-upload="false"
              :show-file-list="false"
              :disabled="saving"
              :on-change="handleGcodeChange"
            >
              <ArtSvgIcon icon="ri:printer-line" class="model-upload-icon" />
              <div class="el-upload__text"
                >{{ uiText('将 G-code 文件拖到此处，或') }}
                <em>{{ editorGcodeName ? uiText('替换文件') : uiText('点击选择') }}</em></div
              >
              <template #tip
                ><div class="el-upload__tip">{{
                  uiText('仅支持 .gcode 格式，文件大小不超过 500MB。')
                }}</div></template
              >
            </ElUpload>
            <ElAlert
              :title="
                uiText('上传并保存打印文件后，藏品卡片和详情将显示“可打印”；移除并保存后取消标识。')
              "
              type="info"
              :closable="false"
              show-icon
              class="model-tip"
            />
          </div>
        </ElTabPane>
      </ElTabs>
    </div>
  </ArtEditorDialog>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import ArtEditorDialog from '@/components/business/ArtEditorDialog.vue'
  import { ElMessage, type UploadFile } from 'element-plus'
  import { VueDraggable } from 'vue-draggable-plus'
  import MarkdownEditor from '@/views/ai/knowledge/components/MarkdownEditor.vue'
  import {
    appendCollectionGallery,
    createCollection,
    deleteCollectionModel,
    deleteCollectionGcode,
    replaceCollectionGcode,
    fetchCollection,
    reorderCollectionGallery,
    replaceCollectionModel,
    updateCollection
  } from '@/api/collections'
  import {
    categories,
    collections,
    periodOptions,
    type Category,
    type CollectionItem
  } from '../collection-data'

  const props = defineProps<{ itemId?: string }>()
  const emit = defineEmits<{ saved: [item: CollectionItem]; closed: [] }>()
  const visible = ref(true)
  const descriptionEditor = ref<InstanceType<typeof MarkdownEditor>>()
  const editingItem = ref<CollectionItem>()
  const editorTab = ref<'text' | 'gallery' | 'model' | 'gcode'>('text')
  const editorGallery = ref<string[]>([])
  const galleryDragging = ref(false)
  const editorGcodeName = ref('')
  const gcodeFile = ref<File>()
  const gcodeRemoved = ref(false)
  const editorModelName = ref('')
  const loading = ref(Boolean(props.itemId))
  const saving = ref(false)
  const newGalleryFiles = new Map<string, File>()
  const galleryPathByUrl = new Map<string, string>()
  const objectUrls = new Set<string>()
  const modelFile = ref<File>()
  const modelRemoved = ref(false)
  const draft = reactive({
    title: '',
    category: '其他' as Category,
    period: '',
    material: '',
    level: '',
    museum: '',
    dimensions: '',
    description: '',
    published: false,
    treasured: false
  })

  const snapshot = () => JSON.stringify([draft, editorGallery.value])
  let initial = snapshot()

  function isDirty() {
    descriptionEditor.value?.flush()
    return Boolean(
      snapshot() !== initial ||
        modelFile.value ||
        gcodeFile.value ||
        (modelRemoved.value && editingItem.value?.hasModel) ||
        (gcodeRemoved.value && editingItem.value?.printable)
    )
  }

  onMounted(async () => {
    if (!props.itemId) return
    try {
      const item = await fetchCollection(props.itemId)
      editingItem.value = item
      editorGallery.value = [...item.gallery]
      item.gallery.forEach((url, index) =>
        galleryPathByUrl.set(url, item.galleryPaths?.[index] || url)
      )
      editorGcodeName.value = item.gcodeName || ''
      editorModelName.value = item.modelName || ''
      Object.assign(draft, {
        title: item.title || '',
        category: item.category || '其他',
        period: item.period || '',
        material: item.material || '',
        level: item.level || '',
        museum: item.museum || '',
        dimensions: item.dimensions || '',
        description: item.description || '',
        published: item.published || false,
        treasured: item.treasured || false
      })
      initial = snapshot()
      loading.value = false
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : uiText('未找到要编辑的藏品'))
      visible.value = false
    }
  })

  async function saveDraft() {
    if (!visible.value || saving.value || loading.value || galleryDragging.value) return
    descriptionEditor.value?.flush()
    if (!draft.title.trim()) {
      editorTab.value = 'text'
      ElMessage.warning(uiText('请填写藏品名称'))
      return
    }
    saving.value = true
    try {
      const payload = { ...draft, level: draft.level || '' }
      let saved = editingItem.value
        ? await updateCollection(editingItem.value.id, payload)
        : await createCollection(payload)
      // 资料先于附件单独落库。上传中断后重试仍编辑同一条记录。
      editingItem.value = saved

      const newUrls = editorGallery.value.filter((url) => newGalleryFiles.has(url))
      const beforeUploadCount = saved.galleryPaths?.length || 0
      if (newUrls.length) {
        saved = await appendCollectionGallery(
          saved.id,
          newUrls.map((url) => newGalleryFiles.get(url)!)
        )
        const addedPaths = (saved.galleryPaths || []).slice(beforeUploadCount)
        newUrls.forEach((url, index) => {
          galleryPathByUrl.set(url, addedPaths[index])
          newGalleryFiles.delete(url)
        })
      }
      const order = editorGallery.value
        .map((url) => galleryPathByUrl.get(url))
        .filter((path): path is string => Boolean(path))
      saved = await reorderCollectionGallery(saved.id, order)

      if (modelFile.value) saved = await replaceCollectionModel(saved.id, modelFile.value)
      else if (modelRemoved.value && editingItem.value?.hasModel)
        saved = await deleteCollectionModel(saved.id)
      editingItem.value = saved
      modelFile.value = undefined
      modelRemoved.value = false

      if (gcodeFile.value) saved = await replaceCollectionGcode(saved.id, gcodeFile.value)
      else if (gcodeRemoved.value && editingItem.value?.printable)
        saved = await deleteCollectionGcode(saved.id)

      const index = collections.value.findIndex((item) => item.id === saved.id)
      if (index >= 0) collections.value.splice(index, 1, saved)
      else collections.value.unshift(saved)
      ElMessage.success(props.itemId ? uiText('藏品资料已更新') : uiText('藏品已添加'))
      emit('saved', saved)
      visible.value = false
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : uiText('藏品保存失败'))
    } finally {
      saving.value = false
    }
  }

  function handleGalleryChange(file: UploadFile) {
    if (!file.raw) return
    if (!file.raw.type.startsWith('image/')) {
      ElMessage.warning(uiText('请选择 JPG、PNG 或 WebP 图片'))
      return
    }
    const url = URL.createObjectURL(file.raw)
    objectUrls.add(url)
    newGalleryFiles.set(url, file.raw)
    editorGallery.value.push(url)
  }

  function removeGalleryImage(index: number) {
    const [url] = editorGallery.value.splice(index, 1)
    newGalleryFiles.delete(url)
  }

  function handleGalleryDragStart() {
    galleryDragging.value = true
    document.body.classList.add('collection-gallery-dragging')
  }

  function handleGalleryDragEnd() {
    galleryDragging.value = false
    document.body.classList.remove('collection-gallery-dragging')
  }

  function handleModelChange(file: UploadFile) {
    const fileName = file.name || file.raw?.name || ''
    if (!fileName.toLowerCase().endsWith('.glb')) {
      ElMessage.warning(uiText('请选择 GLB 格式的三维模型'))
      return
    }
    editorModelName.value = fileName
    modelFile.value = file.raw
    modelRemoved.value = false
  }

  function handleGcodeChange(file: UploadFile) {
    if (!file.raw) return
    if (!file.raw.name.toLowerCase().endsWith('.gcode')) {
      ElMessage.warning(uiText('请选择 .gcode 格式的打印文件'))
      return
    }
    if (!file.raw.size || file.raw.size > 500 * 1024 * 1024) {
      ElMessage.warning(uiText('打印文件不能为空，且不能超过 500MB'))
      return
    }
    editorGcodeName.value = file.raw.name
    gcodeFile.value = file.raw
    gcodeRemoved.value = false
  }

  function removeGcode() {
    editorGcodeName.value = ''
    gcodeFile.value = undefined
    gcodeRemoved.value = true
  }

  function removeModel() {
    editorModelName.value = ''
    modelFile.value = undefined
    modelRemoved.value = true
  }

  function setImagePreviewBackground(visible: boolean) {
    document.body.classList.toggle('collection-image-preview', visible)
  }

  onBeforeUnmount(() => {
    document.body.classList.remove('collection-image-preview')
    document.body.classList.remove('collection-gallery-dragging')
    objectUrls.forEach((url) => URL.revokeObjectURL(url))
  })
</script>

<style scoped lang="scss">
  .editor-tabs :deep(.el-tabs__header) {
    margin-bottom: 18px;
  }

  .tab-label {
    display: inline-flex;
    gap: 7px;
    align-items: center;

    :deep(.el-badge__content) {
      position: static;
      margin-left: 1px;
      transform: none;
    }
  }

  .status-dot {
    width: 7px;
    height: 7px;
    background: var(--el-color-success);
    border-radius: 50%;
  }

  .treasure-setting {
    margin-bottom: 0;
  }

  .asset-panel {
    min-height: min(360px, 48vh);
  }

  .asset-panel-header {
    display: flex;
    gap: 24px;
    align-items: flex-start;
    justify-content: space-between;
    margin-bottom: 22px;

    h3 {
      margin: 0 0 6px;
      font-size: 16px;
      color: var(--art-text-gray-900);
    }

    p {
      margin: 0;
      font-size: 13px;
      color: var(--art-text-gray-500);
    }
  }

  .gallery-editor-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
    gap: 14px;

    &.is-sorting {
      cursor: grabbing;

      .gallery-editor-item {
        will-change: transform;
      }

      .gallery-item-actions {
        pointer-events: none;
        opacity: 0;
      }
    }
  }

  .gallery-editor-item {
    position: relative;
    overflow: hidden;
    background: var(--art-main-bg-color);
    border: 1px solid var(--art-border-color);
    border-radius: 9px;
    transition:
      box-shadow 0.26s ease,
      opacity 0.2s ease;

    &:hover {
      box-shadow: 0 8px 22px rgb(0 0 0 / 9%);
    }

    &:hover .gallery-item-actions {
      opacity: 1;
    }
  }

  .gallery-editor-media {
    position: relative;
    aspect-ratio: 4 / 3;
    overflow: hidden;
    background: #f6f7f8;

    :deep(.el-image) {
      box-sizing: border-box;
      display: block;
      width: 100%;
      height: 100%;
      padding: 6px;
    }

    :deep(.el-image__inner) {
      max-width: 100%;
      max-height: 100%;
    }
  }

  .cover-label {
    position: absolute;
    top: 9px;
    left: 9px;
    padding: 3px 8px;
    font-size: 11px;
    color: #fff;
    background: rgb(20 27 24 / 65%);
    border-radius: 10px;
  }

  .gallery-item-actions {
    position: absolute;
    right: 8px;
    bottom: 8px;
    padding: 3px;
    background: rgb(255 255 255 / 92%);
    border-radius: 18px;
    box-shadow: 0 3px 10px rgb(0 0 0 / 12%);
    opacity: 0;
    transition: opacity 0.2s ease;
  }

  .gallery-item-footer {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    min-height: 42px;
    padding: 8px 10px;
    font-size: 12px;
    color: var(--art-text-gray-500);
  }

  .gallery-drag-handle {
    display: inline-flex;
    gap: 4px;
    align-items: center;
    padding: 3px 5px;
    font-size: 11px;
    color: var(--art-text-gray-600);
    cursor: grab;
    background: transparent;
    border: 0;
    border-radius: 4px;

    &:hover {
      color: var(--main-color);
      background: var(--el-color-primary-light-9);
    }
  }

  .gallery-drag-placeholder {
    position: relative;
    background: var(--el-color-primary-light-9);
    border: 2px dashed var(--main-color);
    box-shadow: none;
    opacity: 1;
    animation:
      gallery-placeholder-enter 0.2s ease-out,
      gallery-placeholder-pulse 1.1s 0.2s ease-in-out infinite;

    > * {
      visibility: hidden;
    }

    &::after {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      color: var(--main-color);
      content: '释放到此处';
      animation: gallery-placeholder-label 0.72s ease-in-out infinite alternate;
    }
  }

  @keyframes gallery-placeholder-enter {
    from {
      opacity: 0;
    }

    to {
      opacity: 1;
    }
  }

  @keyframes gallery-placeholder-pulse {
    0%,
    100% {
      background: var(--el-color-primary-light-9);
      box-shadow: 0 0 0 0 rgb(64 158 255 / 0%);
    }

    50% {
      background: var(--el-color-primary-light-8);
      box-shadow: 0 0 0 5px rgb(64 158 255 / 15%);
    }
  }

  @keyframes gallery-placeholder-label {
    from {
      opacity: 0.58;
      transform: translateY(2px);
    }

    to {
      opacity: 1;
      transform: translateY(-2px);
    }
  }

  .gallery-drag-chosen {
    z-index: 3;
    box-shadow: 0 10px 26px rgb(0 0 0 / 14%);
  }

  .gallery-dragging {
    cursor: grabbing;
    box-shadow: 0 14px 30px rgb(0 0 0 / 18%);
    opacity: 0.88;
  }

  :global(.gallery-drag-fallback) {
    z-index: 9999 !important;
    pointer-events: none !important;
    box-shadow: 0 16px 34px rgb(0 0 0 / 20%);
    opacity: 0.94 !important;
  }

  :global(body.collection-gallery-dragging) {
    cursor: grabbing !important;
    user-select: none;
  }

  .model-panel {
    max-width: 780px;
    margin: 0 auto;
  }

  .model-preview {
    position: relative;
    height: min(250px, 30vh);
    margin-bottom: 16px;
    overflow: hidden;
    color: #fff;
    background: radial-gradient(circle at 50% 42%, #37404e 0, #202630 44%, #161a21 100%);
    border-radius: 12px;
  }

  .model-preview-grid {
    position: absolute;
    right: -12%;
    bottom: -64%;
    left: -12%;
    height: 100%;
    background-image:
      linear-gradient(rgb(255 255 255 / 16%) 1px, transparent 1px),
      linear-gradient(90deg, rgb(255 255 255 / 16%) 1px, transparent 1px);
    background-size: 32px 32px;
    opacity: 0.28;
    transform: perspective(360px) rotateX(62deg);
    transform-origin: center top;
  }

  .model-preview-content {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;

    strong {
      max-width: 95%;
      margin-top: 16px;
      font-size: 16px;
      font-weight: 500;
      text-align: center;
      overflow-wrap: anywhere;
    }

    small {
      margin-top: 6px;
      color: rgb(255 255 255 / 58%);
    }
  }

  .model-preview-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 90px;
    height: 90px;
    font-size: 48px;
    background: rgb(255 255 255 / 9%);
    border: 1px solid rgb(255 255 255 / 15%);
    border-radius: 24px;
  }

  .model-preview-hint {
    position: absolute;
    right: 16px;
    bottom: 14px;
    display: inline-flex;
    gap: 6px;
    align-items: center;
    font-size: 11px;
    color: rgb(255 255 255 / 48%);
  }

  .model-file-card {
    display: flex;
    gap: 18px;
    align-items: center;
    padding: 22px;
    background: var(--art-bg-color);
    border: 1px solid var(--art-border-color);
    border-radius: 10px;
  }

  .model-file-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 54px;
    height: 54px;
    font-size: 27px;
    color: var(--main-color);
    background: var(--el-color-primary-light-9);
    border-radius: 10px;
  }

  .model-file-info {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 5px;
    min-width: 0;

    strong {
      overflow: hidden;
      font-size: 15px;
      color: var(--art-text-gray-900);
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    span {
      font-size: 12px;
      color: var(--art-text-gray-500);
    }
  }

  .model-upload-icon {
    margin: 42px 0 14px;
    font-size: 64px;
    color: var(--main-color);
  }

  .model-tip {
    margin-top: 20px;
  }

  :global(body.collection-image-preview .el-image-viewer__mask) {
    background: #fff;
    opacity: 1;
  }

  :global(body.collection-image-preview .el-image-viewer__btn) {
    color: #303133;
    background: rgb(255 255 255 / 88%);
    border: 1px solid #e4e7ed;
    box-shadow: 0 4px 16px rgb(0 0 0 / 10%);
  }

  @media (width <= 640px) {
    .asset-panel-header {
      flex-direction: column;
      gap: 12px;
      align-items: stretch;
    }

    .model-file-card {
      flex-wrap: wrap;
      gap: 12px;
      padding: 12px;
    }

    .gallery-editor-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
