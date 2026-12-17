const { createHash } = require('node:crypto')
const { readFileSync, readdirSync, writeFileSync } = require('node:fs')
const { resolve } = require('node:path')
const root = resolve(__dirname, '../src/guide-sdk')
const read = (name) => readFileSync(resolve(root, name), 'utf8').replace(/\r\n/g, '\n')
const version = read('version.ts').match(/guidePageVersion = '(\d+\.\d+\.\d+)'/)?.[1]
if (!version) throw Error('数字人页面版本缺失')
const files = readdirSync(root)
  .filter((name) => /\.(vue|ts|js)$/.test(name))
  .sort()
const sha256 = Object.fromEntries(
  files.map((name) => [name, createHash('sha256').update(read(name)).digest('hex')])
)
const manifest = JSON.stringify({ version, sha256 }, null, 2) + '\n'
if (process.argv.includes('--release')) {
  writeFileSync(resolve(root, 'manifest.json'), manifest)
} else if (read('manifest.json') !== manifest) {
  throw Error('数字人 SDK 有变化，请更新 version.ts 后运行 npm run guide:release')
}
module.exports = { version, digest: createHash('sha256').update(manifest).digest('hex') }
