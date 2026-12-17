import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import guide from './guide-package.cjs'

const destination = resolve(process.argv[2] || 'dist-guide')
mkdirSync(destination, { recursive: true })
const target = mkdtempSync(resolve(destination, 'digital-human-' + guide.version + '-'))
if (!readFileSync('client-preview/index.html', 'utf8').includes(guide.digest))
  throw Error('请先构建数字人页面')
mkdirSync(resolve(target, 'digital-human/ayang-dh'), { recursive: true })
for (const [src, dest] of [
  ['client-preview', 'client-preview'],
  ['public/digital-human/actions/preview', 'digital-human/actions/preview'],
  ['public/digital-human/openlipsync', 'digital-human/openlipsync'],
  ...JSON.parse(readFileSync('public/digital-human/ayang-dh/profile.json', 'utf8')).images.map(
    (name) => ['public/digital-human/ayang-dh/' + name, 'digital-human/ayang-dh/' + name]
  ),
  ['scripts/client-preview/README.md', 'README.md'],
  ['src/guide-sdk/manifest.json', 'manifest.json']
])
  cpSync(src, resolve(target, dest), { recursive: true, force: false, errorOnExist: true })
writeFileSync(resolve(target, 'version.json'), JSON.stringify(guide, null, 2) + '\n')
console.log(target)
