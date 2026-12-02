import { isAxiosError } from 'axios'
import { apiServerRequest } from './auth'
import type { LlmModelMutation } from '@/views/ai/llm/types'

export interface ConnectionResult {
  ok: boolean
  latencyMs?: number
  message: string
}

export interface ModelVoice {
  id: string
  name: string
  type: string
  description: string
  languages: string[]
  accents: string[]
  gender: string
  age: string
  tags: string[]
  previewLanguages?: { label: string; value: string }[]
}
export interface VoiceCatalog {
  defaultVoiceId?: string
  voices: ModelVoice[]
  syncedAt: string
}

export async function generateVoicePreview(
  row: LlmModelMutation,
  voiceId: string,
  text: string,
  language: string,
  signal: AbortSignal,
  tuning?: { rate: number; pitch: number; volume: number }
) {
  if (!row.credentialToken) throw new Error('请先保存模型的 API Key。')
  try {
    const { data } = await apiServerRequest.post<Blob>(
      '/ai-models/tts/voices/preview',
      {
        baseUrl: row.baseUrl,
        model: row.model,
        credentialToken: row.credentialToken,
        voiceId,
        text,
        language,
        tuning
      },
      { responseType: 'blob', timeout: 125000, signal }
    )
    if (!data.size || !data.type.startsWith('audio/')) throw new Error('服务未返回有效音频。')
    return data
  } catch (error) {
    if (isAxiosError(error)) {
      if (error.response?.data instanceof Blob) {
        const body = await new Response(error.response.data).json().catch(() => null)
        if (typeof body?.message === 'string') throw new Error(body.message)
      }
      throw new Error(failure(error))
    }
    throw error
  }
}

export async function fetchModelVoices(row: LlmModelMutation): Promise<VoiceCatalog> {
  let catalog: VoiceCatalog
  try {
    const { data } = await apiServerRequest.post<VoiceCatalog>(
      '/ai-models/tts/voices',
      { baseUrl: row.baseUrl, model: row.model, credentialToken: row.credentialToken },
      { timeout: 15000 }
    )
    catalog = data
  } catch (error) {
    throw new Error(failure(error))
  }
  if (!Array.isArray(catalog?.voices) || !catalog.syncedAt) throw new Error('服务未返回音色列表。')
  return catalog
}

export function maskModelKey(key: string) {
  const n = key.length >= 12 ? 4 : key.length >= 6 ? 1 : 0
  return n ? key.slice(0, n) + '******' + key.slice(-n) : '******'
}

function failure(error: unknown) {
  const msg = isAxiosError(error) && error.response?.data?.message
  return typeof msg === 'string' ? msg : '管理服务未能完成请求，请检查网络和登录状态。'
}

export async function saveModelCredential(row: LlmModelMutation) {
  try {
    const { data } = await apiServerRequest.post<{ maskedKey: string; credentialToken: string }>(
      '/ai-models/' + row.purpose + '/credential',
      { apiKey: row.apiKey, baseUrl: row.baseUrl },
      { timeout: 10000 }
    )
    if (!data?.credentialToken || !data.maskedKey) throw new Error('密钥保存失败')
    return { credentialToken: data.credentialToken, maskedKey: data.maskedKey }
  } catch (error) {
    throw new Error(failure(error))
  }
}

export async function testModelConnection(row: LlmModelMutation): Promise<ConnectionResult> {
  if (!row.apiKey && !row.credentialToken)
    return { ok: false, message: '请在编辑窗口填写 API Key。' }
  try {
    const { data } = await apiServerRequest.post<ConnectionResult>(
      '/ai-models/' + row.purpose + '/test',
      {
        model: row.model.trim(),
        baseUrl: row.baseUrl.trim(),
        apiKey: row.apiKey || undefined,
        credentialToken: row.credentialToken
      },
      { timeout: 21000 }
    )
    if (
      typeof data?.ok !== 'boolean' ||
      !Number.isFinite(data.latencyMs) ||
      typeof data.message !== 'string'
    )
      return { ok: false, message: '管理服务未返回有效的测试结果。' }
    return data
  } catch (error) {
    return { ok: false, message: failure(error) }
  }
}

export function connectionLabel(result: ConnectionResult) {
  const elapsed = result.latencyMs == null ? '' : ' · ' + result.latencyMs + ' ms'
  return (result.ok ? '成功' : '失败') + elapsed
}
