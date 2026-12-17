import { apiServerRequest } from '@/api/auth'
import { requestSpeechTrack } from '@/api/guide-lip-sync'
import { useGuideMouth } from '@/guide-sdk/useGuideMouth'
export type { AyangAnimation } from '@/guide-sdk/useGuideMouth'
const base = '/ai-debug/guides/zhi-jin/mouth/'
export function useAyangMouth(
  send: Parameters<typeof useGuideMouth>[0],
  mark: Parameters<typeof useGuideMouth>[1],
  language: () => string
) {
  return useGuideMouth(send, mark, language, {
    driver: () =>
      apiServerRequest
        .get<{ ready: boolean; engineVersion?: string }>(base + 'driver', { timeout: 50000 })
        .then(({ data }) => data)
        .catch(() => undefined),
    recover: (...args) =>
      requestSpeechTrack(apiServerRequest.getUri({ url: base + 'render' }), ...args)
  })
}
