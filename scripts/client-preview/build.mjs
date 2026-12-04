// Package the kiosk's digital-human interaction for the standalone admin deployment.
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { existsSync } from 'node:fs'
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'

const root = dirname(fileURLToPath(import.meta.url))
const kiosk = resolve(root, '../../../../Client/src/renderer')
const output = resolve(root, '../../client-preview')
if (!existsSync(kiosk)) {
  if (!existsSync(resolve(output, 'index.html'))) {
    throw new Error('缺少数字人舞台 SDK。请在包含 Client 的项目目录中构建一次。')
  }
  console.log('使用随管理端发布的数字人舞台 SDK。')
  process.exit(0)
}
await build({
  root,
  base: './',
  configFile: false,
  publicDir: false,
  plugins: [vue()],
  resolve: {
    alias: { '@kiosk': kiosk, '@guide-sdk': resolve(root, '../../src/guide-sdk') },
    dedupe: ['vue', 'vue-router']
  },
  build: {
    outDir: output,
    emptyOutDir: true,
    assetsInlineLimit: 0
  }
})
