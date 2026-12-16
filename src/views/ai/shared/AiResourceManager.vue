<template>
  <div class="art-full-height">
    <template v-if="kind !== 'knowledge'">
      <ElRow v-if="kind === 'digital'" :gutter="16" class="summary-row">
        <ElCol v-for="card in summary" :key="card.label" :xs="12" :sm="6">
          <ElCard shadow="never" class="summary-card">
            <ArtSvgIcon :icon="card.icon" class="summary-icon" />
            <div
              ><strong>{{ card.value }}</strong
              ><span>{{ card.label }}</span></div
            >
          </ElCard>
        </ElCol>
      </ElRow>
      <ArtSearchBar
        v-model="search"
        :items="searchItems"
        @search="applySearch"
        @reset="resetSearch"
      />
      <ElCard class="art-table-card">
        <ArtTableHeader
          v-model:columns="columnChecks"
          :loading="loading || (isDialogue && policy.busy.value)"
          @refresh="refresh"
        >
          <template #left>
            <ElButton
              v-ripple
              :disabled="isDialogue && (!policy.revision.value || policy.busy.value)"
              @click="openEditor()"
              >{{ labels.add }}</ElButton
            >
            <ElButton
              v-if="isDialogue && policy.canImport.value"
              :disabled="policy.busy.value"
              @click="policy.importLegacy"
              >{{ uiText('导入旧配置') }}</ElButton
            >
          </template>
          <template v-if="$slots.tabs" #bottom><slot name="tabs" /></template>
        </ArtTableHeader>
        <ElResult
          v-if="isDialogue && policy.error.value"
          icon="warning"
          :title="policy.error.value"
        >
          <template #extra
            ><ElButton @click="reloadPolicy">{{ uiText('重新加载') }}</ElButton></template
          >
        </ElResult>
        <ArtTable
          v-else
          :loading="loading || (isDialogue && policy.busy.value)"
          :data="pageRows"
          :columns="displayColumns"
          :pagination="pagination"
          :empty-text="hasSearch ? uiText('没有匹配结果，请调整筛选条件') : labels.empty"
          @pagination:size-change="changeSize"
          @pagination:current-change="changePage"
        />
      </ElCard>
    </template>

    <ElDialog
      v-model="editorVisible"
      :title="editingId ? labels.edit : labels.add"
      :width="kind === 'knowledge' ? 'min(560px, 94vw)' : 'min(1000px, 94vw)'"
      align-center
      :close-on-click-modal="false"
      :before-close="closeConfigEditor"
    >
      <ElAlert
        v-if="kind === 'digital'"
        :title="labels.tip"
        type="info"
        :closable="false"
        show-icon
        class="editor-tip"
      />
      <ElForm
        ref="formRef"
        :model="form"
        :rules="kind === 'knowledge' ? knowledgeRules : rules"
        label-width="104px"
      >
        <ElFormItem :label="nameLabel" prop="name"
          ><ElInput v-model="form.name" maxlength="60"
        /></ElFormItem>
        <template v-if="kind === 'knowledge'">
          <ElFormItem
            v-if="'artifactCategory' in form"
            :label="uiText('文物类别')"
            prop="artifactCategory"
          >
            <ElSelect v-model="form.artifactCategory">
              <ElOption
                v-for="item in artifactCategories"
                :key="item"
                :label="uiText(item)"
                :value="item"
              />
            </ElSelect>
          </ElFormItem>
          <ElFormItem v-if="eraField in form" :label="uiText('年代')">
            <ElSelect
              v-model="form[eraField]"
              clearable
              filterable
              value-on-clear=""
              :placeholder="uiText('选择年代（选填）')"
            >
              <ElOption
                v-for="era in eraField === 'historyEra' ? historyEras : artifactEras"
                :key="era"
                :label="uiText(era)"
                :value="era"
              />
            </ElSelect>
          </ElFormItem>
          <ElFormItem :label="uiText('知识库说明')"
            ><ElInput v-model="form.description" type="textarea" :rows="3"
          /></ElFormItem>
        </template>
        <template v-else-if="kind === 'prompt'">
          <ElRow :gutter="16"
            ><ElCol :span="12"
              ><ElFormItem :label="uiText('适用场景')" prop="scene"
                ><ElSelect v-model="form.scene" class="!w-full"
                  ><ElOption
                    v-for="v in ['知识问答', '文物讲解', '安全审核']"
                    :key="v"
                    :label="uiText(v)"
                    :value="v" /></ElSelect></ElFormItem></ElCol
            ><ElCol :span="12"
              ><ElFormItem :label="uiText('已发布版本')"
                ><ElTag>{{
                  form.publishedVersion ? `V${form.publishedVersion}` : uiText('未发布')
                }}</ElTag></ElFormItem
              ></ElCol
            ></ElRow
          >
          <ElFormItem :label="uiText('规则内容')" prop="content"
            ><ElInput
              v-model="form.content"
              type="textarea"
              :rows="9"
              maxlength="4000"
              show-word-limit
              :placeholder="uiText('描述数字人如何回答，可从下方插入问题或参考资料等变量')"
          /></ElFormItem>
          <ElFormItem :label="uiText('插入变量')"
            ><ElButton
              v-for="(label, name) in variableLabels"
              :key="name"
              size="small"
              @click="form.content = (form.content || '') + ' {{' + name + '}}'"
              >{{ uiText(label) }}</ElButton
            ></ElFormItem
          >
          <ElFormItem :label="uiText('变量定义')"
            ><ElTable :data="form.variableDefs || []"
              ><ElTableColumn prop="name" :label="uiText('变量')" width="110" /><ElTableColumn
                :label="uiText('说明')"
                ><template #default="{ row }"
                  ><ElInput v-model="row.description" /></template></ElTableColumn
              ><ElTableColumn :label="uiText('必填')" width="65"
                ><template #default="{ row }"
                  ><ElSwitch v-model="row.required" /></template></ElTableColumn
              ><ElTableColumn :label="uiText('默认值')"
                ><template #default="{ row }"
                  ><ElInput v-model="row.defaultValue" /></template></ElTableColumn
              ><ElTableColumn :label="uiText('测试值')"
                ><template #default="{ row }"
                  ><ElInput v-model="row.testValue" /></template></ElTableColumn></ElTable
            ><small>{{ uiText('自动识别正文中的双花括号变量。') }}</small></ElFormItem
          >
        </template>
        <template v-else-if="kind === 'script'">
          <ElFormItem :label="uiText('触发事件')" required
            ><ElSelect
              v-model="form.event"
              @change="form.category = scriptEvents.find((e) => e.key === form.event)?.category"
              ><ElOption
                v-for="e in scriptEvents"
                :key="e.key"
                :value="e.key"
                :label="uiText(e.label)" /></ElSelect
          ></ElFormItem>
          <ElFormItem :label="uiText('适用范围')"
            ><ElRadioGroup v-model="form.scope"
              ><ElRadioButton value="global">{{ uiText('全局默认') }}</ElRadioButton
              ><ElRadioButton value="digital">{{
                uiText('指定数字人')
              }}</ElRadioButton></ElRadioGroup
            ></ElFormItem
          >
          <ElFormItem v-if="form.scope === 'digital'" :label="uiText('数字人')" required
            ><ElSelect v-model="form.digitalId" filterable
              ><ElOption
                v-for="d in scriptGuides"
                :key="d.id"
                :value="d.id"
                :label="d.name" /></ElSelect
          ></ElFormItem>
          <ElFormItem :label="uiText('屏幕文案')" prop="content"
            ><ElInput
              v-model="form.content"
              type="textarea"
              :rows="5"
              maxlength="1000"
              show-word-limit
          /></ElFormItem>
          <ElFormItem :label="uiText('语音播报')"
            ><ElInput
              v-model="form.spokenContent"
              type="textarea"
              :rows="2"
              :placeholder="uiText('留空时朗读屏幕文案')"
          /></ElFormItem>
          <ElFormItem :label="uiText('粤语文案')"
            ><ElInput
              v-model="form.translations.yue"
              type="textarea"
              :rows="2"
              maxlength="1000"
              :placeholder="uiText('留空时使用屏幕文案')"
          /></ElFormItem>
          <ElFormItem :label="uiText('英语文案')"
            ><ElInput
              v-model="form.translations.en"
              type="textarea"
              :rows="2"
              maxlength="1000"
              :placeholder="uiText('留空时使用屏幕文案')"
          /></ElFormItem>
          <ElFormItem :label="uiText('后续动作')"
            ><ElSelect v-model="form.action"
              ><ElOption
                v-for="[key, label] in scriptActionOptions"
                :key="key"
                :label="uiText(label)"
                :value="key" /></ElSelect
          ></ElFormItem>
        </template>
        <template v-else>
          <ElFormItem :label="uiText('形象缩略图')">
            <div class="avatar-picker"
              ><ElAvatar :src="form.avatar" shape="square" :size="72" /><ElRadioGroup
                v-model="form.avatar"
                ><ElRadioButton :value="avatar1">{{ uiText('形象一') }}</ElRadioButton
                ><ElRadioButton :value="avatar2">{{ uiText('形象二') }}</ElRadioButton
                ><ElRadioButton :value="avatar3">{{
                  uiText('形象三')
                }}</ElRadioButton></ElRadioGroup
              ><ElButton @click="notifyAvatarUpload">{{ uiText('上传图片') }}</ElButton></div
            >
          </ElFormItem>
          <ElRow :gutter="16"
            ><ElCol :span="12"
              ><ElFormItem :label="uiText('角色类型')" prop="role"
                ><ElSelect v-model="form.role" class="!w-full"
                  ><ElOption
                    v-for="v in ['博物馆讲解员', '历史人物', '课堂助教']"
                    :key="v"
                    :label="uiText(v)"
                    :value="v" /></ElSelect></ElFormItem></ElCol
            ><ElCol :span="12"
              ><ElFormItem :label="uiText('绑定知识库')" prop="knowledge"
                ><ElSelect v-model="form.knowledge" class="!w-full"
                  ><ElOption
                    v-for="base in aiState.knowledge"
                    :key="base.id"
                    :label="base.name"
                    :value="base.name"
                    :disabled="base.status !== 'enabled'" /></ElSelect></ElFormItem></ElCol
          ></ElRow>
          <ElRow :gutter="16"
            ><ElCol :span="12"
              ><ElFormItem :label="uiText('提示词模板')" prop="prompt"
                ><ElSelect v-model="form.prompt" class="!w-full"
                  ><ElOption label="学生问答 V1.2" value="学生问答 V1.2" /><ElOption
                    label="文物讲解 V1.0"
                    value="文物讲解 V1.0" /></ElSelect></ElFormItem></ElCol
            ><ElCol :span="12"
              ><ElFormItem :label="uiText('欢迎话术')"
                ><ElSelect v-model="form.welcome" class="!w-full"
                  ><ElOption :label="uiText('通用欢迎语')" value="通用欢迎语" /><ElOption
                    label="青铜主题欢迎语"
                    value="青铜主题欢迎语" /></ElSelect></ElFormItem></ElCol
          ></ElRow>
          <ElFormItem :label="uiText('角色说明')"
            ><ElInput
              v-model="form.description"
              type="textarea"
              :rows="4"
              maxlength="300"
              show-word-limit
          /></ElFormItem>
        </template>
        <ElFormItem :label="uiText('启用状态')"
          ><ElSwitch v-model="form.status" active-value="enabled" inactive-value="disabled"
        /></ElFormItem>
        <ElFormItem v-if="kind !== 'knowledge'" :label="uiText('备注')"
          ><ElInput v-model="form.remark" type="textarea" :rows="2" maxlength="200"
        /></ElFormItem>
      </ElForm>
      <template #footer
        ><ElButton @click="closeConfigEditor(() => (editorVisible = false))">{{
          uiText('取消')
        }}</ElButton
        ><ElButton type="primary" :loading="saving" @click="save">{{
          kind === 'prompt' ? uiText('保存草稿') : uiText('保存')
        }}</ElButton></template
      >
    </ElDialog>

    <KnowledgeLibraryHome
      v-if="kind === 'knowledge'"
      :rows="rows"
      :file-types="resourceTypes"
      :active-base="detailRow"
      @open="showDetail"
      @back="closeKnowledgeDetail"
      @create="createKnowledge"
      @edit="openEditor"
      @remove="remove"
      @preview="previewResource"
      @import-faq="importFaq"
    >
      <section v-if="detailRow" class="knowledge-detail-page">
        <ElCard shadow="never" class="knowledge-content-card">
          <header class="library-file-heading">
            <div class="library-file-title">
              <h2
                >{{ uiText('知识库文件') }} <span>（{{ resources.length }}）</span></h2
              >
              <p v-if="detailRow.description ?? detailRow.remark" class="library-description">{{
                detailRow.description ?? detailRow.remark
              }}</p>
            </div>
            <div v-if="fileView !== 'list'" class="library-file-actions">
              <ElButton :icon="FolderAdd" @click="addDirectory(directoryTree[0])">{{
                uiText('新建目录')
              }}</ElButton>
              <ElButton
                type="primary"
                :icon="Upload"
                :loading="importingFiles > 0"
                @click="chooseLocalFiles()"
              >
                {{
                  importingFiles ? uiText('处理文件（') + importingFiles + '）' : uiText('上传文件')
                }}
              </ElButton>
            </div>
          </header>
          <div v-if="moveUndo" class="resource-batch">
            {{ uiText('资源位置已更新')
            }}<ElButton link type="primary" @click="undoResourceMove">{{
              uiText('撤销移动')
            }}</ElButton>
          </div>
          <div class="directory-header">
            <div class="file-views" role="group" :aria-label="uiText('文件视图')">
              <button type="button" :aria-pressed="fileView === 'tree'" @click="fileView = 'tree'">
                <ElIcon><FolderOpened /></ElIcon>{{ uiText('目录') }}
              </button>
              <button type="button" :aria-pressed="fileView === 'list'" @click="fileView = 'list'">
                <ElIcon><List /></ElIcon>{{ uiText('列表') }}
              </button>
            </div>
            <ElCheckbox v-if="fileView === 'list'" v-model="showResourceDetails">{{
              uiText('详细列')
            }}</ElCheckbox>
            <ElButton
              v-if="fileView === 'tree' && expandableRoots.length"
              text
              size="small"
              :icon="hasExpandedDirectories ? ArrowUp : ArrowDown"
              @click="setDirectoriesExpanded(!hasExpandedDirectories)"
            >
              {{ hasExpandedDirectories ? uiText('收起全部') : uiText('展开全部') }}
            </ElButton>
          </div>
          <div class="resource-layout">
            <div v-if="fileView === 'tree'" class="directory-card">
              <ElTree
                ref="directoryTreeRef"
                :data="browseTree"
                node-key="id"
                :default-expanded-keys="expandedDirectoryIds"
                :auto-expand-parent="false"
                draggable
                :allow-drag="allowDirectoryDrag"
                :allow-drop="allowDirectoryDrop"
                @node-drop="moveDirectory"
                @node-drag-start="startTreeDrag"
                @node-drag-end="endTreeDrag"
                @node-expand="rememberDirectoryExpansion($event, true)"
                @node-collapse="rememberDirectoryExpansion($event, false)"
                :current-node-key="selectedDirectory"
                @node-click="selectDirectory"
              >
                <template #default="{ data, node }">
                  <div
                    class="directory-drop-zone"
                    :class="{
                      'is-drag-source': draggingTreeId === data.id,
                      'is-drop-landed': landedTreeId === data.id
                    }"
                    @dblclick.stop="data.resource && previewResource(data.resource)"
                  >
                    <span class="tree-node"
                      ><span class="tree-node-name"
                        ><ElIcon
                          :class="
                            data.resource
                              ? `tree-file-icon file-${data.resource.type}`
                              : 'tree-folder-icon'
                          "
                          ><component
                            :is="
                              data.resource
                                ? resourceIcon(data.resource.type)
                                : node.expanded
                                  ? FolderOpened
                                  : Folder
                            "
                        /></ElIcon>
                        <span class="file-label-group">
                          <span class="tree-node-label" :title="data.label">{{ data.label }}</span>
                          <small v-if="data.resource" class="file-dates">
                            <span
                              >{{ uiText('上传时间') }}
                              <time>{{
                                formatDateTime(data.resource.createdAt, uiText('未记录'))
                              }}</time></span
                            >
                            <span
                              >{{ uiText('修改时间') }}
                              <time>{{
                                formatDateTime(data.resource.updatedAt, uiText('未记录'))
                              }}</time></span
                            >
                          </small>
                        </span></span
                      ><span
                        v-if="data.resource"
                        class="browser-file-actions"
                        @click.stop
                        @pointerdown.stop
                        @keydown.stop
                      >
                        <small>{{ data.resource.size }}</small>
                        <ElButton link type="primary" @click="previewResource(data.resource)">{{
                          uiText('查看')
                        }}</ElButton>
                        <KnowledgeFileMenu
                          :resource="data.resource"
                          @edit="openResourceEditor(data.resource)"
                          @process="showProcessing(data.resource)"
                          @participation="toggleResource(data.resource)"
                          @remove="removeResource(data.resource)"
                        /> </span
                      ><span
                        v-else
                        class="directory-node-actions"
                        @click.stop
                        @pointerdown.stop
                        @keydown.stop
                      >
                        <small>{{ uiText('{0} 个文件', data.fileCount) }}</small>
                        <ElDropdown trigger="click">
                          <ElButton
                            link
                            class="directory-menu-button"
                            :aria-label="uiText('{0}目录操作', data.label)"
                            ><ElIcon><MoreFilled /></ElIcon
                          ></ElButton>
                          <template #dropdown
                            ><ElDropdownMenu>
                              <ElDropdownItem @click="addDirectory(data)">{{
                                uiText('新增子目录')
                              }}</ElDropdownItem>
                              <ElDropdownItem
                                v-if="data.id !== 'all'"
                                @click="renameDirectory(data)"
                                >{{ uiText('重命名') }}</ElDropdownItem
                              >
                              <ElDropdownItem
                                v-if="data.id !== 'all'"
                                divided
                                @click="deleteDirectory(data)"
                                >{{ uiText('删除目录') }}</ElDropdownItem
                              >
                            </ElDropdownMenu></template
                          >
                        </ElDropdown>
                      </span></span
                    >
                  </div>
                </template>
              </ElTree>
            </div>
            <div v-else class="resource-main">
              <ArtSearchBar
                class="mb-3"
                :items="[
                  { key: 'directory', label: uiText('目录') },
                  { key: 'keyword', label: uiText('关键词') },
                  { key: 'sort', label: uiText('排序') }
                ]"
                @search="resourceKeyword = resourceKeyword.trim()"
                @reset="resetResourceSearch"
              >
                <template #directory>
                  <ElTreeSelect
                    v-model="selectedDirectory"
                    :data="directoryTree"
                    node-key="id"
                    :props="{ label: 'label', children: 'children' }"
                    check-strictly
                    :aria-label="uiText('筛选文件目录')"
                  />
                </template>
                <template #keyword>
                  <ElInput
                    v-model="resourceKeyword"
                    clearable
                    :placeholder="uiText('搜索文件名或标签')"
                  />
                </template>
                <template #sort>
                  <ElSelect v-model="resourceSort">
                    <ElOption :label="uiText('自定义排序')" value="custom" />
                    <ElOption :label="uiText('名称排序')" value="name" />
                    <ElOption :label="uiText('最近更新')" value="updated" />
                  </ElSelect>
                </template>
              </ArtSearchBar>
              <div v-if="selectedResources.length" class="resource-batch"
                ><span>{{ uiText('已选 {0} 项', selectedResources.length) }}</span
                ><ElButton @click="batchMoveVisible = true">{{ uiText('移动到') }}</ElButton
                ><ElButton @click="batchTagVisible = true">{{ uiText('设置标签') }}</ElButton
                ><ElButton @click="batchParticipation(true)">{{ uiText('参与问答') }}</ElButton
                ><ElButton @click="batchParticipation(false)">{{
                  uiText('不参与问答')
                }}</ElButton></div
              >
              <VueDraggable
                v-model="displayedResources"
                :disabled="resourceSort !== 'custom'"
                target="tbody"
                handle=".resource-drag-handle"
                :animation="220"
                ghost-class="resource-drag-placeholder"
                chosen-class="resource-drag-chosen"
              >
                <ArtListTable
                  :data="displayedResources"
                  row-key="id"
                  :loading="loading"
                  @refresh="refresh"
                  @selection-change="selectedResources = $event"
                >
                  <template #left>
                    <ElButton v-ripple :loading="importingFiles > 0" @click="chooseLocalFiles()">{{
                      importingFiles
                        ? uiText('处理文件（') + importingFiles + '）'
                        : uiText('上传文件')
                    }}</ElButton>
                    <ElButton v-ripple @click="addDirectory(directoryTree[0])">{{
                      uiText('新建目录')
                    }}</ElButton>
                  </template>
                  <ElTableColumn type="selection" width="44" />
                  <ElTableColumn width="44"
                    ><template #default="{ row }"
                      ><span class="resource-drag-handle" :data-resource-id="row.id"
                        ><ElIcon><Rank /></ElIcon></span></template
                  ></ElTableColumn>
                  <ElTableColumn :label="uiText('资源')" min-width="240"
                    ><template #default="{ row }"
                      ><div class="resource-name"
                        ><ElImage
                          v-if="row.type === 'image' && row.preview"
                          class="resource-thumb"
                          :src="row.preview"
                          fit="cover"
                        /><div v-else-if="row.type === 'video'" class="resource-thumb video-thumb"
                          ><img :src="cover1" /><ElIcon><VideoPlay /></ElIcon></div
                        ><span v-else class="file-icon" :class="`file-${row.type}`"
                          ><ElIcon><component :is="resourceIcon(row.type)" /></ElIcon></span
                        ><div
                          ><b>{{ row.name }}</b
                          ><small>{{ row.size }}</small
                          ><ElButton
                            v-if="selectedDirectory === 'all'"
                            link
                            size="small"
                            @click="locateResource(row)"
                            >{{ directoryPath(row.directory) }}</ElButton
                          ></div
                        ></div
                      ></template
                    ></ElTableColumn
                  >
                  <ElTableColumn prop="type" :label="uiText('类型')" width="100"
                    ><template #default="{ row }"
                      ><ElTag effect="plain">{{ resourceTypeName(row.type) }}</ElTag></template
                    ></ElTableColumn
                  >
                  <ElTableColumn prop="parseStatus" :label="uiText('处理状态')" width="130"
                    ><template #default="{ row }"
                      ><ElTag
                        :type="parseTag(row.parseStatus)"
                        @click="showProcessing(row)"
                        style="cursor: pointer"
                        >{{ processingLabel(row.parseStatus) }}</ElTag
                      ></template
                    ></ElTableColumn
                  >
                  <ElTableColumn :label="uiText('参与问答')" width="100"
                    ><template #default="{ row }"
                      ><ElSwitch
                        :model-value="row.status === 'enabled'"
                        :disabled="row.parseStatus !== '已完成' && row.status !== 'enabled'"
                        @change="toggleResource(row)" /></template
                  ></ElTableColumn>
                  <ElTableColumn
                    v-if="showResourceDetails"
                    prop="chunks"
                    :label="uiText('分段数')"
                    width="85"
                  /><ElTableColumn :label="uiText('上传时间')" :width="TABLE_TIME_WIDTH">
                    <template #default="{ row }">{{
                      formatDateTime(row.createdAt, uiText('未记录'))
                    }}</template> </ElTableColumn
                  ><ElTableColumn :label="uiText('修改时间')" :width="TABLE_TIME_WIDTH">
                    <template #default="{ row }">{{
                      formatDateTime(row.updatedAt, uiText('未记录'))
                    }}</template> </ElTableColumn
                  ><ElTableColumn
                    v-if="showResourceDetails"
                    prop="parsedAt"
                    :label="uiText('最后解析')"
                    :width="TABLE_TIME_WIDTH"
                  />
                  <ElTableColumn
                    :label="uiText('操作')"
                    :width="actionColumnWidth(2)"
                    column-key="operation"
                    fixed="right"
                  >
                    <template #default="{ row }">
                      <ArtButtonTable
                        type="view"
                        :label="uiText('预览')"
                        @click="previewResource(row)" />
                      <KnowledgeFileMenu
                        table
                        :resource="row"
                        @edit="openResourceEditor(row)"
                        @process="showProcessing(row)"
                        @participation="toggleResource(row)"
                        @remove="removeResource(row)" /></template
                  ></ElTableColumn>
                </ArtListTable>
              </VueDraggable>
            </div>
          </div>
        </ElCard>
      </section>
    </KnowledgeLibraryHome>
    <ElDrawer
      v-else
      v-model="detailVisible"
      :title="isDialogue ? detailRow?.name : labels.detail"
      size="min(600px, 96vw)"
    >
      <template v-if="detailRow">
        <div v-if="kind === 'digital'" class="digital-profile">
          <ElImage :src="detailRow.avatar" fit="cover" :preview-src-list="[detailRow.avatar]" />
          <div
            ><h3>{{ detailRow.name }}</h3
            ><p>{{ detailRow.description }}</p></div
          >
        </div>
        <ElDescriptions :column="1" border
          ><ElDescriptionsItem v-for="item in details" :key="item.label" :label="item.label">{{
            item.value || '-'
          }}</ElDescriptionsItem></ElDescriptions
        >
        <ElDivider content-position="left">{{
          kind === 'prompt'
            ? uiText('规则内容')
            : kind === 'script'
              ? uiText('屏幕文案')
              : uiText('内容与说明')
        }}</ElDivider>
        <div class="detail-content">{{
          detailRow.content || detailRow.description || detailRow.remark || uiText('暂无说明')
        }}</div>
        <PromptVersions
          v-if="kind === 'prompt'"
          :row="detailRow"
          :persist="savePolicyRow"
          @refresh="refreshPromptVersions"
        />
        <div v-if="isDialogue" class="detail-actions">
          <ElButton type="primary" @click="openEditor(detailRow)">{{ labels.edit }}</ElButton>
          <ElButton @click="openTest">{{
            kind === 'prompt' ? uiText('预演规则') : uiText('预览话术')
          }}</ElButton>
          <ElButton @click="copyRow(detailRow)">{{
            kind === 'prompt' ? uiText('复制规则') : uiText('复制话术')
          }}</ElButton>
        </div>
      </template>
    </ElDrawer>

    <ElDialog
      v-model="resourcePreviewVisible"
      destroy-on-close
      class="resource-dialog resource-preview-dialog"
      :title="currentResource?.name || currentResource?.originalName"
      :width="resourceDialogWidth"
      align-center
    >
      <KnowledgeDocumentPreview
        v-if="currentResource"
        :resource="currentResource"
        :segment="Number(knowledgeRoute.query.segment) || undefined"
        :excerpt-key="
          typeof knowledgeRoute.query.excerptKey === 'string'
            ? knowledgeRoute.query.excerptKey
            : undefined
        "
      />
      <template #footer
        ><ElButton @click="resourcePreviewVisible = false">{{ uiText('关闭') }}</ElButton
        ><ElButton @click="downloadResource(currentResource!)">{{ uiText('下载') }}</ElButton
        ><ElButton @click="replaceResource(currentResource!)">{{ uiText('替换文件') }}</ElButton
        ><ElButton type="primary" @click="editFromPreview">{{
          ['text', 'markdown'].includes(currentResource?.type || '')
            ? uiText('编辑正文')
            : uiText('编辑说明')
        }}</ElButton></template
      >
    </ElDialog>

    <ElDialog
      v-model="resourceEditorVisible"
      destroy-on-close
      class="resource-dialog resource-editor-dialog"
      :title="uiText('编辑知识资源')"
      :width="resourceDialogWidth"
      align-center
      :close-on-click-modal="false"
      :before-close="closeResourceEditor"
    >
      <ElForm :model="resourceForm" label-width="90px"
        ><ElFormItem :label="uiText('资源名称')"><ElInput v-model="resourceForm.name" /></ElFormItem
        ><ElFormItem :label="uiText('资料出处')"
          ><ElInput
            v-model="resourceForm.source"
            :placeholder="uiText('出版物、馆藏说明或原始资料地址')" /></ElFormItem
        ><ElFormItem :label="uiText('关联对象')"
          ><ElInput
            v-model="resourceForm.relatedObject"
            :placeholder="uiText('文物或文化主题名称')" /></ElFormItem
        ><ElFormItem :label="uiText('展示权限')"
          ><ElCheckbox v-model="resourceForm.allowDisplay">{{
            uiText('允许客户端展示')
          }}</ElCheckbox
          ><ElCheckbox v-model="resourceForm.allowDownload">{{
            uiText('允许客户端下载')
          }}</ElCheckbox></ElFormItem
        ><ElFormItem :label="uiText('资源类型')"
          ><ElTag effect="plain">{{
            resourceTypeName(resourceForm.type || 'markdown')
          }}</ElTag></ElFormItem
        ><ElFormItem
          :label="
            ['text', 'markdown'].includes(resourceForm.type || '')
              ? uiText('资源内容')
              : uiText('文件说明')
          "
          ><MarkdownEditor
            v-if="resourceForm.type === 'markdown' || resourceForm.type === 'text'"
            :key="resourceForm.id"
            v-model="resourceEditorContent"
            class="!w-full" /><ElInput
            v-else
            v-model="resourceForm.fileDescription"
            type="textarea"
            :rows="9"
            maxlength="6000"
            show-word-limit
            :placeholder="uiText('输入文件说明')"
        /></ElFormItem>
        <ElFormItem :label="uiText('标签')">
          <ElSelect v-model="resourceTagNames" multiple filterable :aria-label="uiText('文件标签')">
            <ElOptionGroup
              v-for="group in knowledgeTagGroups"
              :key="group.label"
              :label="group.label"
            >
              <ElOption
                v-for="tag in group.tags"
                :key="tag.id"
                :label="tag.name"
                :value="tag.name"
              />
            </ElOptionGroup>
          </ElSelect>
        </ElFormItem>
      </ElForm>
      <template #footer
        ><ElButton @click="closeResourceEditor(() => (resourceEditorVisible = false))">{{
          uiText('取消')
        }}</ElButton
        ><ElButton
          v-if="['text', 'markdown'].includes(resourceForm.type || '')"
          :disabled="resourceSaving"
          @click="saveResource(false)"
          >{{ uiText('保存草稿') }}</ElButton
        ><ElButton type="primary" :loading="resourceSaving" @click="saveResource(true)">{{
          ['text', 'markdown'].includes(resourceForm.type || '')
            ? uiText('保存正文')
            : uiText('保存说明')
        }}</ElButton></template
      >
    </ElDialog>

    <ElDialog v-model="batchMoveVisible" :title="uiText('移动资源')" width="520px"
      ><ElTreeSelect
        v-model="batchDirectory"
        :data="directoryTree[0]?.children || []"
        node-key="id"
        :props="{ label: 'label', children: 'children' }"
        check-strictly
        :placeholder="uiText('选择目标目录')"
        style="width: 100%"
      /><template #footer
        ><ElButton @click="batchMoveVisible = false">{{ uiText('取消') }}</ElButton
        ><ElButton type="primary" :disabled="!batchDirectory" @click="moveBatch">{{
          uiText('移动')
        }}</ElButton></template
      ></ElDialog
    >
    <ElDialog v-model="batchTagVisible" :title="uiText('批量设置标签')" width="min(520px, 94vw)">
      <ElSelect
        v-model="batchTags"
        multiple
        filterable
        :aria-label="uiText('批量文件标签')"
        style="width: 100%"
      >
        <ElOptionGroup v-for="group in knowledgeTagGroups" :key="group.label" :label="group.label">
          <ElOption v-for="tag in group.tags" :key="tag.id" :label="tag.name" :value="tag.name" />
        </ElOptionGroup>
      </ElSelect>
      <p>{{ uiText('所选资源的标签将替换为以上标签。') }}</p>
      <template #footer
        ><ElButton @click="batchTagVisible = false">{{ uiText('取消') }}</ElButton
        ><ElButton type="primary" @click="saveBatchTags">{{ uiText('保存') }}</ElButton></template
      ></ElDialog
    >
    <ElDialog
      v-model="testVisible"
      :title="kind === 'prompt' ? uiText('预演回答规则') : uiText('预览场景话术')"
      width="min(680px, 94vw)"
      align-center
    >
      <ElForm label-width="86px"
        ><ElFormItem
          v-for="v in kind === 'prompt' ? detailRow?.variableDefs || [] : []"
          :key="v.name"
          :label="uiText(variableLabels[v.name] || v.name)"
          ><ElInput
            v-model="testVariables[v.name]"
            :type="['question', 'context', 'answer'].includes(v.name) ? 'textarea' : 'text'"
            :rows="2"
            :placeholder="v.defaultValue || uiText('输入测试值')" /></ElFormItem
        ><ElFormItem :label="kind === 'prompt' ? uiText('规则预演') : uiText('话术预览')"
          ><div class="test-result">{{
            testResult || uiText('填入示例值后，可查看替换变量后的规则正文。')
          }}</div></ElFormItem
        ></ElForm
      >
      <template #footer
        ><ElButton @click="testVisible = false">{{ uiText('关闭') }}</ElButton
        ><ElButton v-if="kind === 'prompt'" type="primary" @click="runTest">{{
          uiText('生成预演')
        }}</ElButton></template
      >
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import { TABLE_TIME_WIDTH, actionColumnWidth } from '@/utils/table/columnLayout'
  import { uiText } from '@/locales/labels'
  import { useRoute, useRouter } from 'vue-router'
  import { sceneState } from './scene-store'
  import {
    ElAvatar,
    ElButton,
    ElDrawer,
    ElMessage,
    ElMessageBox,
    ElTag,
    type FormInstance,
    type FormRules,
    type TreeInstance
  } from 'element-plus'
  import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
  import { useTableColumns } from '@/hooks/core/useTableColumns'
  import { formatDateTime } from '@/utils/date'
  import avatar1 from '@/assets/images/avatar/avatar1.webp'
  import avatar2 from '@/assets/images/avatar/avatar2.webp'
  import avatar3 from '@/assets/images/avatar/avatar3.webp'
  import cover1 from '@/assets/images/cover/img1.webp'
  import MarkdownEditor from '../knowledge/components/MarkdownEditor.vue'
  import { libraryRevision, syncLibrary } from '../digital/detail/debug-knowledge'
  import KnowledgeLibraryHome from '../knowledge/components/KnowledgeLibraryHome.vue'
  import KnowledgeDocumentPreview from '../knowledge/components/KnowledgeDocumentPreview.vue'
  import KnowledgeFileMenu from '../knowledge/components/KnowledgeFileMenu.vue'
  import {
    knowledgeFileType,
    processKnowledgeFile,
    readResourceBlob,
    readResourceDocument,
    removeKnowledgeAsset
  } from '../knowledge/knowledge-documents'
  import { VueDraggable } from 'vue-draggable-plus'
  import { useMediaQuery } from '@vueuse/core'
  import {
    Document as FileDocument,
    ArrowDown,
    ArrowUp,
    Folder,
    FolderAdd,
    FolderOpened,
    Grid,
    Headset,
    List,
    Memo,
    MoreFilled,
    Notebook,
    Paperclip,
    Picture,
    Rank,
    Tickets,
    Upload,
    VideoPlay
  } from '@element-plus/icons-vue'
  import PromptVersions from './PromptVersions.vue'
  import { useDialoguePolicy } from '../dialogue-config/useDialoguePolicy'
  import {
    aiState,
    knowledgeTagGroups,
    artifactTheme,
    artifactCategories,
    artifactEras,
    historyTheme,
    historyEras,
    knowledgeCategoryName,
    persistAiState,
    refreshKnowledge,
    clone,
    references,
    scriptEvents,
    initialDirectories,
    type KnowledgeResource as Resource
  } from './ai-store'
  type Kind = 'knowledge' | 'prompt' | 'script' | 'digital'
  type Row = Record<string, any> & {
    id: number
    name: string
    status: 'enabled' | 'disabled'
    updatedAt: string
  }
  const props = defineProps<{ kind: Kind }>()
  const { kind } = toRefs(props)
  const policy = useDialoguePolicy(kind)
  const isDialogue = computed(() => kind.value === 'prompt' || kind.value === 'script')
  const variableLabels: Record<string, string> = {
    question: '用户问题',
    context: '参考资料',
    ageGroup: '学段',
    artifact: '文物名称',
    answer: '待复核回答'
  }
  const actionLabels: Record<string, string> = {
    none: '无',
    retry: '重试',
    recommend: '推荐问题',
    home: '返回首页'
  }
  const labelsByKind = {
    knowledge: {
      add: uiText('新建知识库'),
      edit: uiText('编辑知识库'),
      detail: uiText('知识库详情'),
      empty: uiText('尚未创建知识库'),
      tip: uiText('文档保存在服务端，支持提取正文、分段和导入表格问答。')
    },
    prompt: {
      add: uiText('新建回答规则'),
      edit: uiText('编辑回答规则'),
      detail: uiText('回答规则详情'),
      empty: uiText('尚未创建回答规则'),
      tip: uiText('编辑保存为草稿，详情中的发布操作会生成新版本；数字人固定使用其选定版本。')
    },
    script: {
      add: uiText('新建场景话术'),
      edit: uiText('编辑场景话术'),
      detail: uiText('场景话术详情'),
      empty: uiText('尚未配置场景话术'),
      tip: uiText('兜底话术应明确友好，不应补充未经知识库验证的事实。')
    },
    digital: {
      add: uiText('新建数字人'),
      edit: uiText('编辑数字人'),
      detail: uiText('数字人详情'),
      empty: uiText('尚未创建数字人'),
      tip: uiText('在这里绑定知识库、提示词与欢迎话术；形象和声音后续单独配置。')
    }
  }
  const labels = computed(() => labelsByKind[kind.value])
  const nameLabel = computed(
    () =>
      ({
        knowledge: uiText('知识库名称'),
        prompt: uiText('规则名称'),
        script: uiText('话术名称'),
        digital: uiText('数字人名称')
      })[kind.value]
  )
  const rows = computed<Row[]>({
    get: () => (policy.active.value ? policy.rows.value : aiState[kind.value]),
    set: (value) => {
      aiState[kind.value] = value
    }
  })
  const search = ref<Record<string, any>>({})
  const applied = ref<Record<string, any>>({})
  const loading = ref(false)
  const saving = ref(false)
  const editorVisible = ref(false)
  const detailVisible = ref(false)
  const editingId = ref<number>()
  const detailRow = ref<Row>()
  watch(policy.scope, () => {
    if (!policy.active.value) return
    editorVisible.value = false
    detailVisible.value = false
    detailRow.value = undefined
  })
  const form = reactive<Record<string, any>>({})
  const scriptActionOptions = computed(() =>
    Object.entries(actionLabels).filter(
      ([key]) => key !== 'recommend' || form.action === 'recommend'
    )
  )
  const scriptGuides = computed(() => {
    const guides: { id: string | number; name: string }[] = sceneState.identities.map(
      ({ id, name }) => ({ id, name })
    )
    if (form.digitalId && !guides.some((guide) => guide.id === form.digitalId)) {
      guides.push({
        id: form.digitalId,
        name:
          aiState.digital.find((guide) => guide.id === form.digitalId)?.name ||
          form.digitalHuman ||
          String(form.digitalId)
      })
    }
    return guides
  })
  const eraField = computed(() => ('historyEra' in form ? 'historyEra' : 'artifactEra'))
  const formRef = ref<FormInstance>()
  const pagination = reactive({ current: 1, size: 20, total: 0 })
  const resources = computed<Resource[]>({
    get: () => {
      const id = String(detailRow.value?.id || 1)
      return aiState.resourcesByBase[id] ?? (aiState.resourcesByBase[id] = [])
    },
    set: (value) => {
      aiState.resourcesByBase[String(detailRow.value?.id || 1)] = value
    }
  })
  const resourceTypes = [
    { label: uiText('纯文本'), value: 'text' },
    { label: 'Markdown', value: 'markdown' },
    { label: uiText('Word 文档'), value: 'document' },
    { label: 'PDF', value: 'pdf' },
    { label: uiText('演示文稿'), value: 'presentation' },
    { label: uiText('图片'), value: 'image' },
    { label: uiText('视频'), value: 'video' },
    { label: uiText('音频'), value: 'audio' },
    { label: 'Excel', value: 'spreadsheet' },
    { label: uiText('其他文件'), value: 'file' }
  ]
  const fileView = ref<'tree' | 'list'>('tree')
  const resourceKeyword = ref(''),
    resourcePreviewVisible = ref(false),
    resourceEditorVisible = ref(false),
    currentResource = ref<Resource>()
  const resourceForm = reactive<Partial<Resource>>({})
  const testVariables = ref<Record<string, string>>({}),
    testVisible = ref(false),
    testResult = ref('')
  const resourceSort = ref('custom'),
    showResourceDetails = ref(false)
  const selectedResources = ref<Resource[]>([]),
    batchMoveVisible = ref(false),
    batchTagVisible = ref(false),
    batchDirectory = ref<string>(),
    batchTags = ref<string[]>([])
  const resourceTagNames = computed({
    get: () => resourceForm.tags?.split(',').filter(Boolean) || [],
    set: (tags: string[]) => {
      resourceForm.tags = tags.join(',')
    }
  })
  let resourceInitial = ''
  watch(fileView, () => {
    selectedResources.value = []
  })
  const moveUndo = ref<{ base: number; order: number[]; directories: Record<number, string> }>()
  function captureMove() {
    moveUndo.value = {
      base: detailRow.value?.id || 1,
      order: resources.value.map((r) => r.id),
      directories: Object.fromEntries(resources.value.map((r) => [r.id, r.directory]))
    }
  }
  function undoResourceMove() {
    const undo = moveUndo.value
    if (!undo || undo.base !== (detailRow.value?.id || 1)) return
    resources.value.forEach((r) => {
      if (undo.directories[r.id]) r.directory = undo.directories[r.id]
    })
    resources.value = [...resources.value].sort((a, b) => {
      const ai = undo.order.indexOf(a.id),
        bi = undo.order.indexOf(b.id)
      return (ai < 0 ? Infinity : ai) - (bi < 0 ? Infinity : bi)
    })
    moveUndo.value = undefined
  }
  function locateResource(row: Resource) {
    selectedDirectory.value = row.directory
    resourceKeyword.value = ''
  }
  function saveBatchTags() {
    const tags = batchTags.value.join(',')
    const changedAt = new Date().toISOString()
    for (const resource of selectedResources.value) {
      if (resource.tags === tags) continue
      resource.tags = tags
      resource.updatedAt = changedAt
    }
    batchTagVisible.value = false
  }
  async function moveBatch() {
    if (!batchDirectory.value) return
    captureMove()
    selectedResources.value.forEach((r) => {
      r.directory = batchDirectory.value!
      r.updatedAt = new Date().toISOString()
    })
    batchMoveVisible.value = false
    await persistAiState()
    ElMessage.success(uiText('资源已移动，可撤销'))
  }
  async function batchParticipation(enabled: boolean) {
    selectedResources.value.forEach((r) => {
      if (!enabled || r.parseStatus === '已完成') r.status = enabled ? 'enabled' : 'disabled'
    })
    await persistAiState()
    ElMessage.success(uiText('参与问答设置已更新'))
  }
  function directoryPath(id: string) {
    function find(nodes: Directory[], parents: string[]): string | undefined {
      for (const n of nodes) {
        const path = [...parents, n.label]
        if (n.id === id) return path.join(' / ')
        const result = find(n.children || [], path)
        if (result) return result
      }
    }
    return find(directoryTree.value, []) || uiText('未知目录')
  }
  function processingLabel(value: string) {
    return (
      (
        {
          已完成: uiText('已解析'),
          等待解析: uiText('待处理'),
          不参与解析: uiText('仅保存附件')
        } as Record<string, string>
      )[value] || uiText(value)
    )
  }
  async function showProcessing(r: Resource) {
    if (r.parseStatus === '已完成') return previewResource(r)
    if (r.parseStatus === '不参与解析')
      return void ElMessage.info(uiText('该附件保留原文件，可供预览或下载。'))
    if (!r.assetKey && !r.preview && !['text', 'markdown'].includes(r.type)) {
      ElMessage.warning(uiText('该记录没有可处理的原文件，请选择文件后重新解析。'))
      chooseLocalFiles(r)
      return
    }
    const base = detailRow.value
    if (!base || workingFiles.has(r)) return
    try {
      await ElMessageBox.confirm(
        uiText(r.parseError || '') || uiText('按当前知识库的分段设置重新处理此文件？'),
        uiText('处理文件'),
        { confirmButtonText: uiText('重新解析'), cancelButtonText: uiText('取消') }
      )
    } catch {
      return
    }
    if (workingFiles.has(r)) return
    workingFiles.add(r)
    try {
      const blob = await readResourceBlob(r)
      const saved = await storeKnowledgeFile(blob, r.name, base, r.directory, r, r.type)
      if (saved && !saved.parseError) ElMessage.success(uiText('文件已重新解析'))
    } catch (cause) {
      reportFileError(cause)
    } finally {
      workingFiles.delete(r)
    }
  }
  async function closeResourceEditor(done: () => void) {
    if (JSON.stringify(resourceForm) !== resourceInitial) {
      try {
        await ElMessageBox.confirm(uiText('放弃未保存的内容？'), uiText('未保存修改'), {
          type: 'warning'
        })
      } catch {
        return
      }
    }
    done()
  }
  watch(
    () => detailRow.value?.id,
    () => {
      selectedResources.value = []
      moveUndo.value = undefined
      batchDirectory.value = undefined
    }
  )
  const resourceDialogWidth = 'min(1200px, 94vw)'
  const resourceEditorContent = computed({
    get: () => resourceForm.content || '',
    set: (value: string) => {
      resourceForm.content = value
    }
  })
  type Directory = {
    id: string
    label: string
    children?: Directory[]
    resource?: Resource
    fileCount?: number
  }
  const directoryTree = computed<Directory[]>({
    get: () => {
      const id = String(detailRow.value?.id || 1)
      return (
        aiState.directoriesByBase[id] ?? (aiState.directoriesByBase[id] = clone(initialDirectories))
      )
    },
    set: (value) => {
      aiState.directoriesByBase[String(detailRow.value?.id || 1)] = value
    }
  })
  const selectedDirectory = ref('all')
  const uploadDirectory = computed(() => {
    if (selectedDirectory.value !== 'all') return selectedDirectory.value
    const root = directoryTree.value[0]
    return findDirectory(directoryTree.value, 'overview')?.id || root?.children?.[0]?.id || 'all'
  })
  const knowledgeRules: FormRules = {
    name: [
      { required: true, whitespace: true, message: uiText('请输入知识库名称'), trigger: 'blur' }
    ],
    artifactCategory: [{ required: true, message: uiText('请选择文物类别'), trigger: 'change' }]
  }
  const rules: FormRules = {
    name: [{ required: true, message: uiText('请输入名称'), trigger: 'blur' }],
    scene: [{ required: true, message: uiText('请选择场景'), trigger: 'change' }],
    version: [{ required: true, message: uiText('请输入版本'), trigger: 'blur' }],
    category: [{ required: true, message: uiText('请选择类型'), trigger: 'change' }],
    role: [{ required: true, message: uiText('请选择角色'), trigger: 'change' }],
    knowledge: [{ required: true, message: uiText('请选择知识库'), trigger: 'change' }],
    prompt: [{ required: true, message: uiText('请选择提示词'), trigger: 'change' }],
    content: [{ required: true, message: uiText('请输入内容'), trigger: 'blur' }]
  }
  const searchItems = computed(() => [
    {
      key: 'keyword',
      label: uiText('关键词'),
      type: 'input',
      props: {
        clearable: true,
        placeholder: isDialogue.value ? uiText('搜索名称、标签或正文') : uiText('搜索名称或内容'),
        'aria-label': isDialogue.value
          ? kind.value === 'prompt'
            ? uiText('搜索回答规则')
            : uiText('搜索场景话术')
          : undefined
      }
    },
    {
      key: 'status',
      label: uiText('状态'),
      type: 'select',
      props: {
        clearable: true,
        placeholder: uiText('全部状态'),
        'aria-label': isDialogue.value ? uiText('筛选状态') : undefined,
        options: [
          { label: uiText('启用'), value: 'enabled' },
          { label: uiText('停用'), value: 'disabled' }
        ]
      }
    },
    {
      key: 'tag',
      label: uiText('标签'),
      type: 'select',
      hidden: !isDialogue.value,
      props: {
        clearable: true,
        placeholder: uiText('全部标签'),
        'aria-label': uiText('筛选对话标签'),
        options: isDialogue.value
          ? dialogueTags.value.map((value) => ({ label: uiText(value), value }))
          : []
      }
    }
  ])
  const activeSearch = computed(() => (isDialogue.value ? search.value : applied.value))
  function dialogueTag(row: Row) {
    if (kind.value === 'prompt')
      return row.scene === '安全审核' ? uiText('内容审核') : row.scene || uiText('通用回答')
    switch (row.event) {
      case 'modernPolitics':
      case 'modernWar':
      case 'nationalSecurity':
        return '时政与安全'
      case 'violence':
      case 'graphic':
      case 'abuse':
      case 'sensitive':
        return '内容审核'
      case 'serviceError':
      case 'offline':
      case 'timeout':
        return '服务异常'
      case 'recordingTooShort':
        return '语音输入'
      case 'noAnswer':
        return '提问澄清'
      default:
        return '访客互动'
    }
  }
  const dialogueTags = computed(() => [...new Set(rows.value.map(dialogueTag))])
  const filtered = computed(() => {
    const { keyword, status } = activeSearch.value
    const term = String(keyword || '')
      .trim()
      .toLowerCase()
    return rows.value.filter((r) => {
      if (status && r.status !== status) return false
      if (isDialogue.value && search.value.tag && dialogueTag(r) !== search.value.tag) return false
      if (!term) return true
      const fields = [r.name, r.content, r.theme, r.scene, r.category]
      if (isDialogue.value) fields.push(dialogueTag(r))
      if (kind.value === 'script')
        fields.push(r.spokenContent, scriptScopeName(r), scriptEventName(r))
      return fields.some((field) =>
        String(field || '')
          .toLowerCase()
          .includes(term)
      )
    })
  })
  const pageRows = computed(() =>
    filtered.value.slice(
      (pagination.current - 1) * pagination.size,
      pagination.current * pagination.size
    )
  )
  const hasSearch = computed(() =>
    Boolean(activeSearch.value.keyword || activeSearch.value.status || activeSearch.value.tag)
  )
  watch([() => search.value.keyword, () => search.value.status, () => search.value.tag], () => {
    if (isDialogue.value) pagination.current = 1
  })
  watch(
    filtered,
    (v) => {
      pagination.total = v.length
    },
    { immediate: true }
  )
  const summary = computed(() => [
    {
      label: uiText('配置总数'),
      value: rows.value.length,
      icon: 'ri:user-smile-line'
    },
    {
      label: uiText('已启用'),
      value: rows.value.filter((r) => r.status === 'enabled').length,
      icon: 'ri:checkbox-circle-line'
    },
    {
      label: uiText('待配置/停用'),
      value: rows.value.filter((r) => r.status === 'disabled').length,
      icon: 'ri:time-line'
    },
    {
      label: uiText('累计会话'),
      value: rows.value.reduce((n, r) => n + (r.sessions || 0), 0).toLocaleString(),
      icon: 'ri:bar-chart-box-line'
    }
  ])
  const statusCol = {
    prop: 'status',
    label: uiText('状态'),
    width: 90,
    formatter: (r: Row) =>
      h(ElTag, { type: r.status === 'enabled' ? 'success' : 'info' }, () =>
        r.status === 'enabled' ? uiText('启用') : uiText('停用')
      )
  }
  const opCol = {
    prop: 'operation',
    label: uiText('操作'),
    width: actionColumnWidth(3),
    fixed: 'right' as const,
    disabled: true,
    formatter: (r: Row) =>
      h('div', { class: 'flex items-center' }, [
        h(ArtButtonTable, { type: 'view', onClick: () => showDetail(r) }),
        h(ArtButtonTable, { type: 'edit', onClick: () => openEditor(r) }),
        h(ArtButtonTable, { type: 'delete', onClick: () => remove(r) })
      ])
  }
  const { columns, columnChecks } = useTableColumns<Row>(() => {
    const c: any[] = isDialogue.value
      ? []
      : [{ type: 'globalIndex', label: uiText('序号'), width: 70 }]
    if (kind.value === 'digital')
      c.push({
        prop: 'avatar',
        label: uiText('形象'),
        width: 86,
        fixed: 'left',
        formatter: (r: Row) =>
          h(ElAvatar, {
            src: r.avatar,
            shape: 'square',
            size: 48,
            onClick: () => showDetail(r),
            style: 'cursor:pointer'
          })
      })
    c.push({
      prop: 'name',
      label: isDialogue.value ? nameLabel.value : uiText('名称'),
      minWidth: 170,
      fixed: 'left',
      showOverflowTooltip: true
    })
    if (kind.value === 'knowledge')
      c.push(
        { prop: 'theme', label: uiText('所属主题'), width: 130 },
        {
          prop: 'documents',
          label: uiText('资源数'),
          width: 90,
          formatter: (r: Row) => aiState.resourcesByBase[String(r.id)]?.length || 0
        },
        { prop: 'description', label: uiText('说明'), minWidth: 180, showOverflowTooltip: true }
      )
    if (kind.value === 'prompt')
      c.push(
        { prop: 'scene', label: uiText('适用场景'), width: 110 },
        { prop: 'content', label: uiText('规则内容'), minWidth: 220, showOverflowTooltip: true },
        {
          prop: 'version',
          label: uiText('已发布版本'),
          width: 110,
          formatter: publishedVersionName
        }
      )
    if (kind.value === 'script')
      c.push(
        { prop: 'event', label: uiText('触发事件'), minWidth: 135, formatter: scriptEventName },
        {
          prop: 'digitalHuman',
          label: uiText('适用数字人'),
          width: 130,
          formatter: scriptScopeName
        },
        { prop: 'content', label: uiText('屏幕文案'), minWidth: 220, showOverflowTooltip: true }
      )
    if (kind.value === 'digital')
      c.push(
        { prop: 'role', label: uiText('角色类型'), width: 140 },
        { prop: 'knowledge', label: uiText('绑定知识库'), minWidth: 180 },
        { prop: 'prompt', label: uiText('提示词模板'), minWidth: 160 },
        { prop: 'welcome', label: uiText('欢迎话术'), minWidth: 150 },
        { prop: 'sessions', label: uiText('累计会话'), width: 100 }
      )
    if (isDialogue.value)
      c.push({
        prop: 'dialogueTag',
        label: uiText('标签'),
        width: 120,
        formatter: (r: Row) => h(ElTag, { type: 'info' }, () => uiText(dialogueTag(r)))
      })
    else
      c.push({
        prop: 'references',
        label: uiText('使用情况'),
        minWidth: 130,
        formatter: (r: Row) =>
          h(
            ElButton,
            {
              link: true,
              type: 'primary',
              onClick: () =>
                ElMessageBox.alert(
                  references(kind.value, r.id).join('、') || uiText('暂无引用'),
                  uiText('引用对象')
                )
            },
            () => uiText('{0} 个引用', references(kind.value, r.id).length)
          )
      })
    return [
      ...c,
      statusCol,
      {
        prop: 'updatedAt',
        label: uiText('更新时间'),
        width: TABLE_TIME_WIDTH,
        formatter: (r: Row) => formatDateTime(r.updatedAt)
      },
      opCol
    ]
  })
  const smallScreen = useMediaQuery('(max-width: 640px)')
  const displayColumns = computed(() =>
    isDialogue.value && smallScreen.value
      ? columns.value
          .filter((column: { prop: string }) => ['name', 'operation'].includes(column.prop))
          .map((column: { prop: string }) => ({
            ...column,
            fixed: false,
            ...(column.prop === 'operation' ? { width: actionColumnWidth(3) } : { minWidth: 120 })
          }))
      : columns.value
  )
  const blank = () => ({
    event: 'serviceError',
    scope: 'global',
    digitalId: undefined,
    spokenContent: '',
    translations: {} as Record<string, string>,
    action: 'retry',
    variableDefs: [],
    publishedVersion: 0,
    releases: [],
    name: '',
    status: 'enabled',
    remark: '',
    theme: '',
    chunkSize: 800,
    overlap: 120,
    scene: '',
    version: 'V1.0',
    content: '',
    variables: '',
    category: '',
    digitalHuman: uiText('全部数字人'),
    trigger: '',
    role: '',
    knowledge: '',
    prompt: '',
    welcome: '通用欢迎语',
    description: ''
  })
  function applySearch(v: Record<string, any>) {
    applied.value = { ...v }
    pagination.current = 1
  }
  function resetSearch() {
    search.value = {}
    applied.value = {}
    pagination.current = 1
  }
  async function refresh() {
    if (isDialogue.value) return reloadPolicy()
    loading.value = true
    try {
      if (kind.value === 'knowledge') await refreshKnowledge()
      await nextTick()
      ElMessage.success(uiText('数据已刷新'))
    } catch {
      ElMessage.error(uiText('刷新数据失败，请重试'))
    } finally {
      loading.value = false
    }
  }
  async function reloadPolicy() {
    editorVisible.value = false
    detailVisible.value = false
    await policy.load()
  }
  async function refreshPromptVersions() {
    const current = detailRow.value
    if (!current || policy.busy.value) return
    await policy.load()
    if (detailRow.value !== current) return
    if (policy.error.value) {
      ElMessage.error(policy.error.value)
      return
    }
    detailRow.value = rows.value.find((row) => row.id === current.id)
    if (!detailRow.value) detailVisible.value = false
  }
  async function savePolicyRow(row: Row) {
    const next = rows.value.map((old) => (old.id === row.id ? row : old))
    if (!(await policy.commit(next))) return false
    if (detailRow.value?.id === row.id)
      detailRow.value = rows.value.find((old) => old.id === row.id)
    return true
  }
  function changeSize(v: number) {
    pagination.size = v
    pagination.current = 1
  }
  function changePage(v: number) {
    pagination.current = v
  }
  function publishedVersionName(row: Row) {
    return row.publishedVersion ? `V${row.publishedVersion}` : '未发布'
  }
  function scriptEventName(row: Row) {
    return scriptEvents.find((event) => event.key === row.event)?.label || row.category || row.event
  }
  function scriptScopeName(row: Row) {
    return row.scope === 'digital'
      ? sceneState.identities.find((guide) => guide.id === row.digitalId)?.name ||
          row.digitalHuman ||
          String(row.digitalId)
      : '全部数字人'
  }
  function openEditor(r?: Row, theme?: string | null, subcategory?: string) {
    editingId.value = r?.id
    Object.keys(form).forEach((k) => delete form[k])
    if (kind.value === 'knowledge') {
      Object.assign(form, {
        name: r?.name || '',
        description: r?.description ?? r?.remark ?? '',
        status: r?.status || 'enabled'
      })
      const directory = r ? knowledgeCategoryName(r) : theme?.trim() || ''
      if (!r) Object.assign(form, { theme: directory, chunkSize: 800, overlap: 120 })
      if (directory === artifactTheme) {
        form.artifactCategory =
          r?.artifactCategory || artifactCategories.find((item) => item === subcategory) || '其他类'
        form.artifactEra = r?.artifactEra || ''
      } else if (directory === historyTheme) {
        form.historyEra = r?.historyEra ?? historyEras.find((era) => era === subcategory) ?? ''
      }
    } else {
      Object.assign(
        form,
        blank(),
        r ? clone(r) : {},
        kind.value === 'digital' && !r ? { avatar: avatar1 } : {}
      )
    }
    configInitial = JSON.stringify(form)
    editorVisible.value = true
    nextTick(() => {
      formRef.value?.clearValidate()
      configInitial = JSON.stringify(form)
    })
  }
  function createKnowledge(theme?: string | null, subcategory?: string) {
    openEditor(undefined, theme, subcategory)
  }
  function importFaq() {
    const queue = [...directoryTree.value]
    while (queue.length) {
      const node = queue.shift()!
      if (/faq|问答/i.test(node.label)) {
        selectedDirectory.value = node.id
        break
      }
      queue.push(...(node.children || []))
    }
    chooseLocalFiles()
  }
  async function save() {
    if (!formRef.value || !(await formRef.value.validate().catch(() => false))) return
    if (
      editingId.value &&
      form.status === 'disabled' &&
      references(kind.value, editingId.value).length
    ) {
      if (kind.value === 'script') {
        try {
          await ElMessageBox.confirm(
            uiText('停用后部分草稿将缺少自动匹配话术，已发布快照不变。继续停用？'),
            uiText('引用提醒'),
            { type: 'warning' }
          )
        } catch {
          return
        }
      } else
        return void ElMessage.warning(
          uiText('仍被引用，请先调整：') + references(kind.value, editingId.value).join('、')
        )
    }
    if (kind.value === 'script') {
      if (!form.event || (form.scope === 'digital' && !form.digitalId))
        return void ElMessage.warning(uiText('请选择触发事件和适用数字人'))
      if (
        form.status === 'enabled' &&
        rows.value.some(
          (r) =>
            r.id !== editingId.value &&
            r.status === 'enabled' &&
            r.event === form.event &&
            r.scope === form.scope &&
            (r.scope === 'global' || r.digitalId === form.digitalId)
        )
      )
        return void ElMessage.warning(uiText('此范围内该事件已有启用话术，请先停用或修改原话术'))
      form.digitalHuman =
        form.scope === 'global'
          ? '全部数字人'
          : scriptGuides.value.find((d) => d.id === form.digitalId)?.name
      form.category =
        scriptEvents.find((event) => event.key === form.event)?.category || form.category
      if (form.scope === 'global') form.digitalId = undefined
    }
    saving.value = true
    const p = {
      ...clone(form),
      name: String(form.name).trim(),
      status: (form.status === 'disabled' ? 'disabled' : 'enabled') as Row['status'],
      updatedAt: new Date().toISOString()
    }
    if (policy.active.value) {
      const id = editingId.value ?? Math.max(0, ...rows.value.map((r) => r.id)) + 1
      const row = { ...p, id } as Row
      const ok = editingId.value
        ? await savePolicyRow(row)
        : await policy.commit([row, ...rows.value])
      if (!ok) {
        saving.value = false
        return
      }
    } else if (editingId.value) {
      const i = rows.value.findIndex((r) => r.id === editingId.value)
      if (
        kind.value === 'knowledge' &&
        p.status === 'disabled' &&
        rows.value[i].status === 'enabled'
      ) {
        try {
          const expected = await libraryRevision(editingId.value)
          await syncLibrary(editingId.value, expected, undefined, { name: p.name, documents: [] })
        } catch {
          saving.value = false
          ElMessage.error(uiText('停用失败，服务端未确认移除知识库索引，请重试。'))
          return
        }
      }
      Object.assign(rows.value[i], p)
      if (kind.value === 'script' && form.scope === 'global') delete rows.value[i].digitalId
    } else
      rows.value.unshift({
        ...p,
        id:
          Math.max(
            0,
            ...rows.value.map((r) => r.id),
            ...(kind.value === 'knowledge' ? aiState.retiredKnowledgeIds : [])
          ) + 1,
        documents: 0,
        chunks: 0,
        ...(kind.value === 'knowledge' ? {} : { sessions: 0 })
      } as Row)
    await nextTick()
    try {
      await persistAiState()
    } catch {
      saving.value = false
      return
    }
    saving.value = false
    editorVisible.value = false
    ElMessage.success(uiText('保存成功'))
  }
  async function remove(r: Row) {
    if (kind.value === 'knowledge' && aiState.resourcesByBase[String(r.id)]?.length)
      return void ElMessage.warning(uiText('请先移出或删除知识库中的资源'))
    const refs = references(kind.value, r.id)
    if (refs.length) return void ElMessage.warning(uiText('仍被引用：') + refs.join('、'))
    try {
      await ElMessageBox.confirm(uiText('确定删除“{0}”吗？', r.name), uiText('删除确认'), {
        type: 'warning',
        confirmButtonText: uiText('确定删除'),
        cancelButtonText: uiText('取消')
      })
      const next = rows.value.filter((v) => v.id !== r.id)
      if (policy.active.value) {
        if (!(await policy.commit(next))) return
      } else rows.value = next
      await persistAiState()
      ElMessage.success(uiText('删除成功'))
    } catch {
      /* 用户取消 */
    }
  }
  function resetResourceSearch() {
    selectedDirectory.value = 'all'
    resourceKeyword.value = ''
    resourceSort.value = 'custom'
  }
  function showDetail(r: Row) {
    detailRow.value = r
    detailVisible.value = true
    if (kind.value === 'knowledge') {
      resetResourceSearch()
      fileView.value = 'tree'
      expandedDirectoryIds.value = directoryIds(directoryTree.value)
    }
  }
  function notifyAvatarUpload() {
    ElMessage.info(uiText('图片上传入口已预留，后续接入文件服务'))
  }
  let configInitial = ''
  async function closeConfigEditor(done: () => void) {
    if (JSON.stringify(form) !== configInitial) {
      try {
        await ElMessageBox.confirm(uiText('放弃尚未保存的修改？'), uiText('未保存修改'), {
          type: 'warning'
        })
      } catch {
        return
      }
    }
    done()
  }
  watch(
    () => form.content,
    (content) => {
      if (kind.value !== 'prompt') return
      const names = [
        ...new Set(
          Array.from(String(content || '').matchAll(/\{\{\s*([a-zA-Z_]\w*)\s*\}\}/g), (m) => m[1])
        )
      ]
      form.variableDefs = names.map(
        (name) =>
          form.variableDefs?.find((v: any) => v.name === name) || {
            name,
            description: '',
            required: true,
            defaultValue: '',
            testValue: ''
          }
      )
      form.variables = names.join(', ')
    }
  )
  const titleMap: Record<string, string> = {
    event: uiText('触发事件'),
    scope: uiText('适用范围'),
    digitalId: uiText('数字人编号'),
    spokenContent: uiText('语音播报'),
    action: '后续动作',
    name: uiText('名称'),
    status: '状态',
    updatedAt: uiText('更新时间'),
    remark: uiText('备注'),
    theme: uiText('所属主题'),
    documents: uiText('文档数'),
    chunks: uiText('分段数'),
    scene: uiText('适用场景'),
    version: uiText('已发布版本'),
    variables: uiText('规则变量'),
    category: uiText('话术类型'),
    digitalHuman: uiText('适用数字人'),
    trigger: uiText('触发说明'),
    role: '角色类型',
    knowledge: uiText('知识库'),
    prompt: uiText('提示词'),
    welcome: uiText('欢迎话术'),
    sessions: uiText('累计会话')
  }
  const details = computed(() => {
    const row = detailRow.value
    if (!row) return []
    const keys =
      kind.value === 'knowledge'
        ? ['name', 'theme', 'description', 'status', 'updatedAt', 'remark']
        : kind.value === 'prompt'
          ? ['scene', 'version', 'variables', 'status', 'updatedAt', 'remark']
          : kind.value === 'script'
            ? ['event', 'digitalHuman', 'spokenContent', 'action', 'status', 'updatedAt', 'remark']
            : ['name', 'role', 'knowledge', 'prompt', 'welcome', 'status', 'updatedAt', 'remark']
    return keys.map((key) => {
      let value = row[key]
      if (key === 'version') value = publishedVersionName(row)
      if (key === 'digitalHuman') value = scriptScopeName(row)
      if (key === 'spokenContent') value = value || uiText('沿用屏幕文案')
      if (key === 'updatedAt') value = formatDateTime(value)
      if (key === 'status') value = value === 'enabled' ? uiText('启用') : uiText('停用')
      if (key === 'scope') value = value === 'global' ? uiText('全局默认') : uiText('指定数字人')
      if (key === 'event') value = scriptEventName(row)
      if (key === 'action') value = uiText(actionLabels[value] || value)
      return {
        label:
          titleMap[key] || ({ description: uiText('说明') } as Record<string, string>)[key] || key,
        value
      }
    })
  })
  const directoryTreeRef = ref<TreeInstance>()
  function directoryIds(nodes: Directory[]): string[] {
    return nodes.flatMap((node) => [node.id, ...directoryIds(node.children || [])])
  }
  // Keep expansion separate from the derived tree, which is rebuilt on resource changes.
  const expandedDirectoryIds = ref<string[]>(directoryIds(directoryTree.value))
  function rememberDirectoryExpansion(data: Directory, expanded: boolean) {
    if (data.resource) return
    const ids = new Set(expandedDirectoryIds.value)
    if (expanded) ids.add(data.id)
    else ids.delete(data.id)
    expandedDirectoryIds.value = [...ids]
  }
  async function expandDirectory(id: string) {
    const directory = findDirectory(directoryTree.value, id)
    if (!directory) return
    rememberDirectoryExpansion(directory, true)
    await nextTick()
    directoryTreeRef.value?.getNode(id)?.expand()
  }
  function setDirectoriesExpanded(expanded: boolean) {
    const roots = new Set(directoryTree.value.map((root) => root.id))
    expandedDirectoryIds.value = expanded ? directoryIds(directoryTree.value) : [...roots]
    for (const id of directoryIds(directoryTree.value)) {
      const node = directoryTreeRef.value?.getNode(id)
      if (expanded || roots.has(id)) node?.expand()
      else node?.collapse()
    }
  }
  // File nodes are derived from the same resources as the table so moves and edits stay in sync.
  const resourceTree = computed(() => {
    const folders = new Set(directoryIds(directoryTree.value))
    const byDirectory = new Map<string, Directory[]>()
    for (const resource of resources.value) {
      const parentId = folders.has(resource.directory) ? resource.directory : 'all'
      const files = byDirectory.get(parentId) || []
      files.push({ id: `resource-${resource.id}`, label: resource.name, resource })
      byDirectory.set(parentId, files)
    }
    function withFiles(directories: Directory[]): Directory[] {
      return directories.map((directory) => {
        const folders = withFiles(directory.children || [])
        const files = byDirectory.get(directory.id) || []
        return {
          ...directory,
          fileCount: folders.reduce((sum, folder) => sum + (folder.fileCount || 0), files.length),
          children: [...folders, ...files]
        }
      })
    }
    return withFiles(directoryTree.value)
  })
  const browseTree = computed(() =>
    resourceTree.value.flatMap((directory) =>
      directory.id === 'all' ? directory.children || [] : [directory]
    )
  )
  const expandableRoots = computed(() => browseTree.value.filter((node) => node.children?.length))
  const hasExpandedDirectories = computed(() =>
    expandableRoots.value.some((node) => expandedDirectoryIds.value.includes(node.id))
  )
  const draggingTreeId = ref<string>()
  const landedTreeId = ref<string>()
  let landingTimer: ReturnType<typeof setTimeout> | undefined
  function startTreeDrag(node: { data: Record<string, any> }) {
    draggingTreeId.value = node.data.id
  }
  function endTreeDrag() {
    draggingTreeId.value = undefined
  }
  function showDropLanding(id: string) {
    if (landingTimer !== undefined) clearTimeout(landingTimer)
    landedTreeId.value = id
    landingTimer = setTimeout(() => {
      landedTreeId.value = undefined
    }, 480)
  }
  onBeforeUnmount(() => {
    if (landingTimer !== undefined) clearTimeout(landingTimer)
  })
  function allowDirectoryDrag(node: { data: Record<string, unknown> }) {
    return node.data.id !== 'all'
  }
  async function moveDirectory(
    dragging: { data: Directory },
    drop: { data: Directory },
    type: string
  ) {
    if (dragging.data.resource) {
      captureMove()
      const resource = resources.value.find((item) => item.id === dragging.data.resource?.id)
      const targetResource = resources.value.find((item) => item.id === drop.data.resource?.id)
      if (
        resource &&
        targetResource &&
        resource.id !== targetResource.id &&
        (type === 'before' || type === 'after')
      ) {
        const moved = resource.directory !== targetResource.directory
        const ordered = resources.value.filter((item) => item.id !== resource.id)
        const targetIndex = ordered.findIndex((item) => item.id === targetResource.id)
        resource.directory = targetResource.directory
        if (moved) resource.updatedAt = new Date().toISOString()
        ordered.splice(targetIndex + (type === 'after' ? 1 : 0), 0, resource)
        resources.value = ordered
        showDropLanding(`resource-${resource.id}`)
        await persistAiState()
        ElMessage.success(moved ? uiText('资源已移动并排序') : uiText('资源顺序已更新'))
        return
      }
      if (resource && !drop.data.resource && drop.data.id !== 'all' && type === 'inner') {
        resource.directory = drop.data.id
        resource.updatedAt = new Date().toISOString()
        showDropLanding(drop.data.id)
        await persistAiState()
        ElMessage.success(uiText('资料已移动到“{0}”', drop.data.label))
        void expandDirectory(drop.data.id)
      }
      return
    }
    const directory = findDirectory(directoryTree.value, dragging.data.id)
    if (
      !directory ||
      directory.id === 'all' ||
      drop.data.resource ||
      findDirectory([directory], drop.data.id)
    )
      return
    function findSiblings(nodes: Directory[], id: string): Directory[] | undefined {
      if (nodes.some((node) => node.id === id)) return nodes
      for (const node of nodes) {
        const siblings = findSiblings(node.children || [], id)
        if (siblings) return siblings
      }
    }
    const target = findDirectory(directoryTree.value, drop.data.id)
    if (!target) return
    const siblings =
      type === 'inner' ? (target.children ??= []) : findSiblings(directoryTree.value, target.id)
    if (!siblings) return
    removeDirectory(directoryTree.value, directory.id)
    if (type === 'inner') siblings.push(directory)
    else
      siblings.splice(
        siblings.findIndex((node) => node.id === target.id) + (type === 'after' ? 1 : 0),
        0,
        directory
      )
    showDropLanding(type === 'inner' ? target.id : directory.id)
  }
  const visibleResources = computed(() => {
    const term = resourceKeyword.value.trim().toLowerCase()
    const result = resources.value.filter(
      (r) =>
        (selectedDirectory.value === 'all' || r.directory === selectedDirectory.value) &&
        (!term || r.name.toLowerCase().includes(term) || r.tags?.toLowerCase().includes(term))
    )
    if (resourceSort.value === 'name') result.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
    if (resourceSort.value === 'updated')
      result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    return result
  })
  const displayedResources = computed({
    get: () => visibleResources.value,
    set: (ordered: Resource[]) => {
      captureMove()
      const ids = new Set(ordered.map((r) => r.id))
      let index = 0
      resources.value = resources.value.map((r) => (ids.has(r.id) ? ordered[index++] : r))
    }
  })
  function resourceTypeName(v: string) {
    return resourceTypes.find((t) => t.value === v)?.label || v
  }
  const fileIcons = {
    text: Memo,
    markdown: Notebook,
    document: FileDocument,
    pdf: Tickets,
    image: Picture,
    video: VideoPlay,
    audio: Headset,
    spreadsheet: Grid,
    file: Paperclip
  }
  function resourceIcon(type: string) {
    return fileIcons[type as keyof typeof fileIcons] || FileDocument
  }
  function parseTag(v: string) {
    return v === '已完成'
      ? 'success'
      : v === '解析失败'
        ? 'danger'
        : v === '解析中'
          ? 'warning'
          : 'info'
  }
  function previewResource(r: Resource) {
    currentResource.value = r
    resourcePreviewVisible.value = true
  }
  const resourceSaving = ref(false)
  const workingFiles = new Set<Resource>()
  let editorRevision = 0
  async function openResourceEditor(r: Resource) {
    const rev = ++editorRevision,
      base = detailRow.value
    let content = r.content || ''
    if (r.assetKey && ['text', 'markdown'].includes(r.type)) {
      try {
        content = (await readResourceDocument(r)).text
      } catch (cause) {
        return reportFileError(cause)
      }
    }
    if (rev !== editorRevision || base !== detailRow.value) return
    Object.keys(resourceForm).forEach((k) => delete (resourceForm as any)[k])
    Object.assign(resourceForm, clone(r), {
      content,
      fileDescription: r.fileDescription ?? (r.segments?.length ? '' : r.content || '')
    })
    resourceInitial = JSON.stringify(resourceForm)
    resourceEditorVisible.value = true
  }
  async function saveResource(process = true) {
    if (resourceSaving.value) return
    if (!resourceForm.name?.trim()) return void ElMessage.warning(uiText('请输入资源名称'))
    const base = detailRow.value
    if (!base) return
    const existing = resources.value.find((r) => r.id === resourceForm.id)
    if (!existing || existing.assetKey !== resourceForm.assetKey)
      return void ElMessage.warning(uiText('资源已更改，请重新打开编辑器'))
    const form = clone(resourceForm),
      name = form.name!.trim(),
      type = form.type || 'markdown'
    if (['text', 'markdown'].includes(type) && process && !form.content?.trim())
      return void ElMessage.warning(uiText('请输入需要解析的正文'))
    resourceSaving.value = true
    try {
      if (['text', 'markdown'].includes(type)) {
        const blob = new Blob([form.content || ''], {
          type: type === 'markdown' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8'
        })
        const saved = await storeKnowledgeFile(
          blob,
          name,
          base,
          form.directory || uploadDirectory.value,
          existing,
          type,
          !process
        )
        if (!saved || saved.parseError) return
        Object.assign(saved, {
          source: form.source,
          relatedObject: form.relatedObject,
          allowDisplay: form.allowDisplay,
          allowDownload: form.allowDownload,
          tags: form.tags
        })
      } else {
        Object.assign(existing, {
          name,
          fileDescription: form.fileDescription,
          tags: form.tags,
          source: form.source,
          relatedObject: form.relatedObject,
          allowDisplay: form.allowDisplay,
          allowDownload: form.allowDownload,
          updatedAt: new Date().toISOString()
        })
      }
      await persistAiState()
      resourceEditorVisible.value = false
      ElMessage.success(
        ['text', 'markdown'].includes(type)
          ? process
            ? uiText('正文已保存并完成分段')
            : uiText('草稿已保存')
          : uiText('文件说明已保存')
      )
    } catch (cause) {
      reportFileError(cause)
    } finally {
      resourceSaving.value = false
    }
  }

  async function removeResource(r: Resource) {
    const base = detailRow.value
    if (!base) return
    const assetKey = r.assetKey
    try {
      await ElMessageBox.confirm(
        uiText('确定从知识库中删除「{0}」吗？', r.name),
        uiText('删除文件'),
        {
          type: 'warning',
          confirmButtonText: uiText('删除'),
          confirmButtonClass: 'el-button--danger',
          cancelButtonText: uiText('取消')
        }
      )
    } catch {
      return
    }
    const target = aiState.resourcesByBase[base.id]
    const index = target?.indexOf(r) ?? -1
    if (index < 0) return
    if (r.assetKey !== assetKey)
      return void ElMessage.warning(uiText('文件已被替换，请重新确认删除'))
    target.splice(index, 1)
    try {
      await persistAiState()
    } catch (cause) {
      target.splice(index, 0, r)
      return reportFileError(cause)
    }
    if (r.assetKey) await discardUnreferencedAsset(r.assetKey).catch(reportFileError)
    ElMessage.success(uiText('文件已删除'))
  }
  async function toggleResource(r: Resource) {
    r.status = r.status === 'enabled' ? 'disabled' : 'enabled'
    await persistAiState()
    ElMessage.success(
      r.status === 'enabled'
        ? uiText('已设为参与问答，处理完成后可供检索')
        : uiText('已设为不参与问答')
    )
  }
  function editFromPreview() {
    if (!currentResource.value) return
    resourcePreviewVisible.value = false
    openResourceEditor(currentResource.value)
  }
  function findDirectory(nodes: Directory[], id: string): Directory | undefined {
    for (const node of nodes) {
      if (node.id === id) return node
      const found = node.children && findDirectory(node.children, id)
      if (found) return found
    }
  }
  function selectDirectory(data: Directory) {
    selectedDirectory.value = data.resource ? data.resource.directory : data.id
  }
  async function addDirectory(data: Directory) {
    const parent = findDirectory(directoryTree.value, data.id)
    if (!parent) return
    try {
      const { value } = await ElMessageBox.prompt(
        uiText('请输入目录名称'),
        parent.id === 'all' ? uiText('新建目录') : uiText('新增子目录'),
        {
          inputPattern: /\S+/,
          inputErrorMessage: uiText('目录名称不能为空')
        }
      )
      parent.children ??= []
      parent.children.push({ id: `custom-${Date.now()}`, label: value.trim(), children: [] })
      await nextTick()
      await expandDirectory(parent.id)
      await persistAiState()
      ElMessage.success(uiText('目录已创建'))
    } catch {
      /* 用户取消 */
    }
  }
  function allowDirectoryDrop(
    dragging: { data: Record<string, any> },
    drop: { data: Record<string, any> },
    type: string
  ) {
    if (drop.data.resource) {
      return Boolean(
        dragging.data.resource &&
          dragging.data.resource.id !== drop.data.resource.id &&
          (type === 'prev' || type === 'next')
      )
    }
    if (dragging.data.resource) {
      return (
        type === 'inner' &&
        drop.data.id !== 'all' &&
        dragging.data.resource.directory !== drop.data.id
      )
    }
    const directory = findDirectory(directoryTree.value, dragging.data.id)
    return Boolean(
      directory &&
        directory.id !== 'all' &&
        !findDirectory([directory], drop.data.id) &&
        (drop.data.id !== 'all' || type === 'inner')
    )
  }
  async function renameDirectory(data: Directory) {
    const directory = findDirectory(directoryTree.value, data.id)
    if (!directory || directory.id === 'all') return
    try {
      const { value } = await ElMessageBox.prompt(uiText('请输入新名称'), uiText('重命名目录'), {
        inputValue: directory.label,
        inputPattern: /\S+/,
        inputErrorMessage: uiText('目录名称不能为空')
      })
      directory.label = value.trim()
      await persistAiState()
      ElMessage.success(uiText('目录已重命名'))
    } catch {
      /* 用户取消 */
    }
  }
  function removeDirectory(nodes: Directory[], id: string): boolean {
    const index = nodes.findIndex((n) => n.id === id)
    if (index >= 0) {
      nodes.splice(index, 1)
      return true
    }
    return nodes.some((n) => n.children && removeDirectory(n.children, id))
  }
  async function deleteDirectory(data: Directory) {
    const directory = findDirectory(directoryTree.value, data.id)
    if (!directory || directory.id === 'all') return
    const hasResources = () =>
      resources.value.some((resource) => Boolean(findDirectory([directory], resource.directory)))
    if (hasResources())
      return void ElMessage.warning(uiText('请先移动或删除目录及其子目录中的资源'))
    try {
      await ElMessageBox.confirm(
        uiText('确定删除“{0}”及其空子目录吗？', directory.label),
        uiText('删除目录'),
        {
          type: 'warning'
        }
      )
      if (hasResources())
        return void ElMessage.warning(uiText('请先移动或删除目录及其子目录中的资源'))
      const selectionRemoved = Boolean(findDirectory([directory], selectedDirectory.value))
      removeDirectory(directoryTree.value, directory.id)
      if (selectionRemoved) selectedDirectory.value = 'all'
      await persistAiState()
      ElMessage.success(uiText('目录已删除'))
    } catch {
      /* 用户取消 */
    }
  }

  const knowledgeRoute = useRoute()
  const knowledgeRouter = useRouter()
  function clearKnowledgeLink(includeLibrary: boolean) {
    if (knowledgeRoute.name !== 'AiKnowledgeBase' || knowledgeRoute.query.libraryId == null) return
    const query = { ...knowledgeRoute.query }
    delete query.resourceId
    delete query.segment
    delete query.excerptKey
    if (includeLibrary) delete query.libraryId
    void knowledgeRouter.replace({ query })
  }
  function closeKnowledgeDetail() {
    detailRow.value = undefined
    clearKnowledgeLink(true)
  }
  function reportFileError(cause: unknown) {
    ElMessage.error(
      cause instanceof Error ? cause.message : uiText('文件读写失败，请检查浏览器存储空间后重试。')
    )
  }
  async function downloadResource(r: Resource) {
    try {
      const url = URL.createObjectURL(await readResourceBlob(r))
      const a = document.createElement('a')
      a.href = url
      a.download = r.originalName || r.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 30000)
    } catch (cause) {
      reportFileError(cause)
    }
  }
  async function discardUnreferencedAsset(key: string) {
    if (Object.values(aiState.resourcesByBase).some((rows) => rows.some((r) => r.assetKey === key)))
      return
    const published = sceneState.releases.some((release) =>
      Object.values(release.snapshot.resources || {}).some(
        (resources) =>
          Array.isArray(resources) && resources.some((resource) => resource.assetKey === key)
      )
    )
    if (!published) await removeKnowledgeAsset(key)
  }
  async function storeKnowledgeFile(
    blob: Blob,
    name: string,
    base: Row,
    directory: string,
    replacing?: Resource,
    type = knowledgeFileType(name),
    draft = false
  ) {
    const oldKey = replacing?.assetKey
    const payload = await processKnowledgeFile(
      blob,
      name,
      { chunkSize: base.chunkSize, overlap: base.overlap },
      draft,
      type
    )
    if (!aiState.knowledge.includes(base)) {
      await removeKnowledgeAsset(payload.assetKey)
      return
    }
    const target = aiState.resourcesByBase[base.id] ?? (aiState.resourcesByBase[base.id] = [])
    if (replacing && (!target.includes(replacing) || replacing.assetKey !== oldKey)) {
      await removeKnowledgeAsset(payload.assetKey)
      ElMessage.warning(uiText('目标资源已变更，请重新选择'))
      return
    }
    const previous = replacing ? { ...replacing } : undefined
    let row: Resource
    if (replacing) {
      Object.assign(replacing, payload)
      if (payload.parseStatus !== '已完成') replacing.status = 'disabled'
      row = replacing
    } else {
      const dirs = aiState.directoriesByBase[base.id] || initialDirectories
      row = {
        ...payload,
        id: Math.max(0, ...target.map((r) => r.id)) + 1,
        createdAt: payload.updatedAt,
        status: 'disabled',
        tags: '',
        directory: findDirectory(dirs, directory) ? directory : dirs[0]?.id || 'all'
      }
      target.unshift(row)
      row = target[0]
    }
    try {
      await persistAiState()
    } catch (cause) {
      if (replacing && previous) {
        for (const key of Object.keys(payload)) {
          if (!(key in previous)) Reflect.deleteProperty(replacing, key)
        }
        Object.assign(replacing, previous)
      } else target.splice(target.indexOf(row), 1)
      await removeKnowledgeAsset(payload.assetKey)
      throw cause
    }
    if (oldKey) await discardUnreferencedAsset(oldKey).catch(reportFileError)
    if (payload.parseError)
      ElMessage.warning(uiText('{0} 已保存，解析失败：{1}', name, uiText(payload.parseError)))
    return row
  }
  const importingFiles = ref(0)
  function chooseLocalFiles(replacing?: Resource) {
    const base = detailRow.value
    if (!base) return
    const directory = uploadDirectory.value
    const input = document.createElement('input')
    input.type = 'file'
    input.multiple = !replacing
    input.onchange = async () => {
      const files = Array.from(input.files || [])
      if (!files.length || (replacing && workingFiles.has(replacing))) return
      if (replacing) workingFiles.add(replacing)
      let completed = 0
      importingFiles.value += files.length
      for (const file of files) {
        try {
          if (replacing && knowledgeFileType(file.name) !== replacing.type) {
            ElMessage.warning(uiText('替换文件需保持原资源类型'))
            continue
          }
          const saved = await storeKnowledgeFile(file, file.name, base, directory, replacing)
          if (saved && !saved.parseError) completed++
        } catch (cause) {
          reportFileError(cause)
        } finally {
          importingFiles.value--
        }
      }
      if (replacing) workingFiles.delete(replacing)
      if (completed)
        ElMessage.success(
          replacing ? uiText('文件已替换') : uiText('已导入 ') + completed + uiText(' 个文件')
        )
    }
    input.click()
  }
  function replaceResource(r: Resource) {
    chooseLocalFiles(r)
  }

  function openTest() {
    testVariables.value = Object.fromEntries(
      (detailRow.value?.variableDefs || []).map((v: any) => [
        v.name,
        v.testValue || v.defaultValue || ''
      ])
    )
    testResult.value = ''
    if (kind.value === 'script') runTest()
    testVisible.value = true
  }
  function runTest() {
    const row = detailRow.value
    if (!row) return
    if (kind.value === 'prompt') {
      const values = Object.fromEntries(
        (row.variableDefs || []).map((v: any) => [
          v.name,
          testVariables.value[v.name] || v.defaultValue
        ])
      )
      const missing = (row.variableDefs || []).filter((v: any) => v.required && !values[v.name])
      if (missing.length)
        return void ElMessage.warning(
          uiText('缺少必填测试变量：') + missing.map((v: any) => v.name).join('、')
        )
      testResult.value = row.content.replace(
        /\{\{\s*([a-zA-Z_]\w*)\s*\}\}/g,
        (_: string, name: string) => values[name] || ''
      )
    } else
      testResult.value = uiText(
        '屏幕文案：{0}\n语音播报：{1}\n触发事件：{2}\n后续动作：{3}',
        row.content,
        row.spokenContent || row.content,
        scriptEventName(row),
        uiText(actionLabels[row.action] || '无')
      )
  }
  async function copyRow(r: Row) {
    const copy = {
      ...clone(r),
      releases: [],
      publishedVersion: 0,
      id: Math.max(0, ...rows.value.map((v) => v.id)) + 1,
      name: `${r.name}（副本）`,
      version: r.version ? `${r.version}-copy` : r.version,
      status: 'disabled' as const,
      updatedAt: new Date().toISOString()
    }
    if (policy.active.value) {
      if (!(await policy.commit([copy, ...rows.value]))) return
    } else rows.value.unshift(copy)
    detailVisible.value = false
    ElMessage.success(
      kind.value === 'prompt'
        ? uiText('已复制为新的回答规则，当前为停用状态')
        : uiText('已复制为新的场景话术，当前为停用状态')
    )
  }
  watch(
    () => [knowledgeRoute.name, knowledgeRoute.query.libraryId, knowledgeRoute.query.resourceId],
    ([name, baseId, fileId], previous) => {
      if (kind.value !== 'knowledge' || name !== 'AiKnowledgeBase') return
      if (!baseId) {
        if (previous?.[1]) {
          detailRow.value = undefined
          resourcePreviewVisible.value = false
        }
        return
      }
      const base = rows.value.find((b) => String(b.id) === baseId)
      if (!base) {
        detailRow.value = undefined
        resourcePreviewVisible.value = false
        ElMessage.warning(uiText('知识库已移除或在当前目录中不可用'))
        return
      }
      if (detailRow.value?.id !== base.id) showDetail(base)
      const file =
        fileId &&
        (aiState.resourcesByBase[String(base.id)] || []).find((f) => String(f.id) === fileId)
      if (file) previewResource(file)
      else {
        resourcePreviewVisible.value = false
        if (fileId) ElMessage.warning(uiText('文档已移除或不可用'))
      }
    },
    { immediate: true }
  )
  watch(resourcePreviewVisible, (open) => {
    if (!open && kind.value === 'knowledge' && knowledgeRoute.query.resourceId)
      clearKnowledgeLink(false)
  })
</script>

<style scoped lang="scss">
  .summary-row {
    margin-bottom: 16px;
  }

  .summary-card :deep(.el-card__body) {
    display: flex;
    gap: 14px;
    align-items: center;
    padding: 18px 20px;
  }

  .summary-icon {
    width: 42px;
    height: 42px;
    padding: 10px;
    color: var(--theme-color);
    background: var(--art-gray-100);
    border-radius: 12px;
  }

  .summary-card strong {
    display: block;
    font-size: 22px;
  }

  .summary-card span {
    display: block;
    margin-top: 4px;
    font-size: 13px;
    color: var(--art-text-gray-500);
  }

  .editor-tip {
    margin-bottom: 20px;
  }

  .detail-content,
  .test-result {
    width: 100%;
    padding: 14px;
    line-height: 1.8;
    white-space: pre-wrap;
    background: var(--art-gray-100);
    border-radius: 8px;
  }

  .detail-actions {
    margin-top: 20px;
  }

  .knowledge-detail-page {
    display: block;
    padding: 18px clamp(12px, 1.5vw, 26px) 20px;
  }

  .avatar-picker,
  .resource-name,
  .digital-profile {
    display: flex;
    gap: 14px;
    align-items: center;
  }

  .directory-header,
  .tree-node {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
  }

  .tree-node > span {
    display: flex;
    gap: 6px;
    align-items: center;
  }

  .tree-node small {
    padding-right: 6px;
    color: var(--art-text-gray-400);
  }

  .resource-main {
    flex: 1;
    min-width: 0;
  }

  .resource-name small {
    display: block;
    margin-top: 4px;
    color: var(--art-text-gray-500);
  }

  .resource-thumb {
    width: 48px;
    height: 38px;
    border-radius: 6px;
  }

  .video-thumb {
    position: relative;
    overflow: hidden;
  }

  .video-thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .video-thumb .el-icon {
    position: absolute;
    top: 9px;
    left: 14px;
    font-size: 20px;
    color: white;
  }

  .file-icon {
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    font-size: 20px;
    border-radius: 8px;
  }

  .file-pdf {
    color: #dc2626;
    background: #fef2f2;
  }

  .file-document {
    color: #2563eb;
    background: #eff6ff;
  }

  .file-spreadsheet {
    color: #15803d;
    background: #f0fdf4;
  }

  .file-markdown {
    color: #7c3aed;
    background: #f5f3ff;
  }

  .file-text {
    color: #475569;
    background: #f8fafc;
  }

  .file-audio {
    color: #d97706;
    background: #fffbeb;
  }

  .file-file {
    color: #64748b;
    background: #f1f5f9;
  }

  .digital-profile {
    padding: 18px;
    margin-bottom: 20px;
    background: var(--art-gray-100);
    border-radius: 12px;
  }

  .digital-profile .el-image {
    width: 96px;
    height: 96px;
    border-radius: 12px;
  }

  .digital-profile h3 {
    margin: 0 0 8px;
    font-size: 22px;
  }

  .digital-profile p {
    margin: 0;
    color: var(--art-text-gray-500);
  }

  @media (width <= 900px) {
    .summary-row > div {
      margin-bottom: 12px;
    }
  }
</style>
<style scoped>
  :global(.resource-dialog) {
    display: flex;
    flex-direction: column;
    height: min(900px, 92vh);
    height: min(900px, 92dvh);
    overflow: hidden;
  }

  :global(.resource-dialog .el-dialog__body) {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }

  :global(.resource-dialog .el-dialog__header),
  :global(.resource-dialog .el-dialog__footer) {
    flex-shrink: 0;
  }

  :global(.resource-preview-dialog .el-dialog__body) {
    display: flex;
    flex-direction: column;
  }

  :global(.resource-editor-dialog .markdown-editor),
  :global(.resource-editor-dialog .markdown-editor .milkdown) {
    min-height: clamp(360px, 52vh, 640px);
  }

  .knowledge-detail-page {
    flex: 1;
    min-height: 0;
  }

  .knowledge-content-card {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    overflow: hidden;
    border: 0;
    border-radius: 0;
  }

  .knowledge-content-card > :deep(.el-card__body) {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    padding: 0;
    overflow-y: auto;
  }

  .library-description {
    margin: 0;
    font-size: 13px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
    overflow-wrap: anywhere;
  }

  .library-file-heading {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 20px;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 16px;
  }

  .library-file-title {
    display: grid;
    gap: 4px;
    min-width: 0;
  }

  .library-file-heading h2 {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
  }

  .library-file-heading h2 span {
    font-size: 14px;
    color: var(--el-text-color-secondary);
  }

  .library-file-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .library-file-actions .el-button {
    margin: 0;
  }

  .directory-header {
    gap: 8px;
    padding-bottom: 10px;
  }

  .file-views {
    display: inline-flex;
    gap: 2px;
    padding: 3px;
    background: var(--el-fill-color-light);
    border-radius: 7px;
  }

  .file-views button {
    display: inline-flex;
    gap: 5px;
    align-items: center;
    padding: 4px 9px;
    font-size: 13px;
    color: var(--el-text-color-secondary);
    cursor: pointer;
    background: transparent;
    border: 0;
    border-radius: 5px;
  }

  .file-views button[aria-pressed='true'] {
    color: var(--el-text-color-primary);
    background: var(--el-bg-color);
    box-shadow: var(--el-box-shadow-lighter);
  }

  .resource-layout {
    flex: 1 0 auto;
    min-width: 0;
  }

  .directory-card :deep(.el-tree > .el-tree-node) {
    padding: 5px 8px;
    margin-bottom: 8px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 8px;
  }

  .tree-node {
    gap: 10px;
  }

  .tree-node-name {
    flex: 1;
  }

  .file-label-group {
    display: grid;
    gap: 3px;
    min-width: 0;
  }

  .tree-node .file-dates {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 16px;
    font-size: 12px;
    line-height: 1.4;
    color: var(--el-text-color-secondary);
    white-space: normal;
  }

  .file-dates time {
    font-variant-numeric: tabular-nums;
  }

  .tree-node-name:has(.file-dates) {
    padding-block: 6px;
  }

  .tree-folder-icon,
  .tree-file-icon {
    flex: 0 0 auto;
    font-size: 17px;
  }

  .tree-folder-icon {
    color: var(--el-color-primary);
  }

  .tree-file-icon {
    background: transparent;
  }

  .tree-node .browser-file-actions {
    flex-shrink: 0;
    gap: 10px;
    padding-right: 4px;
  }

  .browser-file-actions small {
    padding-right: 12px;
    border-right: 1px solid var(--el-border-color-lighter);
  }

  .directory-card :deep(.el-tree-node__content) {
    align-items: center;
    height: auto;
    min-height: 32px;
    border-radius: 5px;
  }

  .directory-card :deep(.el-tree-node__expand-icon) {
    margin: 0;
  }

  .directory-drop-zone {
    position: relative;
    flex: 1;
    min-width: 0;
    border-radius: 6px;
    transition:
      background-color 180ms ease,
      box-shadow 180ms ease;
  }

  .directory-card :deep(.el-tree-node.is-drop-inner > .el-tree-node__content .directory-drop-zone) {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    box-shadow: inset 0 0 0 1px var(--el-color-primary-light-5);
  }

  .tree-node > span {
    min-width: 0;
  }

  .tree-node-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .tree-node small {
    flex-shrink: 0;
  }

  .tree-node > .directory-node-actions {
    flex-shrink: 0;
    gap: 2px;
    margin-left: 4px;
  }

  .directory-menu-button {
    width: 24px;
    height: 28px;
  }

  .directory-drop-zone .tree-node {
    min-height: 32px;
  }

  .directory-card :deep(.el-tree__drop-indicator) {
    right: 4px;
    z-index: 4;
    height: 8px;
    margin-top: -4px;
    pointer-events: none;
    background: var(--el-color-primary-light-8);
    border: 1px dashed var(--el-color-primary);
    border-radius: 4px;
    animation: directory-insertion-appear 130ms ease-out;
  }

  .directory-card :deep(.el-tree__drop-indicator)::before {
    position: absolute;
    top: 1px;
    left: -4px;
    width: 4px;
    height: 4px;
    content: '';
    background: var(--el-color-primary);
    border-radius: 50%;
  }

  .directory-drop-zone.is-drag-source {
    outline: 1px dashed var(--el-border-color-darker);
    outline-offset: -1px;
    opacity: 0.4;
  }

  .directory-card
    :deep(.el-tree-node.is-drop-inner > .el-tree-node__content .directory-drop-zone)::after {
    position: absolute;
    inset: 1px;
    pointer-events: none;
    content: '';
    border: 1px dashed var(--el-color-primary);
    border-radius: 5px;
    animation: directory-target-appear 160ms ease-out;
  }

  .directory-drop-zone.is-drop-landed {
    animation: directory-drop-land 480ms ease-out;
  }

  @keyframes directory-insertion-appear {
    from {
      opacity: 0;
      transform: scaleX(0.92);
    }

    to {
      opacity: 1;
      transform: scaleX(1);
    }
  }

  @keyframes directory-target-appear {
    from {
      opacity: 0;
      transform: scale(0.98);
    }

    to {
      opacity: 1;
      transform: scale(1);
    }
  }

  @keyframes directory-drop-land {
    from {
      background: var(--el-color-primary-light-7);
      box-shadow: inset 0 0 0 1px var(--el-color-primary);
    }

    to {
      background: transparent;
      box-shadow: inset 0 0 0 1px transparent;
    }
  }

  :deep(.resource-drag-placeholder) {
    opacity: 0.45;
  }

  :deep(.resource-drag-placeholder > td) {
    background: var(--el-color-primary-light-9) !important;
    border-top: 1px dashed var(--el-color-primary);
    border-bottom: 1px dashed var(--el-color-primary);
  }

  :deep(.resource-drag-chosen) {
    cursor: grabbing;
  }

  @media (prefers-reduced-motion: reduce) {
    .directory-drop-zone {
      transition: none;
    }

    .directory-drop-zone,
    .directory-drop-zone::after,
    .directory-card :deep(.el-tree__drop-indicator),
    .directory-card
      :deep(.el-tree-node.is-drop-inner > .el-tree-node__content .directory-drop-zone)::after {
      animation: none !important;
    }
  }

  .resource-batch {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    padding: 8px;
    margin: 10px 0;
    background: var(--el-fill-color-light);
    border-radius: 6px;
  }

  .resource-drag-handle {
    color: var(--art-text-gray-400);
    cursor: move;
  }
</style>
