// Package the kiosk's digital-human interaction for the standalone admin deployment.
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'

const root = dirname(fileURLToPath(import.meta.url))
await build({
  root,
  base: './',
  configFile: false,
  publicDir: false,
  plugins: [vue()],
  resolve: {
    alias: { '@kiosk': resolve(root, '../../../../Client/src/renderer') },
    dedupe: ['vue', 'vue-router']
  },
  build: {
    outDir: resolve(root, '../../public/client-preview'),
    emptyOutDir: true,
    assetsInlineLimit: 0
  }
})
