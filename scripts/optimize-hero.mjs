import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const IMAGES_DIR = path.resolve(__dirname, '../public/images')

const TARGETS = [
  {
    source: 'hero-bg.png',
    output: 'hero-bg-desktop.webp',
    width: 1920,
    webp: { quality: 82 },
  },
  {
    source: 'hero-bg.png',
    output: 'hero-bg-mobile.webp',
    width: 900,
    webp: { quality: 80 },
  },
  {
    source: 'hero.png',
    output: 'hero-desktop.webp',
    width: 1200,
    webp: { quality: 86, alphaQuality: 100 },
  },
  {
    source: 'hero.png',
    output: 'hero-mobile.webp',
    width: 720,
    webp: { quality: 84, alphaQuality: 100 },
  },
]

function formatKB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`
}

async function main() {
  for (const target of TARGETS) {
    const srcPath = path.join(IMAGES_DIR, target.source)
    const outPath = path.join(IMAGES_DIR, target.output)

    const srcStat = await fs.stat(srcPath)

    await sharp(srcPath)
      .resize({ width: target.width, withoutEnlargement: true })
      .webp(target.webp)
      .toFile(outPath)

    const outStat = await fs.stat(outPath)
    const savings = (((srcStat.size - outStat.size) / srcStat.size) * 100).toFixed(1)

    console.log(
      `${target.source} (${formatKB(srcStat.size)}) -> ${target.output} (${formatKB(outStat.size)}) [-${savings}%]`
    )
  }
}

main().catch((err) => {
  console.error('Image optimization failed:', err)
  process.exit(1)
})

