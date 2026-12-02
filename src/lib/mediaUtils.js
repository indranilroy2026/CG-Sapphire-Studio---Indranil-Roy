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

