export function extractYouTubeId(url = '') {
  if (!url) return null
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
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
  'A',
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

function normalizeExternalHref(raw = '') {
  const trimmed = String(raw || '').trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href
    }
  } catch {
    // invalid URL
  }
  return null
}

const PLAIN_URL_REGEX = /(https?:\/\/[^\s<>"'`)\]]+)/gi

export function sanitizeRichHtml(input = '') {
  if (!input || typeof window === 'undefined') return ''

  const doc = new DOMParser().parseFromString('', 'text/html')
  if (!/<[a-z][\s\S]*>/i.test(input)) {
    doc.body.textContent = input
  } else {
    const parsed = new DOMParser().parseFromString(input, 'text/html')
    doc.body.innerHTML = parsed.body.innerHTML
  }

  const autoLinkTextNode = (textNode) => {
    const text = textNode.nodeValue || ''
    PLAIN_URL_REGEX.lastIndex = 0
    if (!PLAIN_URL_REGEX.test(text)) return
    PLAIN_URL_REGEX.lastIndex = 0

    const frag = doc.createDocumentFragment()
    let lastIndex = 0
    let match
    while ((match = PLAIN_URL_REGEX.exec(text)) !== null) {
      let url = match[0]
      let trailing = ''
      while (/[.,;:!?)]$/.test(url)) {
        trailing = url.slice(-1) + trailing
        url = url.slice(0, -1)
      }
      const safeHref = normalizeExternalHref(url)
      if (match.index > lastIndex) {
        frag.appendChild(doc.createTextNode(text.slice(lastIndex, match.index)))
      }
      if (safeHref) {
        const anchor = doc.createElement('a')
        anchor.setAttribute('href', safeHref)
        anchor.setAttribute('target', '_blank')
        anchor.setAttribute('rel', 'noopener noreferrer')
        anchor.textContent = url
        frag.appendChild(anchor)
      } else {
        frag.appendChild(doc.createTextNode(url))
      }
      if (trailing) {
        frag.appendChild(doc.createTextNode(trailing))
      }
      lastIndex = match.index + match[0].length
    }
    if (lastIndex < text.length) {
      frag.appendChild(doc.createTextNode(text.slice(lastIndex)))
    }
    textNode.parentNode?.replaceChild(frag, textNode)
  }

  const cleanNode = (node, insideAnchor = false) => {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!insideAnchor) autoLinkTextNode(node)
      return
    }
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

    const isAnchor = node.tagName === 'A'
    const rawHref = isAnchor ? node.getAttribute('href') || '' : ''

    // Strip all attributes to keep markup clean and safe
    for (const attr of [...node.attributes]) {
      node.removeAttribute(attr.name)
    }

    if (isAnchor) {
      const safeHref = normalizeExternalHref(rawHref)
      if (!safeHref) {
        const parent = node.parentNode
        while (node.firstChild) parent.insertBefore(node.firstChild, node)
        node.remove()
        return
      }
      node.setAttribute('href', safeHref)
      node.setAttribute('target', '_blank')
      node.setAttribute('rel', 'noopener noreferrer')
    }

    for (const child of [...node.childNodes]) {
      cleanNode(child, insideAnchor || isAnchor)
    }
  }

  for (const child of [...doc.body.childNodes]) {
    cleanNode(child, false)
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
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return file

    ctx.clearRect(0, 0, targetWidth, targetHeight)
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight)

    const toBlobAsync = (mime) =>
      new Promise((resolve) => canvas.toBlob(resolve, mime, quality))

    const hasAlphaFormat =
      file.type === 'image/png' ||
      file.type === 'image/webp' ||
      /\.(png|webp)$/i.test(file.name || '')

    let blob = await toBlobAsync('image/webp')
    let ext = 'webp'
    let mime = 'image/webp'

    if (!blob) {
      if (hasAlphaFormat) {
        blob = await toBlobAsync('image/png')
        ext = 'png'
        mime = 'image/png'
      } else {
        blob = await toBlobAsync('image/jpeg')
        ext = 'jpg'
        mime = 'image/jpeg'
      }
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

export function formatFileSize(bytes = 0) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(1)} KB`
  return `${(kb / 1024).toFixed(2)} MB`
}

export async function optimizeVideoForUpload(file, { onProgress } = {}) {
  if (!file || !file.type?.startsWith('video/')) {
    return { file, optimized: false, note: '' }
  }

  try {
    onProgress?.('Loading browser video encoder...')
    const ffmpegPkg = '@ffmpeg/ffmpeg'
    const mod = await import(/* @vite-ignore */ ffmpegPkg).catch(() => null)
    if (!mod?.FFmpeg) {
      return {
        file,
        optimized: false,
        note: 'Browser video encoder unavailable — uploaded original video.',
      }
    }

    const { FFmpeg } = mod
    const ffmpeg = new FFmpeg()
    ffmpeg.on('progress', ({ progress }) => {
      if (typeof progress === 'number') {
        onProgress?.(`Optimising video (${Math.round(progress * 100)}%)...`)
      }
    })

    await ffmpeg.load()
    const inputName = `input-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
    const outputName = `${file.name.replace(/\.[^.]+$/, '')}-optimised.mp4`
    const buffer = new Uint8Array(await file.arrayBuffer())
    await ffmpeg.writeFile(inputName, buffer)

    await ffmpeg.exec([
      '-i',
      inputName,
      '-c:v',
      'libx264',
      '-crf',
      '24',
      '-preset',
      'veryfast',
      '-vf',
      "scale='min(1920,iw)':-2",
      '-movflags',
      '+faststart',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      outputName,
    ])

    const outData = await ffmpeg.readFile(outputName)
    const blob = new Blob([outData.buffer], { type: 'video/mp4' })
    if (blob.size >= file.size) {
      return {
        file,
        optimized: false,
        note: `Original kept (${formatFileSize(file.size)}) — already compact.`,
      }
    }

    const optimisedFile = new File([blob], outputName, {
      type: 'video/mp4',
      lastModified: Date.now(),
    })
    return {
      file: optimisedFile,
      optimized: true,
      note: '',
    }
  } catch {
    return {
      file,
      optimized: false,
      note: 'Video auto-optimise skipped — uploaded original video.',
    }
  }
}

export async function optimizeMediaForUpload(
  file,
  {
    autoOptimiseImage = true,
    autoOptimiseVideo = false,
    maxWidth = 1600,
    quality = 0.84,
    onProgress,
  } = {}
) {
  if (!file) {
    return {
      file,
      originalSize: 0,
      finalSize: 0,
      optimized: false,
      statusText: '',
    }
  }

  const originalSize = file.size
  const isImage = file.type?.startsWith('image/')
  const isVideo = file.type?.startsWith('video/')
  const isUntouchedImage =
    file.type === 'image/gif' || file.type === 'image/svg+xml'

  if (isImage && !isUntouchedImage && autoOptimiseImage) {
    onProgress?.(`Optimising image (${formatFileSize(originalSize)})...`)
    const prepared = await optimizeImageForUpload(file, { maxWidth, quality })
    const finalSize = prepared.size
    const optimized = prepared !== file && finalSize < originalSize
    const savedPct =
      optimized && originalSize > 0
        ? Math.round(((originalSize - finalSize) / originalSize) * 100)
        : 0

    return {
      file: prepared,
      originalSize,
      finalSize,
      optimized,
      statusText: optimized
        ? `Optimised: ${formatFileSize(originalSize)} → ${formatFileSize(finalSize)} (${savedPct}% saved)`
        : `Ready: ${formatFileSize(finalSize)}`,
    }
  }

  if (isVideo && autoOptimiseVideo) {
    const res = await optimizeVideoForUpload(file, { onProgress })
    const finalSize = res.file.size
    const savedPct =
      res.optimized && originalSize > 0
        ? Math.round(((originalSize - finalSize) / originalSize) * 100)
        : 0

    return {
      file: res.file,
      originalSize,
      finalSize,
      optimized: res.optimized,
      statusText: res.optimized
        ? `Optimised MP4: ${formatFileSize(originalSize)} → ${formatFileSize(finalSize)} (${savedPct}% saved)`
        : res.note || `Ready: ${formatFileSize(finalSize)}`,
    }
  }

  return {
    file,
    originalSize,
    finalSize: originalSize,
    optimized: false,
    statusText: `Original: ${formatFileSize(originalSize)}`,
  }
}

export function formatVideoDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return ''
  const total = Math.floor(seconds)
  const hrs = Math.floor(total / 3600)
  const mins = Math.floor((total % 3600) / 60)
  const secs = total % 60
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

let ytApiPromise = null

function loadYouTubeIframeApi() {
  if (typeof window === 'undefined') return Promise.resolve(null)
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT)
  }
  if (ytApiPromise) return ytApiPromise

  ytApiPromise = new Promise((resolve) => {
    const prevReady = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') prevReady()
      resolve(window.YT || null)
    }

    const existing = document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]'
    )
    if (!existing) {
      const script = document.createElement('script')
      script.src = 'https://www.youtube.com/iframe_api'
      script.async = true
      script.onerror = () => resolve(null)
      document.head.appendChild(script)
    }

    window.setTimeout(() => resolve(window.YT || null), 8000)
  })

  return ytApiPromise
}

export async function fetchYouTubeDurationSeconds(videoId) {
  if (!videoId || typeof window === 'undefined') return 0
  const YT = await loadYouTubeIframeApi()
  if (!YT || typeof YT.Player !== 'function') return 0

  return new Promise((resolve) => {
    const container = document.createElement('div')
    container.style.cssText =
      'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;'
    const playerHost = document.createElement('div')
    container.appendChild(playerHost)
    document.body.appendChild(container)

    let settled = false
    let player = null
    let pollInterval = null

    const cleanup = (value) => {
      if (settled) return
      settled = true
      if (pollInterval) window.clearInterval(pollInterval)
      try {
        player?.destroy?.()
      } catch {
        // ignore
      }
      container.remove()
      resolve(value)
    }

    const readDuration = (target) => {
      try {
        const sec = Number(target?.getDuration?.() || 0)
        if (Number.isFinite(sec) && sec > 0) {
          window.clearTimeout(timeout)
          cleanup(sec)
          return true
        }
      } catch {
        // ignore
      }
      return false
    }

    const timeout = window.setTimeout(() => cleanup(0), 6000)

    try {
      player = new YT.Player(playerHost, {
        videoId,
        width: '1',
        height: '1',
        playerVars: {
          autoplay: 1,
          mute: 1,
          controls: 0,
          playsinline: 1,
        },
        events: {
          onReady: (event) => {
            if (readDuration(event?.target)) return
            const startedAt = Date.now()
            pollInterval = window.setInterval(() => {
              if (readDuration(event?.target) || Date.now() - startedAt > 5000) {
                if (!settled && Date.now() - startedAt > 5000) {
                  window.clearTimeout(timeout)
                  cleanup(0)
                }
              }
            }, 300)
          },
          onStateChange: (event) => {
            readDuration(event?.target)
          },
          onError: () => {
            window.clearTimeout(timeout)
            cleanup(0)
          },
        },
      })
    } catch {
      window.clearTimeout(timeout)
      cleanup(0)
    }
  })
}

export function sanitizeStorageFilename(rawName = 'asset') {
  const cleaned = String(rawName || 'asset')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/-+/g, '-')
    .replace(/^[._-]+/, '')
  return cleaned || 'asset'
}

/**
 * Preserves the original sanitized filename inside `folder` and only appends
 * `-2`, `-3`, etc. if an exact filename already exists in that folder.
 */
export async function resolveUniqueStoragePath(supabase, bucket, folder, rawFileName) {
  const cleanFolder = String(folder || '').replace(/^\/+|\/+$/g, '')
  const safeFile = sanitizeStorageFilename(rawFileName)
  const lastDot = safeFile.lastIndexOf('.')
  const base = lastDot > 0 ? safeFile.slice(0, lastDot) : safeFile
  const ext = lastDot > 0 ? safeFile.slice(lastDot) : ''

  const existingNames = new Set()
  if (supabase?.storage) {
    try {
      const { data } = await supabase.storage
        .from(bucket)
        .list(cleanFolder, { limit: 1000 })
      if (Array.isArray(data)) {
        for (const item of data) {
          if (item?.name) existingNames.add(item.name.toLowerCase())
        }
      }
    } catch {
      // Ignore listing error and fall back to base filename
    }
  }

  let candidate = `${base}${ext}`
  let counter = 2
  while (existingNames.has(candidate.toLowerCase())) {
    candidate = `${base}-${counter}${ext}`
    counter += 1
  }

  return cleanFolder ? `${cleanFolder}/${candidate}` : candidate
}

