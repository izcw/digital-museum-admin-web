// Package the kiosk's digital-human interaction for the standalone admin deployment.
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import guidePackage from '../guide-package.cjs'

const root = dirname(fileURLToPath(import.meta.url))
const kiosk = resolve(root, '../../../../Client/src/renderer')
const output = resolve(root, '../../client-preview')
// A same-size replacement can have an entirely different head trajectory.
// Detect it before publishing, without reading or hashing video on the browser's hot path.
const media = resolve(root, '../../public/digital-human')
const registration = resolve(media, 'openlipsync')
const json = (name) => JSON.parse(readFileSync(resolve(registration, name), 'utf8'))
function verify(ok, name) {
  if (!ok)
    throw new Error(
      `阿央素材与口型标定不匹配，需重新运行 scripts/client-preview/calibrate.py（${name}）`
    )
}
function verifyFile(path, hash) {
  verify(
    existsSync(path) && createHash('sha256').update(readFileSync(path)).digest('hex') === hash,
    path
  )
}
const samples = json('profile.json')
const photos = json('../ayang-dh/profile.json').images
verify(samples.length === 10 && photos.length === 10, 'profile.json')
for (const [i, sample] of samples.entries()) {
  verify(sample.file === '../ayang-dh/' + photos[i] && sample.p.length === 40, photos[i])
  verifyFile(resolve(registration, sample.file), sample.sha256)
}
const actions = json('actions.json')
for (const name of [
  'a-yang-idle-01.webm',
  'compact/a-yang-idle-01.webm',
  'a-yang-explain-01.webm'
]) {
  const entry = actions[name]
  verifyFile(resolve(media, 'actions/preview', name), entry?.sha256)
  const track = json(entry.track)
  verify(
    track.width === entry.width &&
      track.height === entry.height &&
      track.times.length === track.frames.length &&
      track.coverage >= 0.99,
    name
  )
}
const sdk = resolve(
  process.env.OPENLIPSYNC_ROOT || resolve(root, '../../../../../experiments/OpenLipSync'),
  'dist/sdk/openlipsync.js'
)
if (!existsSync(kiosk) || !existsSync(sdk) || !readFileSync(sdk, 'utf8').includes('locateMouth')) {
  if (
    !existsSync(resolve(output, 'connect.mjs')) ||
    !existsSync(resolve(output, 'index.html')) ||
    !readFileSync(resolve(output, 'index.html'), 'utf8').includes(guidePackage.digest)
  ) {
    throw new Error('缺少数字人舞台。请在完整工作区先构建 OpenLipSync，再构建管理端。')
  }
  console.log('使用随管理端发布的数字人舞台和 OpenLipSync。')
  process.exit(0)
}
await build({
  root,
  base: './',
  configFile: false,
  publicDir: false,
  plugins: [
    vue(),
    {
      name: 'guide-package',
      transformIndexHtml: () => [
        { tag: 'meta', attrs: { name: 'guide-page-version', content: guidePackage.version } },
        { tag: 'meta', attrs: { name: 'guide-page-digest', content: guidePackage.digest } }
      ]
    }
  ],
  resolve: {
    alias: {
      '@kiosk': kiosk,
      '@guide-sdk': resolve(root, '../../src/guide-sdk'),
      'openlipsync-browser': sdk
    },
    dedupe: ['vue', 'vue-router']
  },
  build: {
    outDir: output,
    emptyOutDir: true,
    assetsInlineLimit: 0,
    rollupOptions: { output: { manualChunks: { openlipsync: [sdk] } } }
  }
})

await build({
  root,
  configFile: false,
  publicDir: false,
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: output,
    emptyOutDir: false,
    lib: { entry: resolve(root, 'connect.js'), formats: ['es'], fileName: () => 'connect.mjs' }
  }
})
