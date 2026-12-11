import oralAtlasUrl from './oral-interior.png?url'

const clamp = (x) => Math.min(1, Math.max(0, x))

export async function loadOralAtlas() {
  const img = new Image()
  img.src = oralAtlasUrl
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d')
  ctx.drawImage(img, 0, 0)
  return ctx.getImageData(0, 0, img.width, img.height)
}

function sample(tile, x, y, channel) {
  const col = Math.floor(x),
    row = Math.floor(y)
  const offset = 4 * (row * tile.width + col) + channel
  const right = col < tile.width - 1 ? 4 : 0
  const down = row < tile.height - 1 ? tile.width * 4 : 0
  const tx = x - col,
    ty = y - row,
    d = tile.data
  return (
    (d[offset] * (1 - tx) + d[offset + right] * tx) * (1 - ty) +
    (d[offset + down] * (1 - tx) + d[offset + down + right] * tx) * ty
  )
}

export function mouthLight(base, center) {
  // Use nearby skin on either side to match the action's exposure.
  const i = (112 * 19 + Math.round(center)) * 4 + 1
  return Math.min(1.18, Math.max(0.76, (base[i - 64] + base[i + 64]) / 285))
}

export function paintInterior(tile, pixels, i, u, depth, gap, light, coverage, exposure = 0) {
  if (!coverage || !tile || gap <= 0) return
  // Three photographed interiors, top to bottom: tongue raised, rounded
  // vowel and teeth nearly together. All share the same corner coordinates.
  const x = clamp(u) * (tile.width - 1)
  const v = clamp(depth / gap)
  const rows = tile.height / 3
  const open = clamp((gap - 4) / 14)
  const reveal = clamp(exposure)
  const backY = rows + v * (rows - 1)
  const wideY = v * (rows - 1)
  const tongue = open * reveal * 0.57
  const toothDepth = Math.min(7, gap * (0.68 - 0.33 * open)) * reveal
  const enamel = clamp((toothDepth - depth + 1.1) / 2.2) * reveal
  const teethY = 2 * rows + clamp(depth / Math.max(1, toothDepth)) * (rows - 1)
  for (let c = 0; c < 3; c++) {
    let color = sample(tile, x, backY, c)
    if (tongue) color += (sample(tile, x, wideY, c) - color) * tongue
    if (enamel) color += (sample(tile, x, teethY, c) - color) * enamel
    pixels[i + c] += (color * light - pixels[i + c]) * coverage
  }
}
