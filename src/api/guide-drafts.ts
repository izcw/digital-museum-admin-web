import { apiServerRequest } from './auth'

interface Draft<T> {
  scope: number
  revision: number
  content: T | null
  guideUuid?: string
  baseGroups?: { phase: string; description: string }[]
}
export async function readGuideDraft<T>(key: string) {
  return (await apiServerRequest.get<Draft<T>>('/guide-runtime/drafts/' + encodeURIComponent(key)))
    .data
}
export async function writeGuideDraft(
  key: string,
  scope: number,
  revision: number,
  content: unknown
) {
  const body = new FormData()
  body.set('draft', JSON.stringify({ scope, revision, content }))
  return (
    await apiServerRequest.put<{ revision: number }>(
      '/guide-runtime/drafts/' + encodeURIComponent(key),
      body
    )
  ).data.revision
}

export function ownsLegacyGuideData(scope: number) {
  const key = 'museum-guide-legacy-scope'
  if (localStorage.getItem(key) === null) localStorage.setItem(key, String(scope))
  return localStorage.getItem(key) === String(scope)
}
