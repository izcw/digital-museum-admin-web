import { uiText } from '@/locales/labels'
import type { KnowledgeResource } from '../shared/ai-store'

export interface KnowledgeFaqEntry {
  question: string
  answer: string
  similarQuestions?: string[]
  sheet?: string
  row?: number
}
export interface KnowledgeSheet {
  name: string
  headerRow?: number
  columns: string[]
  rows: string[][]
}
export interface KnowledgeDocument {
  text: string
  segments: string[]
  faqEntries: KnowledgeFaqEntry[]
  sheets: KnowledgeSheet[]
  vectors: KnowledgeVector[]
  vectorVersion?: string
  vectorizedAt?: string
}
export interface KnowledgeVector {
  indices: number[]
  values: number[]
}
export const KNOWLEDGE_VECTOR_VERSION = 'local-hash-tf-cjk-v1'
interface ChunkOptions {
  chunkSize?: number
  overlap?: number
}
const emptyDocument = (): KnowledgeDocument => ({
  text: '',
  segments: [],
  faqEntries: [],
  sheets: [],
  vectors: []
})

// 2^18 hashing dimensions, log term frequency and L2 normalization. Store only non-zero terms.
export function vectorizeKnowledgeText(text: string): KnowledgeVector {
  const counts = new Map<number, number>()
  function countTerm(term: string) {
    let hash = 2166136261
    for (let i = 0; i < term.length; i++) hash = Math.imul(hash ^ term.charCodeAt(i), 16777619)
    const index = hash & 0x3ffff
    counts.set(index, (counts.get(index) || 0) + 1)
  }
  const normalizedText = text.normalize('NFKC').toLowerCase()
  for (const [word] of normalizedText.matchAll(
    /\p{Script=Han}+|(?:(?!\p{Script=Han})[\p{L}\p{N}])+/gu
  )) {
    if (!/^\p{Script=Han}/u.test(word)) {
      countTerm(word)
      continue
    }
    let previous = ''
    for (const character of word) {
      countTerm(character)
      if (previous) countTerm(previous + character)
      previous = character
    }
  }
  // Symbol-only passages (for example a mathematical expression) still have a searchable vector.
  if (!counts.size)
    for (const symbol of normalizedText.trim()) if (!/\s/u.test(symbol)) countTerm(symbol)
  const indices = Array.from(counts.keys()).sort((a, b) => a - b)
  const weights = indices.map((index) => 1 + Math.log(counts.get(index)!))
  const norm = Math.sqrt(weights.reduce((sum, weight) => sum + weight * weight, 0))
  return { indices, values: weights.map((weight) => weight / norm) }
}
export function knowledgeVectorSimilarity(left: KnowledgeVector, right: KnowledgeVector) {
  let i = 0,
    j = 0,
    sum = 0
  while (i < left.indices.length && j < right.indices.length) {
    if (left.indices[i] === right.indices[j]) {
      sum += left.values[i++] * right.values[j++]
    } else if (left.indices[i] < right.indices[j]) i++
    else j++
  }
  return Math.min(1, sum)
}

async function buildVectors(doc: KnowledgeDocument) {
  const vectors: KnowledgeVector[] = []
  let sliceStarted = performance.now()
  for (const segment of doc.segments) {
    vectors.push(vectorizeKnowledgeText(segment))
    if (performance.now() - sliceStarted >= 8) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
      sliceStarted = performance.now()
    }
  }
  doc.vectors = vectors
  doc.vectorVersion = vectors.length ? KNOWLEDGE_VECTOR_VERSION : undefined
  doc.vectorizedAt = vectors.length ? new Date().toISOString() : undefined
}
const questionHeaders = new Set(['问题', '标准问题', '提问', '问', 'question', 'q'])
const answerHeaders = new Set(['答案', '标准答案', '回答', '回复', '答', 'answer', 'a'])
const normalized = (value: string) => value.normalize('NFKC').trim().toLowerCase()

function faqFromSheet(sheet: KnowledgeSheet): KnowledgeFaqEntry[] {
  const q = sheet.columns.findIndex((column) => questionHeaders.has(normalized(column)))
  const a = sheet.columns.findIndex((column) => answerHeaders.has(normalized(column)))
  if (q < 0 || a < 0) return []
  const similar = sheet.columns
    .map((column, index) =>
      /^(相似问(?:题|法)?|类似问题|similar\s*questions?)[\s_(（-]*\d*[)）]?$/.test(
        normalized(column)
      )
        ? index
        : -1
    )
    .filter((index) => index >= 0)
  return sheet.rows.flatMap((cells, index) => {
    const question = cells[q]?.trim(),
      answer = cells[a]?.trim()
    const similarQuestions = Array.from(
      new Set(
        similar
          .flatMap((i) => (cells[i] ?? '').split(/[\r\n;；|]+/))
          .map((s) => s.trim())
          .filter(Boolean)
      )
    )
    return question && answer
      ? [
          {
            question,
            answer,
            similarQuestions,
            sheet: sheet.name,
            row: index + (sheet.headerRow || 1) + 1
          }
        ]
      : []
  })
}

export function splitKnowledgeText(text: string, options: ChunkOptions = {}): string[] {
  const size = Math.max(1, Math.min(4000, Math.floor(Number(options.chunkSize) || 800)))
  const overlap = Math.max(0, Math.min(size - 1, Math.floor(Number(options.overlap ?? 120) || 0)))
  const chars = Array.from(text.trim())
  const chunks: string[] = []
  for (let start = 0; start < chars.length; ) {
    let end = Math.min(start + size, chars.length)
    if (end < chars.length) {
      const minBreak = start + Math.max(Math.ceil(size * 0.7), overlap + 1)
      for (let index = end; index >= minBreak; index--) {
        if (/[\n。！？.!?]/.test(chars[index - 1])) {
          end = index
          break
        }
      }
    }
    const part = chars.slice(start, end).join('').trim()
    if (part) chunks.push(part)
    if (end === chars.length) break
    start = end - overlap
  }
  return chunks
}

const types: Record<string, string> = {
  txt: 'text',
  md: 'markdown',
  markdown: 'markdown',
  docx: 'document',
  pdf: 'pdf',
  pptx: 'presentation',
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
  webp: 'image',
  gif: 'image',
  mp4: 'video',
  webm: 'video',
  mp3: 'audio',
  wav: 'audio',
  m4a: 'audio',
  xlsx: 'spreadsheet',
  xls: 'spreadsheet',
  csv: 'spreadsheet',
  tsv: 'spreadsheet'
}
export function knowledgeFileType(name: string) {
  return types[name.split('.').pop()?.toLowerCase() || ''] || 'file'
}
export function isDocumentType(type: string) {
  return ['text', 'markdown', 'pdf', 'document', 'presentation', 'spreadsheet'].includes(type)
}

export function decodeKnowledgeText(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer)
  if (bytes[0] === 255 && bytes[1] === 254) return new TextDecoder('utf-16le').decode(bytes)
  if (bytes[0] === 254 && bytes[1] === 255) return new TextDecoder('utf-16be').decode(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('gb18030').decode(bytes)
  }
}

export async function readKnowledgeWorkbook(buffer: ArrayBuffer, name: string) {
  const XLSX = await import('xlsx')
  if (/\.xlsx$/i.test(name)) {
    const bytes = new Uint8Array(buffer)
    if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error('文件内容不是有效的 XLSX 工作簿。')
  }
  return /\.(csv|tsv)$/i.test(name)
    ? XLSX.read(decodeKnowledgeText(buffer), { type: 'string', raw: true })
    : XLSX.read(buffer, { type: 'array', cellStyles: true })
}

async function extractSlides(buffer: ArrayBuffer) {
  const { CFB } = await import('xlsx')
  const zip = CFB.read(new Uint8Array(buffer), { type: 'array' })
  const xml = (path: string): XMLDocument => {
    const part = CFB.find(zip, (zip.FullPaths[0] as string) + path)
    if (!part?.content) throw new Error('课件缺少必要的文件内容。')
    const document = new DOMParser().parseFromString(
      new TextDecoder().decode(part.content),
      'application/xml'
    )
    if (document.querySelector('parsererror')) throw new Error('课件结构无法读取。')
    return document
  }
  const manifest = xml('ppt/presentation.xml')
  const relationships = Array.from(
    xml('ppt/_rels/presentation.xml.rels').getElementsByTagNameNS('*', 'Relationship')
  )
  const ids = Array.from(manifest.getElementsByTagNameNS('*', 'sldId'))
  const pages = ids.map((node, index) => {
    const id =
      node.getAttributeNS(
        'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
        'id'
      ) ?? node.getAttribute('r:id')
    const rel = relationships.find((item) => item.getAttribute('Id') === id)
    const target = rel?.getAttribute('Target')
    if (!target || rel?.getAttribute('TargetMode') === 'External')
      throw new Error('无法定位课件中的幻灯片。')
    const path = new URL(target, 'https://package.local/ppt/presentation.xml').pathname.slice(1)
    const paragraphs = Array.from(xml(path).getElementsByTagNameNS('*', 'p'))
      .map((p) =>
        Array.from(p.getElementsByTagNameNS('*', 't'), (t) => t.textContent)
          .join('')
          .trim()
      )
      .filter(Boolean)
    return paragraphs.length ? ['第 ' + (index + 1) + ' 页', ...paragraphs].join('\n') : ''
  })
  return pages.filter(Boolean)
}

export async function extractKnowledgeDocument(
  file: Blob,
  name: string,
  options: ChunkOptions = {},
  type = knowledgeFileType(name)
) {
  const doc = emptyDocument()
  if (!isDocumentType(type)) return doc
  const buffer = await file.arrayBuffer()
  if (type === 'text' || type === 'markdown') {
    doc.text = decodeKnowledgeText(buffer)
  } else if (type === 'document') {
    const { default: mammoth } = await import('mammoth/mammoth.browser')
    doc.text = (await mammoth.extractRawText({ arrayBuffer: buffer })).value
  } else if (type === 'presentation') {
    const slides = await extractSlides(buffer)
    doc.text = slides.join('\n\n')
    doc.segments = slides.flatMap((slide) => splitKnowledgeText(slide, options))
  } else if (type === 'pdf') {
    const pdfjs = await import('pdfjs-dist')
    pdfjs.GlobalWorkerOptions.workerSrc = (
      await import('pdfjs-dist/build/pdf.worker.mjs?url')
    ).default
    const task = pdfjs.getDocument({ data: new Uint8Array(buffer) })
    try {
      const pdf = await task.promise
      const pages: string[] = []
      for (let index = 1; index <= pdf.numPages; index++) {
        const page = await pdf.getPage(index)
        const { items } = await page.getTextContent()
        pages.push(
          items
            .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : ''))
            .join('')
            .trim()
        )
        page.cleanup()
      }
      doc.text = pages.join('\n\n')
    } finally {
      await task.destroy()
    }
    if (!doc.text.trim()) throw new Error('未提取到文字，扫描件需先进行 OCR 文字识别。')
  } else {
    const XLSX = await import('xlsx')
    const book = await readKnowledgeWorkbook(buffer, name)
    for (const name of book.SheetNames) {
      const matrix = XLSX.utils.sheet_to_json<string[]>(book.Sheets[name], {
        header: 1,
        raw: false,
        defval: '',
        blankrows: true
      })
      if (!matrix.length) continue
      const [columns, ...rows] = matrix.map((cells) => cells.map((cell) => String(cell ?? '')))
      const headerRow = XLSX.utils.decode_range(book.Sheets[name]['!ref'] || 'A1').s.r + 1
      const sheet = { name, columns, rows, headerRow }
      doc.sheets.push(sheet)
      for (const entry of faqFromSheet(sheet)) doc.faqEntries.push(entry)
    }
    doc.text = doc.sheets
      .map((sheet) =>
        [sheet.name, sheet.columns.join('\t'), ...sheet.rows.map((row) => row.join('\t'))].join(
          '\n'
        )
      )
      .join('\n\n')
  }
  doc.text = doc.text.replace(/\r\n?/g, '\n').trim()
  if (!doc.text) throw new Error('文件中没有可提取的正文。')
  if (!doc.segments.length) doc.segments = splitKnowledgeText(doc.text, options)
  return doc
}

const stores = ['files', 'documents', 'faq']
let connection: Promise<IDBDatabase> | undefined
function openDatabase() {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('museum-knowledge-library', 1)
    open.onupgradeneeded = () => {
      for (const name of stores) open.result.createObjectStore(name)
    }
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      db.onversionchange = () => {
        db.close()
        connection = undefined
      }
      resolve(db)
    }
  }).catch((error) => {
    connection = undefined
    throw error
  })
  return connection
}
async function readLegacyAsset<T>(store: string, key: string): Promise<T> {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const request = db.transaction(store).objectStore(store).get(key)
    request.onsuccess = () =>
      request.result === undefined
        ? reject(new Error(uiText('当前浏览器中找不到此文件，请重新上传原文件。')))
        : resolve(request.result as T)
    request.onerror = () => reject(request.error)
  })
}

async function readAsset<T>(store: string, key: string): Promise<T> {
  const { apiServerRequest } = await import('@/api/auth')
  const response = await apiServerRequest.get(
    '/admin-data/assets/' + encodeURIComponent(key) + '/' + store,
    { responseType: store === 'files' ? 'blob' : 'json' }
  )
  if (store === 'files')
    return response.data.slice(
      0,
      response.data.size,
      response.headers['x-asset-type'] || 'application/octet-stream'
    ) as T
  return response.data
}

async function writeAsset(key: string, blob: Blob, document: KnowledgeDocument) {
  const { apiServerRequest } = await import('@/api/auth')
  const body = new FormData()
  body.set('document', JSON.stringify(document))
  body.set('file', blob)
  await apiServerRequest.put('/admin-data/assets/' + encodeURIComponent(key), body)
}

export async function migrateKnowledgeAssets(keys: string[]) {
  for (const key of new Set(keys)) {
    const [file, doc, faqEntries] = await Promise.all([
      readLegacyAsset<Blob>('files', key),
      readLegacyAsset<KnowledgeDocument>('documents', key),
      readLegacyAsset<KnowledgeFaqEntry[]>('faq', key)
    ])
    await writeAsset(key, file, { ...doc, faqEntries })
  }
}
export async function removeKnowledgeAsset(key: string) {
  const { apiServerRequest } = await import('@/api/auth')
  await apiServerRequest.delete('/admin-data/assets/' + encodeURIComponent(key))
}

export async function processKnowledgeFile(
  file: Blob,
  name: string,
  options: ChunkOptions,
  draft = false,
  type = knowledgeFileType(name)
) {
  let document = emptyDocument(),
    parseError = ''
  try {
    if (file.size || !draft) document = await extractKnowledgeDocument(file, name, options, type)
    if (draft) document.segments = []
    else await buildVectors(document)
  } catch (error) {
    document.segments = []
    document.vectors = []
    parseError = error instanceof Error ? error.message : '无法读取文件内容。'
  }
  const assetKey = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
    n.toString(16).padStart(8, '0')
  ).join('')
  await writeAsset(assetKey, file, document)
  const now = new Date().toISOString()
  return {
    assetKey,
    originalName: name,
    type,
    name,
    localFile: true,
    content: '',
    preview: '',
    parseError,
    segments: undefined,
    faqEntries: undefined,
    spreadsheetData: undefined,
    size: file.size < 1024 ? file.size + ' B' : Math.ceil(file.size / 1024) + ' KB',
    chunks: document.segments.length,
    vectorCount: document.vectors.length,
    vectorVersion: document.vectorVersion,
    vectorizedAt: document.vectorizedAt,
    parseStatus: parseError
      ? '解析失败'
      : !isDocumentType(type)
        ? '不参与解析'
        : draft
          ? '草稿'
          : '已完成',
    updatedAt: now,
    parsedAt: document.segments.length ? now : '-'
  }
}

export async function readResourceBlob(resource: KnowledgeResource): Promise<Blob> {
  if (resource.assetKey) return readAsset<Blob>('files', resource.assetKey)
  if (resource.preview) {
    const response = await fetch(resource.preview)
    if (!response.ok) throw new Error(uiText('原文件加载失败'))
    return response.blob()
  }
  if (['text', 'markdown'].includes(resource.type))
    return new Blob([resource.content], { type: 'text/plain;charset=utf-8' })
  throw new Error(uiText('没有可下载的原文件，请重新选择原文件。'))
}

function legacySheet(resource: KnowledgeResource): KnowledgeSheet[] {
  const data = resource.spreadsheetData || []
  if (!data.length) return []
  const columns = Array.from(new Set(data.flatMap((row) => Object.keys(row))))
  return [
    {
      name: '工作表',
      columns,
      rows: data.map((row) => columns.map((key) => String(row[key] ?? '')))
    }
  ]
}

export async function readResourceFaq(resource: KnowledgeResource): Promise<KnowledgeFaqEntry[]> {
  if (resource.assetKey) {
    if (resource.type !== 'spreadsheet') return []
    return readAsset('faq', resource.assetKey)
  }
  return resource.faqEntries ?? legacySheet(resource).flatMap(faqFromSheet)
}

export async function readResourceDocument(
  resource: KnowledgeResource
): Promise<KnowledgeDocument> {
  if (resource.assetKey) {
    const key = resource.assetKey
    const [stored, faqEntries] = await Promise.all([
      readAsset<
        Omit<KnowledgeDocument, 'faqEntries' | 'vectors'> & { vectors?: KnowledgeVector[] }
      >('documents', key),
      readResourceFaq(resource)
    ])
    const doc: KnowledgeDocument = { ...stored, vectors: stored.vectors || [], faqEntries }
    if (resource.parseStatus !== '已完成' || !isDocumentType(resource.type)) {
      doc.vectors = []
      doc.vectorVersion = doc.vectorizedAt = undefined
    } else if (
      doc.segments.length &&
      (doc.vectorVersion !== KNOWLEDGE_VECTOR_VERSION || doc.vectors.length !== doc.segments.length)
    ) {
      await buildVectors(doc)
      await writeAsset(key, await readResourceBlob(resource), doc)
    }
    return doc
  }
  const sheets = legacySheet(resource)
  const hasSource = Boolean(
    resource.preview || resource.segments?.length || ['text', 'markdown'].includes(resource.type)
  )
  const text = hasSource
    ? resource.content || ''
    : sheets
        .map((sheet) =>
          [sheet.columns.join('\t'), ...sheet.rows.map((row) => row.join('\t'))].join('\n')
        )
        .join('\n\n')
  const doc: KnowledgeDocument = {
    text,
    sheets,
    segments:
      resource.parseStatus === '已完成' && isDocumentType(resource.type)
        ? (resource.segments ?? splitKnowledgeText(text))
        : [],
    faqEntries: resource.faqEntries ?? sheets.flatMap(faqFromSheet),
    vectors: []
  }
  await buildVectors(doc)
  return doc
}
