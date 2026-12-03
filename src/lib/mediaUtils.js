export function extractYouTubeId(url = '') {
  if (!url) return null
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  )
  return match ? match[1] : null
}

export function extractVimeoId(url = '') {
  if (!url) return null
  const match = url.match(/vimeo\.com\/(?:video\/)?(\d+)/)
  return match ? match[1] : null
}

export function getYouTubeThumbnailUrl(url = '') {
  const id = extractYouTubeId(url)
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : ''
}

export function getVideoEmbedInfo(url = '') {
  const trimmed = (url || '').trim()
  if (!trimmed) return { kind: 'none', src: '' }

  const ytId = extractYouTubeId(trimmed)
  if (ytId) {
    return {
      kind: 'iframe',
      src: `https://www.youtube.com/embed/${ytId}?rel=0`,
    }
  }

  const vimeoId = extractVimeoId(trimmed)
  if (vimeoId) {
    return {
      kind: 'iframe',
      src: `https://player.vimeo.com/video/${vimeoId}`,
    }
  }

  return { kind: 'video', src: trimmed }
}

const ALLOWED_TAGS = new Set([
  'H1',
  'H2',
  'H3',
  'P',
  'DIV',
  'BR',
  'STRONG',
  'B',
  'EM',
  'I',
  'U',
  'S',
  'STRIKE',
  'DEL',
  'UL',
  'OL',
  'LI',
])

export function sanitizeRichHtml(input = '') {
  if (!input || typeof window === 'undefined') return ''
  // Plain text fallback (if no HTML tags)
  if (!/<[a-z][\s\S]*>/i.test(input)) {
    return input
  }

  const doc = new DOMParser().parseFromString(input, 'text/html')

  const cleanNode = (node) => {
    if (node.nodeType === Node.TEXT_NODE) return
    if (node.nodeType !== Node.ELEMENT_NODE) {
      node.remove()
      return
    }
    if (!ALLOWED_TAGS.has(node.tagName)) {
      const parent = node.parentNode
      while (node.firstChild) parent.insertBefore(node.firstChild, node)
      node.remove()
      return
    }
    // Strip all attributes to keep markup clean and safe
    for (const attr of [...node.attributes]) {
      node.removeAttribute(attr.name)
    }
    for (const child of [...node.childNodes]) {
      cleanNode(child)
    }
  }

  for (const child of [...doc.body.childNodes]) {
    cleanNode(child)
  }

  return doc.body.innerHTML
}

export async function optimizeImageForUpload(
  file,
  { maxWidth = 1600, quality = 0.84 } = {}
) {
  if (
    !file ||
    typeof window === 'undefined' ||
    !file.type?.startsWith('image/') ||
    file.type === 'image/gif' ||
    file.type === 'image/svg+xml'
  ) {
    return file
  }

  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = reject
      el.src = objectUrl
    })

    const shouldResize = img.width > maxWidth
    const targetWidth = shouldResize ? maxWidth : img.width
    const targetHeight = shouldResize
      ? Math.max(1, Math.round((img.height * maxWidth) / img.width))
      : img.height

    const canvas = document.createElement('canvas')
    canvas.width = targetWidth
    canvas.height = targetHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return file

    ctx.drawImage(img, 0, 0, targetWidth, targetHeight)

    const toBlobAsync = (mime) =>
      new Promise((resolve) => canvas.toBlob(resolve, mime, quality))

    let blob = await toBlobAsync('image/webp')
    let ext = 'webp'
    let mime = 'image/webp'

    if (!blob) {
      blob = await toBlobAsync('image/jpeg')
      ext = 'jpg'
      mime = 'image/jpeg'
    }

    if (!blob) return file

    if (!shouldResize && blob.size >= file.size) {
      return file
    }

    const baseName = file.name.replace(/\.[^.]+$/, '')
    return new File([blob], `${baseName}.${ext}`, {
      type: mime,
      lastModified: Date.now(),
    })
  } catch {
    return file
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

