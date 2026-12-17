// Server uploads retain the SHA-256 of the exact clips used to build the mouth tracks.
const registeredActions = new Map([
  ['3e96dc56330f25d18756e7665fbfe792a3be0c16a292f070f700bb9c3e0e66ea', 'a-yang-idle-01'],
  ['66914f05ab465bf5ccac8d0c3049003557aa60fa4ddb6823de002d12c29ed9a1', 'a-yang-explain-01']
])
export function guideActionUrl(src: string, base: URL, compact = false) {
  if (typeof src !== 'string') return src
  const hash = src.match(/(?:\/guide-runtime\/assets\/|^museum-asset:\/\/guides\/)([a-f0-9]{64})(?:[?#].*)?$/)?.[1]
  const name = (hash && registeredActions.get(hash)) ||
    src.match(/\/digital-human\/actions\/(?:preview\/(?:compact\/)?)?(a-yang-(?:idle|explain)-01)\.(?:webm|mp4)(?:[?#].*)?$/)?.[1]
  if (!name) return src
  const dir = compact && name === 'a-yang-idle-01' ? 'compact/' : ''
  return new URL(dir + name + '.webm', base).href
}
