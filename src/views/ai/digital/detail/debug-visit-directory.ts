import { uiText } from '@/locales/labels'
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const prefix = (scope: string) => scope + ':resume:'
const transient = new Map<string, string>()

let sync: ((scope: string) => Promise<void>) | undefined
export async function loadDebugVisits(scope: string, editable: boolean) {
  const { recordStore } = await import('@/api/admin-data')
  const directory = recordStore<Record<string, string>>('debugVisits')
  const remote = await directory.load({}, false)
  const old = debugVisits(scope)
  for (const [code, id] of Object.entries(remote)) transient.set(prefix(scope) + code, id)
  sync = editable
    ? async (key) => {
        if (key === scope) await directory.save(Object.fromEntries(debugVisits(scope)))
      }
    : undefined
  if (sync && [...old.keys()].some((code) => !remote[code])) await sync(scope)
}

// Only the opaque session ID is kept locally. All questions and answers are read
// through the authenticated, school-scoped debug endpoint.
export function debugVisitScope(owner?: string | number | null, school?: string | number | null) {
  return owner != null && owner !== '' ? 'guide-debug-visit:' + owner + ':' + (school ?? 'all') : ''
}

export function debugVisits(scope: string) {
  const records = new Map<string, string>()
  if (!scope) return records
  const start = prefix(scope)
  function add(key: string | null, value: string | null) {
    if (key?.startsWith(start) && value && uuid.test(value))
      records.set(key.slice(start.length), value)
  }
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(start)) add(key, localStorage.getItem(key))
    }
  } catch {
    /* A restricted browser can resume objects created in the current page. */
  }
  for (const [key, value] of transient) add(key, value)
  return records
}

export function codeForVisit(scope: string, id: string) {
  if (!scope || !uuid.test(id)) throw new Error(uiText('请先登录并选择可用的调试账户。'))
  const records = debugVisits(scope)
  for (const [code, session] of records) if (session === id) return code
  let code: string
  do {
    code = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => alphabet[b % 32]).join('')
  } while (records.has(code))
  const key = prefix(scope) + code
  try {
    localStorage.setItem(key, id)
  } catch {
    transient.set(key, id)
  }
  void sync?.(scope).catch(() => {})
  return code
}

export function visitForCode(scope: string, input: string) {
  const code = input.trim().toUpperCase().replace(/[\s-]/g, '')
  return debugVisits(scope).get(code)
}
