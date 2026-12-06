import { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { DISCIPLINE_KEYS } from '../data/portfolioStore'
import {
  extractYouTubeId,
  fetchYouTubeDurationSeconds,
  formatVideoDuration,
  getVideoEmbedInfo,
  getYouTubeThumbnailUrl,
  optimizeMediaForUpload,
  sanitizeStorageFilename,
} from '../lib/mediaUtils'
import { supabase } from '../lib/supabaseClient'
import RichTextEditor from './RichTextEditor'
import UploadDropzone from './UploadDropzone'

export default function AdminProjectEditor({
  initialProject,
  initialDiscipline,
  taxonomies,
  portfolioMap = {},
  mediaAssets = [],
  onAddCategory,
  onSave,
  onClose,
}) {
  const isEditing = Boolean(initialProject)
  const draftKey = `cgsapphire_editor_draft_${initialProject?.id || 'new'}`
  const autosaveKey = `cgsapphire_project_autosave_${initialProject?.id || 'new'}`

  const buildInitialForm = (disc = initialDiscipline || 'post-production') => {
    const cats = taxonomies?.[disc]?.categories || []
    return {
      id: initialProject?.id || `${disc}-${Date.now()}`,
      slug: initialProject?.slug || '',
      title: initialProject?.title || '',
      category: initialProject?.category || cats[0] || '',
      tags: initialProject?.tags || [],
      cardBadges: initialProject?.cardBadges || [],
      summary: initialProject?.summary || '',
      description: initialProject?.description || '',
      duration: initialProject?.duration || '01:00',
      thumbnailUrl: initialProject?.thumbnailUrl || '',
      videoUrl: initialProject?.videoUrl || '',
      client: initialProject?.client || '',
      year: initialProject?.year || '2026',
      visibility:
        initialProject?.visibility ||
        (initialProject?.published === false ? 'draft' : 'published'),
      featured: Boolean(initialProject?.featured),
      blocks: initialProject?.blocks || [],
      hoverHighlight: initialProject?.hoverHighlight || {
        enabled: true,
        previewVideoUrl: '',
        startSeconds: 0,
        endSeconds: 6,
      },
      order: initialProject?.order ?? 1,
    }
  }

  const [pendingSavedDraft, setPendingSavedDraft] = useState(() => {
    try {
      const raw = localStorage.getItem(autosaveKey)
      if (!raw) return null
      const parsed = JSON.parse(raw)
      const f = parsed?.form
      const hasContent = Boolean(
        f &&
          (f.title?.trim() ||
            f.summary?.trim() ||
            f.description?.trim() ||
            f.videoUrl?.trim() ||
            f.thumbnailUrl?.trim() ||
            (Array.isArray(f.blocks) && f.blocks.length > 0))
      )
      return hasContent ? parsed : null
    } catch {
      return null
    }
  })

  const [discipline, setDiscipline] = useState(() => {
    try {
      const saved = sessionStorage.getItem(draftKey)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (parsed?.discipline) return parsed.discipline
      }
    } catch {
      // ignore
    }
    return initialDiscipline || 'post-production'
  })
  const availableCategories = taxonomies?.[discipline]?.categories || []

  const existingDisciplineTags = (() => {
    const seen = new Map()
    const rawList = [
      ...(taxonomies?.[discipline]?.tags || []),
      ...(portfolioMap?.[discipline] || []).flatMap((p) =>
        Array.isArray(p.tags) ? p.tags : []
      ),
    ]
    for (const t of rawList) {
      const clean = String(t || '').trim()
      if (!clean) continue
      const key = clean.toLowerCase()
      if (!seen.has(key)) seen.set(key, clean)
    }
    return [...seen.values()]
  })()

  const [form, setForm] = useState(() => {
    try {
      const saved = sessionStorage.getItem(draftKey)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (parsed?.form) return parsed.form
      }
    } catch {
      // ignore
    }
    return buildInitialForm(initialDiscipline || 'post-production')
  })

  const [isDirty, setIsDirty] = useState(false)
  const [lastAutoSavedAt, setLastAutoSavedAt] = useState('')
  const isFirstRenderRef = useRef(true)

  useEffect(() => {
    try {
      sessionStorage.setItem(draftKey, JSON.stringify({ discipline, form }))
    } catch {
      // ignore quota errors
    }

    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false
      return
    }

    setIsDirty(true)
    const timer = window.setTimeout(() => {
      try {
        const nowIso = new Date().toISOString()
        localStorage.setItem(
          autosaveKey,
          JSON.stringify({ discipline, form, savedAt: nowIso })
        )
        setLastAutoSavedAt(
          new Date(nowIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        )
      } catch {
        // ignore quota errors
      }
    }, 600)

    return () => window.clearTimeout(timer)
  }, [draftKey, autosaveKey, discipline, form])

  useEffect(() => {
    if (!isDirty) return
    const handleBeforeUnload = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isDirty])

  const handleResumeSavedDraft = () => {
    if (!pendingSavedDraft?.form) return
    if (pendingSavedDraft.discipline) {
      setDiscipline(pendingSavedDraft.discipline)
    }
    setForm(pendingSavedDraft.form)
    setPendingSavedDraft(null)
    setIsDirty(true)
  }

  const handleDiscardSavedDraft = () => {
    try {
      localStorage.removeItem(autosaveKey)
      sessionStorage.removeItem(draftKey)
    } catch {
      // ignore
    }
    const baseDisc = initialDiscipline || 'post-production'
    setDiscipline(baseDisc)
    setForm(buildInitialForm(baseDisc))
    setPendingSavedDraft(null)
    setIsDirty(false)
    setLastAutoSavedAt('')
  }

  const clearDraftAndClose = () => {
    try {
      sessionStorage.removeItem(draftKey)
      localStorage.removeItem(autosaveKey)
    } catch {
      // ignore
    }
    setIsDirty(false)
    onClose()
  }

  const [addingCategory, setAddingCategory] = useState(false)
  const [newCatInput, setNewCatInput] = useState('')
  const [tagInput, setTagInput] = useState('')
  const [uploadingTarget, setUploadingTarget] = useState('') // '' | 'video' | 'thumb' | blockId
  const [autoOptimiseImages, setAutoOptimiseImages] = useState(true)
  const [autoOptimiseVideos, setAutoOptimiseVideos] = useState(false)
  const [optimiseStatus, setOptimiseStatus] = useState('')
  const [transientPreview, setTransientPreview] = useState({ thumb: '', video: '' })
  const [transientBlockPreviews, setTransientBlockPreviews] = useState({})
  const [thumbLoadError, setThumbLoadError] = useState(false)
  const [thumbCacheBust, setThumbCacheBust] = useState(0)
  const [grabbingYt, setGrabbingYt] = useState(false)
  const [videoLoadError, setVideoLoadError] = useState(false)
  const [showMediaPicker, setShowMediaPicker] = useState(false)
  const [blockLibraryTarget, setBlockLibraryTarget] = useState(null) // { blockId, field } | null
  const [blockLibraryAssets, setBlockLibraryAssets] = useState([])
  const [loadingBlockLibrary, setLoadingBlockLibrary] = useState(false)
  const [blockLibrarySearch, setBlockLibrarySearch] = useState('')
  const [uploadNotice, setUploadNotice] = useState('')
  const [uploadError, setUploadError] = useState('')
  const [bucketMissing, setBucketMissing] = useState(false)

  // Compute featured count for the currently selected discipline (max 2)
  const disciplineProjects = portfolioMap[discipline] || []
  const otherFeaturedCount = disciplineProjects.filter(
    (p) => p.featured && p.id !== form.id
  ).length
  const totalFeaturedInDiscipline = otherFeaturedCount + (form.featured ? 1 : 0)
  const featuredLimitReached = !form.featured && otherFeaturedCount >= 2

  const loadBlockLibraryImages = async () => {
    const seed = Array.isArray(mediaAssets)
      ? mediaAssets.filter(
          (asset) =>
            !asset?.isVideo &&
            /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(asset?.name || asset?.url || '')
        )
      : []

    if (!supabase) {
      setBlockLibraryAssets(seed)
      return
    }

    setLoadingBlockLibrary(true)
    try {
      const collected = []
      const seenUrls = new Set()
      const visitedFolders = new Set()
      const KNOWN_SUBFOLDERS = [
        'blocks',
        'thumbnails',
        'og-images',
        'identity',
        'clips',
        'cvs',
        'videos',
        'library',
        'hero',
      ]

      const walk = async (folderPath = '', depth = 0) => {
        if (visitedFolders.has(folderPath)) return
        visitedFolders.add(folderPath)
        const pageSize = 100
        let offset = 0
        const entries = []
        while (true) {
          const { data, error } = await supabase.storage
            .from('studio-media')
            .list(folderPath, {
              limit: pageSize,
              offset,
              sortBy: { column: 'created_at', order: 'desc' },
            })
          if (error) {
            setUploadError(`Media Library error (${folderPath || 'root'}): ${error.message}`)
            break
          }
          if (!Array.isArray(data) || data.length === 0) break
          entries.push(...data)
          if (data.length < pageSize) break
          offset += pageSize
        }

        const subFolders = []
        for (const item of entries) {
          if (!item.name || item.name === '.emptyFolderPlaceholder') continue
          const isFolder = item.id === null || !item.metadata || item.name.endsWith('/')
          const cleanName = item.name.replace(/\/+$/, '')
          const fullPath = folderPath ? `${folderPath}/${cleanName}` : cleanName
          if (isFolder) {
            if (depth < 4 && !visitedFolders.has(fullPath)) subFolders.push(fullPath)
          } else {
            const mimeType = item.metadata?.mimetype || ''
            const isVideo =
              mimeType.startsWith('video/') ||
              /\.(mp4|webm|mov|m4v|ogg)$/i.test(cleanName)
            const isImage =
              !isVideo &&
              (mimeType.startsWith('image/') ||
                /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(cleanName))
            if (isImage) {
              const { data: urlData } = supabase.storage
                .from('studio-media')
                .getPublicUrl(fullPath)
              if (urlData?.publicUrl && !seenUrls.has(urlData.publicUrl)) {
                seenUrls.add(urlData.publicUrl)
                collected.push({
                  id: item.id || fullPath,
                  name: cleanName,
                  path: fullPath,
                  url: urlData.publicUrl,
                })
              }
            }
          }
        }
        if (subFolders.length > 0) {
          await Promise.all(subFolders.map((sub) => walk(sub, depth + 1)))
        }
      }

      await walk('', 0)
      await Promise.all(KNOWN_SUBFOLDERS.map((sub) => walk(sub, 1)))
      for (const item of seed) {
        if (item?.url && !seenUrls.has(item.url)) {
          seenUrls.add(item.url)
          collected.push({
            id: item.id || item.url,
            name: item.name || 'Media Asset',
            path: item.path || item.name || item.url,
            url: item.url,
          })
        }
      }
      setBlockLibraryAssets(collected)
    } finally {
      setLoadingBlockLibrary(false)
    }
  }

  const uploadToMediaBucket = async (file, folder, targetKey) => {
    setUploadError('')
    setUploadNotice('')
    setBucketMissing(false)

    if (!supabase) {
      setUploadError(
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to upload media.'
      )
      return ''
    }

    setUploadingTarget(targetKey)
    setOptimiseStatus('')
    try {
      const result = await optimizeMediaForUpload(file, {
        autoOptimiseImage: autoOptimiseImages,
        autoOptimiseVideo: autoOptimiseVideos,
        maxWidth: 1600,
        quality: 0.84,
        onProgress: (msg) => setOptimiseStatus(msg),
      })
      const preparedFile = result.file
      if (result.statusText) {
        setOptimiseStatus(result.statusText)
      }
      const cleanFolder = String(folder || '').replace(/^\/+|\/+$/g, '')
      const safeFile = sanitizeStorageFilename(preparedFile.name)
      const safeName = cleanFolder
        ? `${cleanFolder}/${Date.now()}-${safeFile}`
        : `${Date.now()}-${safeFile}`
      const { error } = await supabase.storage.from('studio-media').upload(safeName, preparedFile, {
        upsert: false,
        contentType: preparedFile.type || undefined,
      })

      if (error) {
        const isMissing = error.message.toLowerCase().includes('bucket')
        setBucketMissing(isMissing)
        setUploadError(
          isMissing
            ? "Bucket 'studio-media' not found — run the SQL below in Supabase SQL Editor."
            : `Supabase Storage error (${file.name}): ${error.message}`
        )
        return ''
      }

      const { data } = supabase.storage.from('studio-media').getPublicUrl(safeName)
      const publicUrl = data?.publicUrl || ''
      if (!publicUrl) {
        setUploadError('Upload succeeded, but could not retrieve public URL.')
        return ''
      }

      setUploadNotice(
        result.statusText
          ? `Uploaded ${preparedFile.name} (${result.statusText}).`
          : `Uploaded ${preparedFile.name} to studio-media.`
      )
      return publicUrl
    } catch (err) {
      setUploadError(err?.message || 'Unexpected upload error.')
      return ''
    } finally {
      setUploadingTarget('')
    }
  }

  const handleVideoFileUpload = async (file) => {
    if (!file) return
    setVideoLoadError(false)

    const probeUrl = URL.createObjectURL(file)
    setTransientPreview((prev) => ({ ...prev, video: probeUrl }))
    const probe = document.createElement('video')
    probe.preload = 'metadata'
    probe.muted = true
    probe.src = probeUrl
    const applyFileDuration = () => {
      if (durationManuallyEditedRef.current) return
      const formatted = formatVideoDuration(probe.duration)
      if (formatted) {
        setForm((prev) => ({ ...prev, duration: formatted }))
      }
    }
    probe.addEventListener('loadedmetadata', applyFileDuration)
    probe.addEventListener('durationchange', applyFileDuration)

    const publicUrl = await uploadToMediaBucket(file, 'videos', 'video')
    if (publicUrl) {
      setVideoLoadError(false)
      setForm((prev) => ({
        ...prev,
        videoUrl: publicUrl,
        hoverHighlight: { ...prev.hoverHighlight, previewVideoUrl: publicUrl },
      }))
    }
    setTransientPreview((prev) => ({ ...prev, video: '' }))
    setTimeout(() => URL.revokeObjectURL(probeUrl), 150)
  }

  const handleThumbnailUpload = async (file) => {
    if (!file) return
    setThumbLoadError(false)

    const tempUrl = URL.createObjectURL(file)
    setTransientPreview((prev) => ({ ...prev, thumb: tempUrl }))

    const publicUrl = await uploadToMediaBucket(file, 'thumbnails', 'thumb')
    if (publicUrl) {
      setThumbLoadError(false)
      setForm((prev) => ({ ...prev, thumbnailUrl: publicUrl }))
    }
    setTransientPreview((prev) => ({ ...prev, thumb: '' }))
    setTimeout(() => URL.revokeObjectURL(tempUrl), 150)
  }

  const handleBlockMediaUpload = async (
    file,
    blockId,
    blockType,
    field = 'mediaUrl'
  ) => {
    if (!file) return

    const previewKey = field === 'secondaryMediaUrl' ? `${blockId}:secondary` : blockId
    const tempUrl = URL.createObjectURL(file)
    setTransientBlockPreviews((prev) => ({ ...prev, [previewKey]: tempUrl }))

    const folder = blockType === 'video' ? 'clips' : 'blocks'
    const publicUrl = await uploadToMediaBucket(file, folder, previewKey)
    if (publicUrl) {
      updateBlock(blockId, field, publicUrl)
    }
    setTransientBlockPreviews((prev) => {
      const next = { ...prev }
      delete next[previewKey]
      return next
    })
    setTimeout(() => URL.revokeObjectURL(tempUrl), 150)
  }

  const durationManuallyEditedRef = useRef(false)
  const initialDur = (initialProject?.duration || '').trim()
  const lastProbedVideoUrlRef = useRef(
    initialDur && initialDur !== '01:00' ? initialProject?.videoUrl || '' : ''
  )

  useEffect(() => {
    const trimmed = (form.videoUrl || '').trim()
    if (!trimmed || trimmed === lastProbedVideoUrlRef.current) return
    if (durationManuallyEditedRef.current) return

    let cancelled = false
    const timer = window.setTimeout(async () => {
      lastProbedVideoUrlRef.current = trimmed
      const ytId = extractYouTubeId(trimmed)
      if (ytId) {
        const sec = await fetchYouTubeDurationSeconds(ytId)
        if (!cancelled && !durationManuallyEditedRef.current && sec > 0) {
          const formatted = formatVideoDuration(sec)
          if (formatted) {
            setForm((prev) => ({ ...prev, duration: formatted }))
          }
        }
        return
      }

      const embed = getVideoEmbedInfo(trimmed)
      if (embed.kind === 'video' && embed.src) {
        const probe = document.createElement('video')
        probe.preload = 'metadata'
        probe.muted = true
        probe.src = embed.src
        const applyUrlDuration = () => {
          if (cancelled || durationManuallyEditedRef.current) return
          const formatted = formatVideoDuration(probe.duration)
          if (formatted) {
            setForm((prev) => ({ ...prev, duration: formatted }))
          }
        }
        probe.addEventListener('loadedmetadata', applyUrlDuration)
        probe.addEventListener('durationchange', applyUrlDuration)
      }
    }, 500)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [form.videoUrl])

  const handleAutoGrabYouTubeThumb = async () => {
    setUploadError('')
    setUploadNotice('')
    const videoId = extractYouTubeId((form.videoUrl || '').trim())
    if (!videoId) {
      setUploadError(
        'Enter a valid YouTube URL (watch?v=, youtu.be/, /shorts/, or /embed/) in VIDEO SOURCE first.'
      )
      return
    }

    const bust = Date.now()
    const maxResClean = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`
    const hqClean = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`

    setGrabbingYt(true)
    try {
      const hasMaxRes = await new Promise((resolve) => {
        const probe = new Image()
        probe.onload = () => resolve(probe.naturalWidth > 120)
        probe.onerror = () => resolve(false)
        probe.src = `${maxResClean}?t=${bust}`
      })

      const finalThumb = hasMaxRes ? maxResClean : hqClean
      setThumbLoadError(false)
      setTransientPreview((prev) => ({ ...prev, thumb: '' }))
      setThumbCacheBust(bust)
      setForm((prev) => ({ ...prev, thumbnailUrl: finalThumb }))
      setUploadNotice(
        hasMaxRes
          ? 'Grabbed fresh YouTube thumbnail (maxresdefault).'
          : 'Grabbed fresh YouTube thumbnail (hqdefault fallback).'
      )
    } finally {
      setGrabbingYt(false)
    }
  }

  const handleConfirmNewCategory = () => {
    const trimmed = newCatInput.trim()
    if (!trimmed) return
    if (onAddCategory) {
      onAddCategory(discipline, trimmed)
    }
    setForm((prev) => ({ ...prev, category: trimmed }))
    setNewCatInput('')
    setAddingCategory(false)
  }

  const handleAddTag = (raw) => {
    const clean = raw.trim()
    if (!clean) return
    setForm((prev) => {
      const nextTags = prev.tags.includes(clean) ? prev.tags : [...prev.tags, clean]
      const nextBadges = prev.cardBadges.includes(clean)
        ? prev.cardBadges
        : [...prev.cardBadges, clean].slice(0, 3)
      return { ...prev, tags: nextTags, cardBadges: nextBadges }
    })
    setTagInput('')
  }

  const removeTag = (tag) => {
    setForm((prev) => ({
      ...prev,
      tags: prev.tags.filter((t) => t !== tag),
      cardBadges: prev.cardBadges.filter((b) => b !== tag),
    }))
  }

  const toggleTag = (tag) => {
    const matched = form.tags.find((t) => t.toLowerCase() === tag.toLowerCase())
    if (matched) {
      removeTag(matched)
    } else {
      handleAddTag(tag)
    }
  }

  const addBlock = (type) => {
    const block = {
      id: `blk-${Date.now()}`,
      type,
      title:
        type === 'text'
          ? 'Breakdown Note'
          : type === 'image'
            ? 'Still Frame'
            : 'Inline Clip',
      body: type === 'text' || type === 'image' ? '' : undefined,
      mediaUrl: type !== 'text' ? '' : undefined,
      caption: type !== 'text' ? '' : undefined,
      layout: type === 'image' ? 'single' : undefined,
      secondaryMediaUrl: type === 'image' ? '' : undefined,
      secondaryCaption: type === 'image' ? '' : undefined,
    }
    setForm((prev) => ({ ...prev, blocks: [...prev.blocks, block] }))
  }

  const updateBlock = (id, field, value) => {
    setForm((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) => (b.id === id ? { ...b, [field]: value } : b)),
    }))
  }

  const moveBlock = (index, dir) => {
    const target = index + dir
    if (target < 0 || target >= form.blocks.length) return
    const copy = [...form.blocks]
    ;[copy[index], copy[target]] = [copy[target], copy[index]]
    setForm((prev) => ({ ...prev, blocks: copy }))
  }

  const deleteBlock = (id) => {
    setForm((prev) => ({
      ...prev,
      blocks: prev.blocks.filter((b) => b.id !== id),
    }))
  }

  const submitProject = (overrideVisibility) => {
    const finalVisibility = overrideVisibility ?? form.visibility
    const fallbackTitle = finalVisibility === 'draft' ? 'Untitled Draft' : ''
    const cleanTitle = form.title.trim() || fallbackTitle
    if (!cleanTitle) {
      setUploadError('Please enter a project title before publishing.')
      return
    }

    const generatedSlug =
      form.slug.trim() ||
      cleanTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')

    const stripBlob = (u) => (u && u.startsWith('blob:') ? '' : u)

    const payload = {
      ...form,
      title: cleanTitle,
      slug: generatedSlug || `project-${Date.now()}`,
      thumbnailUrl: stripBlob(form.thumbnailUrl),
      videoUrl: stripBlob(form.videoUrl),
      blocks: (form.blocks || []).map((b) => ({
        ...b,
        mediaUrl: b.mediaUrl ? stripBlob(b.mediaUrl) : b.mediaUrl,
        secondaryMediaUrl: b.secondaryMediaUrl
          ? stripBlob(b.secondaryMediaUrl)
          : b.secondaryMediaUrl,
      })),
      visibility: finalVisibility,
      published: finalVisibility === 'published',
      cardBadges:
        form.cardBadges.length > 0 ? form.cardBadges.slice(0, 3) : form.tags.slice(0, 3),
    }

    try {
      sessionStorage.removeItem(draftKey)
      localStorage.removeItem(autosaveKey)
    } catch {
      // ignore
    }
    setIsDirty(false)
    onSave(discipline, payload, initialDiscipline)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const nextVis = form.visibility === 'draft' ? 'published' : form.visibility
    submitProject(nextVis)
  }

  const activeThumbUrl = transientPreview.thumb || form.thumbnailUrl
  const activeVideoUrl = transientPreview.video || form.videoUrl
  const embedInfo = getVideoEmbedInfo(activeVideoUrl)
  const previewDisciplinePath =
    DISCIPLINE_KEYS.find((d) => d.id === discipline)?.basePath || '/post-production'

  const categoryOptions = [...new Set([...availableCategories, ...(form.category ? [form.category] : [])])]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111114]/65 p-3 backdrop-blur-xs sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#111114]/20 bg-[#F5F2EB] text-[#111114] shadow-2xl">
        {/* Top Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#111114]/15 bg-[#FFFDF9]/90 px-6 py-4">
          <div>
            <p className="font-mono-label text-[11px] tracking-[0.2em] text-[#785308] uppercase">
              STUDIO UPLOADER // {isEditing ? 'EDIT PROJECT' : 'NEW PROJECT'}
            </p>
            <h2 className="font-editorial text-2xl font-medium text-[#111114]">
              {form.title || 'Untitled Studio Project'}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {lastAutoSavedAt && (
              <span className="hidden text-[11px] font-medium text-[#785308] sm:inline">
                Draft auto-saved {lastAutoSavedAt}
              </span>
            )}
            {form.slug && (
              <a
                href={`${previewDisciplinePath}/${form.slug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#111114]/15 bg-[#FFF6DD] px-3.5 py-1.5 text-xs font-medium text-[#111114] hover:bg-[#FFE7A0]"
              >
                <span>Preview Page</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            <button
              type="button"
              onClick={clearDraftAndClose}
              aria-label="Close editor"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#111114]/15 bg-[#FFF6DD] hover:bg-[#FFE7A0]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Two-Column Body */}
        <form
          onSubmit={handleSubmit}
          className="grid flex-1 grid-cols-1 gap-8 overflow-y-auto p-6 lg:grid-cols-12"
        >
          {/* Left Column: Details & Modular Blocks */}
          <div className="space-y-6 lg:col-span-7">
            {pendingSavedDraft && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#785308]/30 bg-[#FFF6DD] px-4 py-3 text-xs">
                <div>
                  <p className="font-semibold text-[#111114]">
                    Unfinished local draft found
                    {pendingSavedDraft.form?.title ? `: "${pendingSavedDraft.form.title}"` : ''}
                  </p>
                  <p className="text-[11px] text-[#52525B]">
                    Saved{' '}
                    {pendingSavedDraft.savedAt
                      ? new Date(pendingSavedDraft.savedAt).toLocaleString()
                      : 'recently'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResumeSavedDraft}
                    className="cursor-pointer rounded-full bg-[#FFE7A0] px-3.5 py-1.5 font-medium text-[#111114] hover:bg-[#FFECB5]"
                  >
                    Resume Saved Draft
                  </button>
                  <button
                    type="button"
                    onClick={handleDiscardSavedDraft}
                    className="cursor-pointer rounded-full border border-[#111114]/15 bg-white px-3 py-1.5 font-medium text-[#52525B] hover:text-[#111114]"
                  >
                    Start Fresh
                  </button>
                </div>
              </div>
            )}
            {uploadError && (
              <div
                role="alert"
                className="space-y-2 rounded-xl border border-[#991B1B]/30 bg-[#FEE2E2] px-4 py-3 text-xs font-medium text-[#991B1B]"
              >
                <p>{uploadError}</p>
                {bucketMissing && (
                  <pre className="overflow-x-auto rounded bg-white/80 p-2 font-mono text-[10px] text-[#111114]">
                    {`insert into storage.buckets (id, name, public) values ('studio-media', 'studio-media', true) on conflict (id) do update set public = true;`}
                  </pre>
                )}
              </div>
            )}
            {/* Discipline & Visibility */}
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#111114]/12 bg-[#FFFDF9]/80 p-4 sm:grid-cols-2">
              <div>
                <label className="font-mono-label block text-[11px] tracking-[0.16em] text-[#785308] uppercase">
                  Discipline
                </label>
                <select
                  value={discipline}
                  onChange={(e) => {
                    const nextDisc = e.target.value
                    setDiscipline(nextDisc)
                    const nextCats = taxonomies?.[nextDisc]?.categories || []
                    if (nextCats.length > 0 && !nextCats.includes(form.category)) {
                      setForm((prev) => ({ ...prev, category: nextCats[0] }))
                    }
                  }}
                  className="mt-1.5 w-full border-b border-[#111114]/20 bg-transparent py-1.5 text-sm font-medium focus:border-[#785308] focus:outline-none"
                >
                  {DISCIPLINE_KEYS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-mono-label block text-[11px] tracking-[0.16em] text-[#785308] uppercase">
                  Visibility
                </label>
                <select
                  value={form.visibility}
                  onChange={(e) => setForm((prev) => ({ ...prev, visibility: e.target.value }))}
                  className="mt-1.5 w-full border-b border-[#111114]/20 bg-transparent py-1.5 text-sm font-medium focus:border-[#785308] focus:outline-none"
                >
                  <option value="published">Published (Public)</option>
                  <option value="unlisted">Unlisted (Direct Link Only)</option>
                  <option value="draft">Draft (Hidden)</option>
                </select>
              </div>
            </div>

            {/* Title & Slug */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="font-mono-label block text-[11px] tracking-[0.16em] text-[#785308] uppercase">
                  Project Title *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="Enter project title"
                  className="mt-1.5 w-full border-b border-[#111114]/20 bg-transparent py-2 text-base font-medium focus:border-[#785308] focus:outline-none"
                />
              </div>

              <div>
                <label className="font-mono-label block text-[11px] tracking-[0.16em] text-[#785308] uppercase">
                  URL Slug
                </label>
                <input
                  type="text"
                  value={form.slug}
                  onChange={(e) => setForm((prev) => ({ ...prev, slug: e.target.value }))}
                  placeholder="auto-generated-from-title"
                  className="font-mono-label mt-1.5 w-full border-b border-[#111114]/20 bg-transparent py-2 text-xs text-[#3F3F46] focus:border-[#785308] focus:outline-none"
                />
              </div>
            </div>

            {/* Category Dropdown + Duration + Client + Year */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="col-span-2 sm:col-span-2">
                <label className="font-mono-label block text-[11px] tracking-[0.16em] text-[#785308] uppercase">
                  Category
                </label>
                {addingCategory ? (
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <input
                      type="text"
                      value={newCatInput}
                      onChange={(e) => setNewCatInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleConfirmNewCategory()
                        }
                      }}
                      placeholder="New category name..."
                      className="flex-1 border-b border-[#785308] bg-transparent py-1 text-sm focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={handleConfirmNewCategory}
                      className="cursor-pointer rounded-full bg-[#FFE7A0] px-2.5 py-1 text-[11px] font-medium"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddingCategory(false)}
                      className="cursor-pointer p-1 text-[#52525B]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <select
                    value={form.category}
                    onChange={(e) => {
                      if (e.target.value === '__new__') {
                        setAddingCategory(true)
                      } else {
                        setForm((prev) => ({ ...prev, category: e.target.value }))
                      }
                    }}
                    className="mt-1.5 w-full border-b border-[#111114]/20 bg-transparent py-1.5 text-sm font-medium focus:border-[#785308] focus:outline-none"
                  >
                    {categoryOptions.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="__new__">+ New Category...</option>
                  </select>
                )}
              </div>

              <div>
                <label className="font-mono-label block text-[11px] tracking-[0.16em] text-[#785308] uppercase">
                  Duration
                </label>
                <input
                  type="text"
                  value={form.duration}
                  onChange={(e) => {
                    durationManuallyEditedRef.current = true
                    setForm((prev) => ({ ...prev, duration: e.target.value }))
                  }}
                  placeholder="01:45"
                  className="font-mono-label mt-1.5 w-full border-b border-[#111114]/20 bg-transparent py-1.5 text-sm focus:border-[#785308] focus:outline-none"
                />
              </div>

              <div>
                <label className="font-mono-label block text-[11px] tracking-[0.16em] text-[#785308] uppercase">
                  Year / Client
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="text"
                    value={form.year}
                    onChange={(e) => setForm((prev) => ({ ...prev, year: e.target.value }))}
                    placeholder="2026"
                    className="font-mono-label w-14 border-b border-[#111114]/20 bg-transparent py-1.5 text-sm focus:border-[#785308] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={form.client}
                    onChange={(e) => setForm((prev) => ({ ...prev, client: e.target.value }))}
                    placeholder="Client"
                    className="min-w-0 flex-1 border-b border-[#111114]/20 bg-transparent py-1.5 text-sm focus:border-[#785308] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Video / Media Source & Thumbnail Manager */}
            <div className="space-y-4 rounded-xl border border-[#111114]/12 bg-[#FFFDF9]/80 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#111114]/10 bg-[#FFF6DD]/70 px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex cursor-pointer items-center gap-1.5 font-medium text-[#111114]">
                    <input
                      type="checkbox"
                      checked={autoOptimiseImages}
                      onChange={(e) => setAutoOptimiseImages(e.target.checked)}
                      className="accent-[#785308]"
                    />
                    <span>Auto Optimise Images</span>
                  </label>
                  <label
                    title="Optional browser H.264 MP4 compression; large videos may take longer"
                    className="flex cursor-pointer items-center gap-1.5 font-medium text-[#111114]"
                  >
                    <input
                      type="checkbox"
                      checked={autoOptimiseVideos}
                      onChange={(e) => setAutoOptimiseVideos(e.target.checked)}
                      className="accent-[#785308]"
                    />
                    <span>Auto Optimise Videos</span>
                  </label>
                </div>
                {optimiseStatus && (
                  <span className="text-[11px] font-medium text-[#785308]">
                    {optimiseStatus}
                  </span>
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="font-mono-label text-[11px] tracking-[0.16em] text-[#785308] uppercase">
                    Video Source (MP4 / YouTube / Vimeo)
                  </label>
                </div>
                <UploadDropzone
                  accept="video/*"
                  disabled={Boolean(uploadingTarget)}
                  uploading={uploadingTarget === 'video'}
                  label="Upload Video"
                  hint="Drag & drop MP4/WebM/MOV or click to browse"
                  onFileSelect={handleVideoFileUpload}
                  className="mt-2"
                />
                <input
                  type="text"
                  value={form.videoUrl}
                  onChange={(e) => {
                    setVideoLoadError(false)
                    setForm((prev) => ({ ...prev, videoUrl: e.target.value }))
                  }}
                  placeholder="https://youtube.com/watch?v=... or Supabase storage URL"
                  className="mt-2 w-full border-b border-[#111114]/20 bg-transparent py-1.5 text-sm focus:border-[#785308] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="font-mono-label text-[11px] tracking-[0.16em] text-[#785308] uppercase">
                    16:9 Thumbnail Image
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAutoGrabYouTubeThumb}
                      disabled={grabbingYt}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#111114]/15 bg-[#FFF6DD] px-2.5 py-1 text-[11px] font-medium hover:bg-[#FFECB5] disabled:opacity-50"
                    >
                      <Sparkles className="h-3 w-3 text-[#785308]" />
                      <span>{grabbingYt ? 'Grabbing...' : 'Grab YouTube'}</span>
                    </button>
                    {mediaAssets.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowMediaPicker((prev) => !prev)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#111114]/15 bg-[#FFF6DD] px-2.5 py-1 text-[11px] font-medium hover:bg-[#FFECB5]"
                      >
                        <ImageIcon className="h-3 w-3 text-[#785308]" />
                        <span>Media Library</span>
                      </button>
                    )}
                  </div>
                </div>
                <UploadDropzone
                  accept="image/*"
                  disabled={Boolean(uploadingTarget)}
                  uploading={uploadingTarget === 'thumb'}
                  label="Upload Thumbnail"
                  hint="Drag & drop 16:9 image or click to browse"
                  onFileSelect={handleThumbnailUpload}
                  className="mt-2"
                />
                <input
                  type="text"
                  value={form.thumbnailUrl}
                  onChange={(e) => {
                    setThumbLoadError(false)
                    setForm((prev) => ({ ...prev, thumbnailUrl: e.target.value }))
                  }}
                  placeholder="https://... or /images/thumb.webp"
                  className="mt-2 w-full border-b border-[#111114]/20 bg-transparent py-1.5 text-sm focus:border-[#785308] focus:outline-none"
                />

                {showMediaPicker && mediaAssets.length > 0 && (
                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-[#111114]/10 bg-[#FFF6DD] p-2">
                    {mediaAssets.map((asset) => (
                      <button
                        key={asset.id}
                        type="button"
                        onClick={() => {
                          setForm((prev) => ({ ...prev, thumbnailUrl: asset.url }))
                          setShowMediaPicker(false)
                        }}
                        className="cursor-pointer overflow-hidden rounded border border-[#111114]/15 text-left hover:border-[#785308]"
                      >
                        <img
                          src={asset.url}
                          alt={asset.name}
                          className="aspect-video w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {uploadNotice && (
                <p className="text-xs font-medium text-[#15803D]">{uploadNotice}</p>
              )}
              {uploadError && (
                <p role="alert" className="text-xs font-medium text-[#991B1B]">
                  {uploadError}
                </p>
              )}
            </div>

            {/* Tags */}
            <div>
              <label className="font-mono-label block text-[11px] tracking-[0.16em] text-[#785308] uppercase">
                Software / Tech Tags (First 3 show on Card)
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {form.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#FFECB5] px-3 py-1 text-xs font-medium text-[#111114]"
                  >
                    <span>{tag}</span>
                    <button
                      type="button"
                      onClick={() => removeTag(tag)}
                      className="cursor-pointer text-[#111114]/60 hover:text-[#991B1B]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault()
                      handleAddTag(tagInput)
                    }
                  }}
                  placeholder="Add tag + Enter..."
                  className="border-b border-[#111114]/20 bg-transparent py-1 text-xs focus:border-[#785308] focus:outline-none"
                />
              </div>

              {existingDisciplineTags.length > 0 && (
                <div className="mt-3 rounded-xl border border-[#111114]/10 bg-[#FFFDF9]/70 p-3">
                  <p className="font-mono-label text-[10px] tracking-[0.16em] text-[#785308] uppercase">
                    Existing Discipline Tags (Click to toggle)
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {existingDisciplineTags.map((tag) => {
                      const isSelected = form.tags.some(
                        (t) => t.toLowerCase() === tag.toLowerCase()
                      )
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleTag(tag)}
                          className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                            isSelected
                              ? 'border-[#785308]/45 bg-[#FFE7A0] font-medium text-[#111114]'
                              : 'border-[#111114]/15 bg-white text-[#52525B] hover:bg-[#FFF6DD] hover:text-[#111114]'
                          }`}
                        >
                          {isSelected ? `✓ ${tag}` : `+ ${tag}`}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Summary & Description */}
            <div>
              <label className="font-mono-label block text-[11px] tracking-[0.16em] text-[#785308] uppercase">
                Card Summary (Shown in Grid)
              </label>
              <input
                type="text"
                value={form.summary}
                onChange={(e) => setForm((prev) => ({ ...prev, summary: e.target.value }))}
                placeholder="Concise 1–2 line summary..."
                className="mt-1.5 w-full border-b border-[#111114]/20 bg-transparent py-2 text-sm focus:border-[#785308] focus:outline-none"
              />
            </div>

            <div>
              <label className="font-mono-label block text-[11px] tracking-[0.16em] text-[#785308] uppercase">
                Full Project Description
              </label>
              <textarea
                rows={4}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Full technical breakdown and creative direction..."
                className="mt-1.5 w-full resize-y border-b border-[#111114]/20 bg-transparent py-2 text-sm leading-relaxed focus:border-[#785308] focus:outline-none"
              />
            </div>

            {/* Modular Case-Study Blocks */}
            <div className="rounded-xl border border-[#111114]/12 bg-[#FFFDF9]/80 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-label text-[11px] tracking-[0.16em] text-[#785308] uppercase">
                  Case-Study Breakdown Blocks
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => addBlock('text')}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#FFF6DD] px-2.5 py-1 text-[11px] font-medium hover:bg-[#FFE7A0]"
                  >
                    <Plus className="h-3 w-3" /> Text
                  </button>
                  <button
                    type="button"
                    onClick={() => addBlock('image')}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#FFF6DD] px-2.5 py-1 text-[11px] font-medium hover:bg-[#FFE7A0]"
                  >
                    <Plus className="h-3 w-3" /> Image
                  </button>
                  <button
                    type="button"
                    onClick={() => addBlock('video')}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#FFF6DD] px-2.5 py-1 text-[11px] font-medium hover:bg-[#FFE7A0]"
                  >
                    <Plus className="h-3 w-3" /> Clip
                  </button>
                </div>
              </div>

              {form.blocks.length > 0 && (
                <div className="mt-4 space-y-4">
                  {form.blocks.map((blk, idx) => (
                    <div
                      key={blk.id}
                      className="space-y-2.5 rounded-lg border border-[#111114]/12 bg-[#FFF6DD] p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-label text-[10px] tracking-[0.14em] text-[#785308] uppercase">
                          {blk.type === 'video' ? 'CLIP BLOCK' : `${blk.type.toUpperCase()} BLOCK`}
                        </span>
                        <div className="flex flex-wrap items-center gap-1">
                          {blk.type !== 'text' && (blk.type !== 'image' || (blk.layout || 'single') !== 'two-column') && (
                            <UploadDropzone
                              compact
                              accept={blk.type === 'image' ? 'image/*' : 'video/*'}
                              disabled={Boolean(uploadingTarget)}
                              uploading={uploadingTarget === blk.id}
                              label={blk.type === 'image' ? 'Drop / Upload Image' : 'Drop / Upload Clip'}
                              onFileSelect={(file) => handleBlockMediaUpload(file, blk.id, blk.type)}
                              className="mr-1"
                            />
                          )}
                          {blk.type === 'image' && (blk.layout || 'single') !== 'two-column' && (
                            <button
                              type="button"
                              onClick={() => {
                                setBlockLibraryTarget({ blockId: blk.id, field: 'mediaUrl' })
                                setBlockLibrarySearch('')
                                loadBlockLibraryImages()
                              }}
                              className="mr-1 inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#111114]/15 bg-[#FFFDF9] px-2.5 py-1 text-[11px] font-medium text-[#785308] transition-colors hover:bg-[#FFECB5]"
                            >
                              <ImageIcon className="h-3 w-3" />
                              <span>Choose from Library</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => moveBlock(idx, -1)}
                            disabled={idx === 0}
                            className="cursor-pointer rounded p-1 disabled:opacity-30"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveBlock(idx, 1)}
                            disabled={idx === form.blocks.length - 1}
                            className="cursor-pointer rounded p-1 disabled:opacity-30"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteBlock(blk.id)}
                            className="cursor-pointer rounded p-1 text-[#991B1B]"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <input
                        type="text"
                        value={blk.title || ''}
                        onChange={(e) => updateBlock(blk.id, 'title', e.target.value)}
                        placeholder="Block heading..."
                        className="w-full border-b border-[#111114]/15 bg-transparent py-1 text-xs font-semibold focus:outline-none"
                      />

                      {blk.type === 'text' ? (
                        <RichTextEditor
                          value={blk.body || ''}
                          onChange={(html) => updateBlock(blk.id, 'body', html)}
                          placeholder="Write formatted breakdown notes..."
                        />
                      ) : blk.type === 'image' ? (
                        <>
                          {/* Layout Mode Selector */}
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <span className="font-mono-label mr-1 text-[10px] tracking-[0.12em] text-[#52525B] uppercase">
                              Layout:
                            </span>
                            {[
                              { id: 'single', label: 'Single' },
                              { id: 'two-column', label: '2-Column' },
                              { id: 'text-left-image-right', label: 'Text + Image' },
                              { id: 'image-left-caption-right', label: 'Image + Note' },
                            ].map((opt) => {
                              const active = (blk.layout || 'single') === opt.id
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => updateBlock(blk.id, 'layout', opt.id)}
                                  className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                                    active
                                      ? 'bg-[#FFE7A0] text-[#111114] shadow-xs'
                                      : 'border border-[#111114]/15 bg-[#FFFDF9] text-[#52525B] hover:text-[#111114]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              )
                            })}
                          </div>

                          {(blk.layout || 'single') === 'two-column' ? (
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              {[
                                {
                                  field: 'mediaUrl',
                                  captionField: 'caption',
                                  previewKey: blk.id,
                                  label: 'Image 1',
                                },
                                {
                                  field: 'secondaryMediaUrl',
                                  captionField: 'secondaryCaption',
                                  previewKey: `${blk.id}:secondary`,
                                  label: 'Image 2',
                                },
                              ].map((slot) => {
                                const src = transientBlockPreviews[slot.previewKey] || blk[slot.field]
                                return (
                                  <div
                                    key={slot.field}
                                    className="space-y-2 rounded-lg border border-[#111114]/10 bg-[#FFFDF9]/75 p-2.5"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-1">
                                      <span className="font-mono-label text-[10px] tracking-[0.12em] text-[#785308] uppercase">
                                        {slot.label}
                                      </span>
                                      <div className="flex flex-wrap items-center gap-1">
                                        <UploadDropzone
                                          compact
                                          accept="image/*"
                                          disabled={Boolean(uploadingTarget)}
                                          uploading={uploadingTarget === slot.previewKey}
                                          label="Upload"
                                          onFileSelect={(file) =>
                                            handleBlockMediaUpload(file, blk.id, 'image', slot.field)
                                          }
                                        />
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setBlockLibraryTarget({
                                              blockId: blk.id,
                                              field: slot.field,
                                            })
                                            setBlockLibrarySearch('')
                                            loadBlockLibraryImages()
                                          }}
                                          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#111114]/15 bg-white px-2 py-0.5 text-[10px] font-medium text-[#785308] hover:bg-[#FFECB5]"
                                        >
                                          <ImageIcon className="h-2.5 w-2.5" />
                                          <span>Library</span>
                                        </button>
                                      </div>
                                    </div>
                                    {src && (
                                      <div className="aspect-video w-full overflow-hidden rounded border border-[#111114]/15 bg-transparent">
                                        <img
                                          key={src}
                                          src={src}
                                          alt={blk.title || slot.label}
                                          onError={(e) => {
                                            if (e.currentTarget.parentElement) {
                                              e.currentTarget.parentElement.style.display = 'none'
                                            }
                                          }}
                                          className="h-full w-full object-contain"
                                        />
                                      </div>
                                    )}
                                    <input
                                      type="text"
                                      value={blk[slot.field] || ''}
                                      onChange={(e) =>
                                        updateBlock(blk.id, slot.field, e.target.value)
                                      }
                                      placeholder={`${slot.label} URL...`}
                                      className="w-full border-b border-[#111114]/15 bg-transparent py-1 text-xs focus:outline-none"
                                    />
                                    <input
                                      type="text"
                                      value={blk[slot.captionField] || ''}
                                      onChange={(e) =>
                                        updateBlock(blk.id, slot.captionField, e.target.value)
                                      }
                                      placeholder={`${slot.label} caption...`}
                                      className="w-full border-b border-[#111114]/15 bg-transparent py-1 text-xs focus:outline-none"
                                    />
                                  </div>
                                )
                              })}
                            </div>
                          ) : (
                            <>
                              {(blk.layout || 'single') === 'text-left-image-right' && (
                                <RichTextEditor
                                  value={blk.body || ''}
                                  onChange={(html) => updateBlock(blk.id, 'body', html)}
                                  placeholder="Write left-column breakdown text..."
                                />
                              )}
                              {(transientBlockPreviews[blk.id] || blk.mediaUrl) && (
                                <div className="aspect-video w-full overflow-hidden rounded border border-[#111114]/15 bg-transparent">
                                  <img
                                    key={transientBlockPreviews[blk.id] || blk.mediaUrl}
                                    src={transientBlockPreviews[blk.id] || blk.mediaUrl}
                                    alt={blk.title || ''}
                                    onError={(e) => {
                                      if (e.currentTarget.parentElement) {
                                        e.currentTarget.parentElement.style.display = 'none'
                                      }
                                    }}
                                    className="h-full w-full object-contain"
                                  />
                                </div>
                              )}
                              <input
                                type="text"
                                value={blk.mediaUrl || ''}
                                onChange={(e) => updateBlock(blk.id, 'mediaUrl', e.target.value)}
                                placeholder="Media URL..."
                                className="w-full border-b border-[#111114]/15 bg-transparent py-1 text-xs focus:outline-none"
                              />
                              <input
                                type="text"
                                value={blk.caption || ''}
                                onChange={(e) => updateBlock(blk.id, 'caption', e.target.value)}
                                placeholder={
                                  (blk.layout || 'single') === 'image-left-caption-right'
                                    ? 'Right-column note / caption...'
                                    : 'Caption...'
                                }
                                className="w-full border-b border-[#111114]/15 bg-transparent py-1 text-xs focus:outline-none"
                              />
                            </>
                          )}
                        </>
                      ) : (
                        <>
                          {(transientBlockPreviews[blk.id] || blk.mediaUrl) && (
                            <div className="aspect-video w-full overflow-hidden rounded border border-[#111114]/15 bg-[#141418]">
                              {blk.type === 'image' ? (
                                <img
                                  key={transientBlockPreviews[blk.id] || blk.mediaUrl}
                                  src={transientBlockPreviews[blk.id] || blk.mediaUrl}
                                  alt={blk.title || ''}
                                  onError={(e) => {
                                    if (e.currentTarget.parentElement) {
                                      e.currentTarget.parentElement.style.display = 'none'
                                    }
                                  }}
                                  className="h-full w-full object-cover"
                                />
                              ) : (() => {
                                const clipSrc = transientBlockPreviews[blk.id] || blk.mediaUrl
                                const ytId = extractYouTubeId(clipSrc)
                                if (ytId) {
                                  return (
                                    <iframe
                                      key={ytId}
                                      src={`https://www.youtube.com/embed/${ytId}?rel=0`}
                                      title={blk.title || 'Clip preview'}
                                      allow="autoplay; encrypted-media; picture-in-picture"
                                      allowFullScreen
                                      className="h-full w-full border-0"
                                    />
                                  )
                                }
                                return (
                                  <video
                                    key={clipSrc}
                                    src={clipSrc}
                                    controls
                                    preload="metadata"
                                    playsInline
                                    className="h-full w-full object-contain"
                                  />
                                )
                              })()}
                            </div>
                          )}
                          <input
                            type="text"
                            value={blk.mediaUrl || ''}
                            onChange={(e) => updateBlock(blk.id, 'mediaUrl', e.target.value)}
                            placeholder="Media URL..."
                            className="w-full border-b border-[#111114]/15 bg-transparent py-1 text-xs focus:outline-none"
                          />
                          <input
                            type="text"
                            value={blk.caption || ''}
                            onChange={(e) => updateBlock(blk.id, 'caption', e.target.value)}
                            placeholder="Caption..."
                            className="w-full border-b border-[#111114]/15 bg-transparent py-1 text-xs focus:outline-none"
                          />
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Live Card & Player Preview */}
          <div className="space-y-6 lg:col-span-5">
            <div className="sticky top-0 space-y-6 rounded-2xl border border-[#111114]/15 bg-[#FFFDF9]/90 p-5">
              <div>
                <p className="font-mono-label text-[11px] tracking-[0.18em] text-[#785308] uppercase">
                  Live Grid Card Preview
                </p>

                <div className="mt-3">
                  <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-[#141418] shadow-sm">
                    {activeThumbUrl && !thumbLoadError ? (() => {
                      const previewSrc =
                        thumbCacheBust && /^https?:\/\//i.test(activeThumbUrl)
                          ? `${activeThumbUrl}${activeThumbUrl.includes('?') ? '&' : '?'}t=${thumbCacheBust}`
                          : activeThumbUrl
                      return (
                        <img
                          key={previewSrc}
                          src={previewSrc}
                          alt={form.title}
                          onError={() => setThumbLoadError(true)}
                          className="h-full w-full object-cover"
                        />
                      )
                    })() : (
                      <div
                        className="flex h-full w-full items-center justify-center"
                        style={{
                          backgroundImage:
                            'radial-gradient(circle at 72% 35%, rgba(255, 231, 160, 0.1), transparent 56%), linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
                          backgroundSize: '100% 100%, 36px 36px, 36px 36px',
                        }}
                      >
                        {thumbLoadError && (
                          <span className="font-mono-label rounded bg-black/70 px-2.5 py-1 text-[10px] text-[#FFE7A0]">
                            Thumbnail unreachable (check bucket public access)
                          </span>
                        )}
                      </div>
                    )}
                    <span className="font-mono-label absolute right-3 bottom-3 rounded bg-[#111114]/80 px-2 py-0.5 text-[11px] font-medium text-[#F5F2EB]">
                      {form.duration || '01:00'}
                    </span>
                  </div>

                  <h3 className="mt-3 text-base font-semibold tracking-[0.03em] text-[#111114] uppercase">
                    {form.title || 'Project Title'}
                  </h3>
                  <p className="mt-1 text-xs">
                    <span className="font-medium text-[#A67C2E] uppercase">
                      {form.category || 'Category'}
                    </span>
                    {form.tags.length > 0 && (
                      <>
                        <span className="mx-1.5 text-[#111114]/35">•</span>
                        <span className="text-[#6E3B2E]">
                          {form.tags.slice(0, 3).join(', ')}
                        </span>
                      </>
                    )}
                  </p>
                  <div className="my-2 border-b border-[#111114]/15" />
                  <p className="text-xs leading-relaxed text-[#3F3F46]">
                    {form.summary || 'Your concise project summary will appear here.'}
                  </p>
                </div>
              </div>

              {/* Player Preview */}
              <div className="border-t border-[#111114]/10 pt-4">
                <p className="font-mono-label mb-2 text-[11px] tracking-[0.18em] text-[#785308] uppercase">
                  Player Preview
                </p>
                <div className="aspect-video w-full overflow-hidden rounded-lg bg-[#141418]">
                  {embedInfo.kind === 'iframe' ? (
                    <iframe
                      key={embedInfo.src}
                      src={embedInfo.src}
                      title="Video preview"
                      className="h-full w-full border-0"
                      allowFullScreen
                    />
                  ) : embedInfo.kind === 'video' && !videoLoadError ? (
                    <video
                      key={embedInfo.src}
                      src={embedInfo.src}
                      controls
                      preload="metadata"
                      playsInline
                      onError={() => setVideoLoadError(true)}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center text-[#F5F2EB]/60">
                      <Play className="h-5 w-5 text-[#FFE7A0]" />
                      <span className="font-mono-label text-[10px] tracking-[0.16em] uppercase">
                        {videoLoadError
                          ? 'Video failed to load (verify public bucket or URL)'
                          : 'No Video Attached'}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Featured Toggle (2-Slot Limit) & Save */}
              <div className="space-y-4 border-t border-[#111114]/10 pt-4">
                <div>
                  <label
                    title={
                      featuredLimitReached
                        ? 'Max 2 featured projects per section — uncheck one first'
                        : undefined
                    }
                    className={`flex items-center justify-between text-sm font-medium ${
                      featuredLimitReached ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                    }`}
                  >
                    <span>
                      Featured on Home{' '}
                      <span className="font-mono-label text-xs text-[#785308]">
                        ({totalFeaturedInDiscipline}/2 slots used)
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      disabled={featuredLimitReached}
                      checked={form.featured}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, featured: e.target.checked }))
                      }
                    />
                  </label>
                  {featuredLimitReached && (
                    <p className="mt-1 text-[11px] font-medium text-[#991B1B]">
                      Max 2 featured projects per section — uncheck one first.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={Boolean(uploadingTarget)}
                    className="flex-1 cursor-pointer rounded-full bg-[#FFE7A0] px-5 py-2.5 text-sm font-medium text-[#111114] shadow-[0_4px_14px_rgba(217,165,58,0.28)] hover:bg-[#FFECB5] disabled:opacity-50"
                  >
                    {isEditing && form.visibility !== 'draft' ? 'Save Changes' : 'Publish Project'}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(uploadingTarget)}
                    onClick={() => submitProject('draft')}
                    className="cursor-pointer rounded-full border border-[#785308]/35 bg-[#FFFDF9] px-4 py-2.5 text-sm font-medium text-[#785308] hover:bg-[#FFF6DD] disabled:opacity-50"
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    onClick={clearDraftAndClose}
                    className="cursor-pointer rounded-full border border-[#111114]/15 bg-[#FFF6DD] px-4 py-2.5 text-sm font-medium hover:bg-[#FFECB5]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>

      {/* Image Block Library Picker Modal */}
      {blockLibraryTarget && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#111114]/65 p-4 backdrop-blur-xs"
          onClick={() => setBlockLibraryTarget(null)}
        >
          <div
            className="flex max-h-[82vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#111114]/15 bg-[#FFFDF9] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#111114]/10 bg-[#FFF6DD] px-5 py-3.5">
              <div>
                <p className="font-mono-label text-[10px] tracking-[0.16em] text-[#785308] uppercase">
                  studio-media
                </p>
                <h3 className="font-editorial text-lg font-medium text-[#111114]">
                  Choose Image from Library
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadBlockLibraryImages()}
                  disabled={loadingBlockLibrary}
                  className="cursor-pointer rounded-full border border-[#111114]/15 bg-white px-3 py-1 text-xs font-medium text-[#785308] hover:bg-[#FFE7A0]/50 disabled:opacity-50"
                >
                  {loadingBlockLibrary ? 'Loading...' : 'Refresh'}
                </button>
                <button
                  type="button"
                  onClick={() => setBlockLibraryTarget(null)}
                  className="cursor-pointer rounded-full border border-[#111114]/15 bg-white p-1.5 text-[#111114] hover:bg-[#FFE7A0]/50"
                  aria-label="Close library picker"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="border-b border-[#111114]/10 px-5 py-3">
              <div className="flex items-center gap-2 rounded-xl border border-[#111114]/15 bg-white px-3 py-2">
                <Search className="h-3.5 w-3.5 text-[#52525B]" />
                <input
                  type="text"
                  value={blockLibrarySearch}
                  onChange={(e) => setBlockLibrarySearch(e.target.value)}
                  placeholder="Search by filename or folder (e.g., blocks, hero, og-images)..."
                  className="w-full bg-transparent text-xs text-[#111114] placeholder:text-[#52525B]/70 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {loadingBlockLibrary && blockLibraryAssets.length === 0 ? (
                <p className="py-10 text-center text-xs text-[#52525B]">
                  Loading images from studio-media...
                </p>
              ) : (() => {
                const q = blockLibrarySearch.trim().toLowerCase()
                const filtered = q
                  ? blockLibraryAssets.filter(
                      (item) =>
                        (item.path || '').toLowerCase().includes(q) ||
                        (item.name || '').toLowerCase().includes(q)
                    )
                  : blockLibraryAssets

                if (filtered.length === 0) {
                  return (
                    <p className="py-10 text-center text-xs text-[#52525B]">
                      {q
                        ? 'No matching images found in studio-media.'
                        : 'No images found in studio-media yet.'}
                    </p>
                  )
                }

                return (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {filtered.map((item) => (
                      <button
                        key={item.url}
                        type="button"
                        onClick={() => {
                          const { blockId, field } = blockLibraryTarget
                          const previewKey =
                            field === 'secondaryMediaUrl' ? `${blockId}:secondary` : blockId
                          setTransientBlockPreviews((prev) => {
                            if (!prev[previewKey]) return prev
                            const next = { ...prev }
                            delete next[previewKey]
                            return next
                          })
                          updateBlock(blockId, field, item.url)
                          setUploadNotice(`Selected "${item.name}" from Media Library.`)
                          setBlockLibraryTarget(null)
                        }}
                        className="group cursor-pointer overflow-hidden rounded-xl border border-[#111114]/12 bg-[#FFF6DD] text-left transition-all hover:border-[#785308] hover:ring-2 hover:ring-[#FFE7A0]"
                      >
                        <div className="aspect-video w-full overflow-hidden bg-[#141418]">
                          <img
                            src={item.url}
                            alt={item.name}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                          />
                        </div>
                        <div className="px-2.5 py-2">
                          <p className="truncate text-xs font-medium text-[#111114]" title={item.path}>
                            {item.name}
                          </p>
                          <p className="truncate font-mono-label text-[10px] text-[#52525B]">
                            {item.path}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
