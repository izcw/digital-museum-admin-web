import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import { cpSync, mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const path = p => fileURLToPath(new URL(p, import.meta.url))
const client = '../../../../Client/'
await build({
  configFile:false, mode:'kiosk', publicDir:false, plugins:[vue(), {
    name:'local-oral-model', enforce:'pre',
    transform(code,id) {
      if (!id.endsWith('/sdk/openlipsync.js')) return
      // Electron allows same-origin assets but blocks fetch(data:...).
      const dir = path(client+'src/renderer/public/digital-human/openlipsync/')
      mkdirSync(dir,{recursive:true})
      const model = /new URL\("data:model\/gltf-binary;base64,([a-zA-Z0-9+/=]+)",\s*import\.meta\.url\)/
      const match = code.match(model)
      if (!match) this.error('Cannot locate embedded oral model')
      writeFileSync(dir+'tongue.glb',Buffer.from(match[1],'base64'))
      return code.replace(model, "new URL('./digital-human/openlipsync/tongue.glb',location.href)")
    }
  }],
  resolve:{alias:{'openlipsync-browser':path('../../../../../experiments/OpenLipSync/dist/sdk/openlipsync.js')}},
  build:{outDir:path(client+'vendor/guide-mouth'), emptyOutDir:false,
    lib:{entry:path('./device.ts'),formats:['es'],fileName:()=> 'index.js',cssFileName:'mouth'},
    rollupOptions:{external:['vue']}}
})
for(const name of ['openlipsync','ayang-dh','actions/preview/a-yang-idle-01.webm','actions/preview/a-yang-explain-01.webm']) cpSync(path('../../public/digital-human/'+name),path(client+'src/renderer/public/digital-human/'+name),{recursive:true})
