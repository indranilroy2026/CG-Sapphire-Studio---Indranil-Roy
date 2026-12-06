import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  Cpu,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Film,
  Folder,
  Globe,
  Home as HomeIcon,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Menu,
  Palette,
  Plus,
  Save,
  Search,
  Shield,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react'
import AdminAuthGate from '../components/AdminAuthGate'
import AdminProjectEditor from '../components/AdminProjectEditor'
import UploadDropzone from '../components/UploadDropzone'
import {
  getContactConfig,
  mergeContactConfig,
  saveContactConfig,
  SOCIALS_DEFAULTS_VERSION,
} from '../data/contactConfig'
import { getCvDocuments, saveCvDocuments } from '../data/cvDocuments'
import {
  deleteProjectInSupabase,
  DISCIPLINE_KEYS,
  fetchPortfolioFromSupabase,
  getPortfolioMap,
  savePortfolioMap,
  upsertDisciplineProjectsInSupabase,
  upsertProjectInSupabase,
} from '../data/portfolioStore'
import {
  applyFavicon,
  getSiteSettings,
  saveSiteSettings,
} from '../data/siteSettingsStore'
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient'
import { optimizeMediaForUpload, sanitizeStorageFilename } from '../lib/mediaUtils'
import {
  DEFAULT_OG_IMAGE_URL,
  DEFAULT_OG_TITLE,
  normalizeOgImageUrl,
  normalizeOgTitle,
  resolveCrawlerOgImageUrl,
  resolveOgImageUrl,
  resolveOgTitle,
  useEffectSettings,
} from '../utils/effectSettings'

const SIDEBAR_GROUPS = [
  {
    title: 'Core Management',
    items: [
      { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
      { id: 'identity', label: 'Site Identity', Icon: Palette },
      { id: 'seo', label: 'SEO & Meta', Icon: Search },
    ],
  },
  {
    title: 'Content & Publishing',
    items: [
      { id: 'home', label: 'Home Page Editor', Icon: HomeIcon },
      { id: 'drafts', label: 'Drafts', Icon: FileText },
      { id: 'post-production', label: 'Post Production', Icon: Film },
      { id: 'production', label: 'Production', Icon: Video },
      { id: 'electronics', label: 'Electronics', Icon: Cpu },
      { id: 'web-dev', label: 'Web Dev', Icon: Globe },
    ],
  },
  {
    title: 'Assets & Communications',
    items: [
      { id: 'media', label: 'Media Library', Icon: ImageIcon },
      { id: 'cv', label: 'CV / Documents', Icon: FileText },
      { id: 'inquiries', label: 'Inquiries', Icon: Mail },
      { id: 'contact', label: 'Availability & Contact', Icon: Mail },
      { id: 'security', label: 'Account & Security', Icon: Shield },
    ],
  },
]

const PREVIEW_ROUTES = [
  { label: 'Home Page', path: '/' },
  { label: 'Post Production', path: '/post-production' },
  { label: 'Production', path: '/production' },
  { label: 'Electronics', path: '/electronics' },
  { label: 'Web Dev', path: '/web-development' },
  { label: 'Contact', path: '/contact' },
]

const VALID_TAB_IDS = new Set(SIDEBAR_GROUPS.flatMap((g) => g.items.map((i) => i.id)))

const PUBLIC_LIBRARY_IMAGES = [
  { label: 'Hero Portrait (Desktop)', url: '/images/hero-desktop.webp' },
  { label: 'Hero Portrait (Mobile)', url: '/images/hero-mobile.webp' },
  { label: 'Hero Portrait (PNG)', url: '/images/hero.png' },
  { label: 'Hero Artwork', url: '/images/hero-artwork.png' },
  { label: 'Hero Background (Desktop)', url: '/images/hero-bg-desktop.webp' },
  { label: 'Hero Background (Mobile)', url: '/images/hero-bg-mobile.webp' },
  { label: 'Hero Background (PNG)', url: '/images/hero-bg.png' },
]

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB'
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

async function optimizeOgImageFile(file) {
  if (!file || !file.type?.startsWith('image/')) {
    throw new Error('Please choose a valid image file (PNG, JPG, WebP, etc.).')
  }
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Could not decode the selected image file.'))
      el.src = objectUrl
    })
    const origW = img.naturalWidth || img.width || 1200
    const origH = img.naturalHeight || img.height || 630
    const scale = Math.min(1, 1200 / origW, 630 / origH)
    const targetW = Math.max(1, Math.round(origW * scale))
    const targetH = Math.max(1, Math.round(origH * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D context is unavailable.')
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, targetW, targetH)

    let format = 'webp'
    let dataUrl = canvas.toDataURL('image/webp', 0.82)
    if (!dataUrl.startsWith('data:image/webp')) {
      format = 'jpeg'
      dataUrl = canvas.toDataURL('image/jpeg', 0.82)
    }

    const base64Part = dataUrl.split(',')[1] || ''
    const optimizedBytes = Math.round((base64Part.length * 3) / 4)
    const mimeType = format === 'webp' ? 'image/webp' : 'image/jpeg'
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, mimeType, 0.82))
    return {
      dataUrl,
      blob,
      mimeType,
      width: targetW,
      height: targetH,
      origW,
      origH,
      originalBytes: file.size || 0,
      optimizedBytes,
      format,
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

function AdminWorkspace({ user, onSignOut }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('tab')
  const activeNav = rawTab && VALID_TAB_IDS.has(rawTab) ? rawTab : 'overview'
  const editParam = searchParams.get('edit')

  const setActiveNav = (nextTab) => {
    setSearchParams({ tab: nextTab }, { replace: true })
  }

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [syncError, setSyncError] = useState('')
  const [previewMenuOpen, setPreviewMenuOpen] = useState(false)
  const [splitPreviewPath, setSplitPreviewPath] = useState(null)

  // Stores
  const [siteSettings, setSiteSettings] = useState(() => getSiteSettings())
  const [effectSettings, updateEffectSettings] = useEffectSettings()
  const [ogTitleInput, setOgTitleInput] = useState(
    () => effectSettings.ogTitle || DEFAULT_OG_TITLE
  )
  const [ogImageInput, setOgImageInput] = useState(() => effectSettings.ogImageUrl || '')
  const [ogImageError, setOgImageError] = useState('')
  const [ogPreviewFailed, setOgPreviewFailed] = useState(false)
  const [ogDragActive, setOgDragActive] = useState(false)
  const [ogOptimizing, setOgOptimizing] = useState(false)
  const [ogOptimizeNote, setOgOptimizeNote] = useState('')
  const [ogLibraryOpen, setOgLibraryOpen] = useState(false)
  const [ogLibraryAssets, setOgLibraryAssets] = useState([])
  const [loadingOgLibrary, setLoadingOgLibrary] = useState(false)
  const [ogUploadedImages, setOgUploadedImages] = useState([])
  const ogFileInputRef = useRef(null)

  const loadAllOgLibraryAssets = async () => {
    if (!isSupabaseConfigured || !supabase) return
    setLoadingOgLibrary(true)
    try {
      const collected = []
      const walkFolder = async (folderPath, depth = 0) => {
        const { data, error } = await supabase.storage
          .from('studio-media')
          .list(folderPath, {
            limit: 100,
            sortBy: { column: 'created_at', order: 'desc' },
          })
        if (error || !Array.isArray(data)) return

        const subFolders = []
        for (const item of data) {
          if (!item.name || item.name === '.emptyFolderPlaceholder') continue
          const isFolder = item.id === null || !item.metadata || item.name.endsWith('/')
          const cleanName = item.name.replace(/\/+$/, '')
          const fullPath = folderPath ? `${folderPath}/${cleanName}` : cleanName

          if (isFolder) {
            if (depth < 2) subFolders.push(fullPath)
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
              if (urlData?.publicUrl) {
                collected.push({
                  label: fullPath,
                  url: urlData.publicUrl,
                })
              }
            }
          }
        }

        if (subFolders.length > 0) {
          await Promise.all(subFolders.map((sub) => walkFolder(sub, depth + 1)))
        }
      }

      await walkFolder('', 0)
      setOgLibraryAssets(collected)
    } finally {
      setLoadingOgLibrary(false)
    }
  }

  useEffect(() => {
    if (activeNav === 'home' && isSupabaseConfigured && ogLibraryAssets.length === 0) {
      loadAllOgLibraryAssets()
    }
  }, [activeNav])

  const handleOgFileSelect = async (file) => {
    if (!file) return
    setOgImageError('')
    setOgPreviewFailed(false)
    setOgOptimizing(true)
    try {
      const result = await optimizeOgImageFile(file)
      let finalUrl = result.dataUrl
      let uploadedPublic = false
      let uploadWarning = ''

      if (isSupabaseConfigured && supabase && result.blob) {
        const storagePath = `og-images/og-${Date.now()}.${result.format}`
        const { error: uploadErr } = await supabase.storage
          .from('studio-media')
          .upload(storagePath, result.blob, {
            contentType: result.mimeType,
            upsert: true,
          })
        if (!uploadErr) {
          const { data: pub } = supabase.storage.from('studio-media').getPublicUrl(storagePath)
          if (pub?.publicUrl) {
            finalUrl = normalizeOgImageUrl(pub.publicUrl) || pub.publicUrl
            uploadedPublic = true
          }
        } else {
          uploadWarning = uploadErr.message || 'Storage upload failed'
        }
      }

      setOgImageInput(finalUrl)
      updateEffectSettings({ ogImageUrl: finalUrl })
      const uploadedEntry = {
        label: file.name || (uploadedPublic ? 'Uploaded OG Image' : 'Optimized OG Image'),
        url: finalUrl,
      }
      setOgUploadedImages((prev) => [
        uploadedEntry,
        ...prev.filter((item) => item.url !== finalUrl),
      ])
      if (uploadedPublic) {
        setOgLibraryAssets((prev) => [
          uploadedEntry,
          ...prev.filter((item) => item.url !== finalUrl),
        ])
      }
      setOgOptimizeNote(
        `Optimized ${result.origW}×${result.origH} (${formatBytes(result.originalBytes)}) → ${result.width}×${result.height} ${result.format.toUpperCase()} (${formatBytes(result.optimizedBytes)})${
          uploadedPublic
            ? ' · Uploaded to public URL'
            : uploadWarning
              ? ` · Local preview only (${uploadWarning})`
              : ' · Local preview only'
        }`
      )
      flashStatus(
        uploadedPublic
          ? 'Open Graph image optimized and uploaded to a public URL.'
          : 'Open Graph image optimized for local preview.'
      )
    } catch (err) {
      setOgImageError(err?.message || 'Could not optimize the selected image.')
    } finally {
      setOgOptimizing(false)
      if (ogFileInputRef.current) ogFileInputRef.current.value = ''
    }
  }
  const [contactForm, setContactForm] = useState(() => getContactConfig())
  const [cvDocs, setCvDocs] = useState(() => getCvDocuments())
  const [portfolioMap, setPortfolioMap] = useState(() => getPortfolioMap())

  // Derive open editor from ?tab=...&edit=... (persists across refresh & Supabase hydration)
  const editorState = useMemo(() => {
    if (!editParam) return null
    if (editParam === 'new') {
      const targetDisc = DISCIPLINE_KEYS.some((d) => d.id === activeNav)
        ? activeNav
        : 'post-production'
      return { discipline: targetDisc, project: null }
    }

    const activeList = portfolioMap[activeNav] || []
    const directMatch = activeList.find((p) => p.id === editParam)
    if (directMatch) return { discipline: activeNav, project: directMatch }

    for (const d of DISCIPLINE_KEYS) {
      const found = (portfolioMap[d.id] || []).find((p) => p.id === editParam)
      if (found) return { discipline: d.id, project: found }
    }
    return null
  }, [editParam, activeNav, portfolioMap])

  const openEditor = (discipline, project) => {
    setSearchParams(
      { tab: discipline, edit: project ? project.id : 'new' },
      { replace: true }
    )
  }

  const closeEditor = () => {
    setSearchParams({ tab: activeNav }, { replace: true })
  }

  // Media Library State
  const [mediaFolder, setMediaFolder] = useState('')
  const [mediaFolders, setMediaFolders] = useState([])
  const [mediaAssets, setMediaAssets] = useState([])
  const [loadingMedia, setLoadingMedia] = useState(false)
  const [mediaError, setMediaError] = useState('')
  const [mediaWarning, setMediaWarning] = useState('')
  const [confirmDeletePath, setConfirmDeletePath] = useState('')
  const [deletingMediaPath, setDeletingMediaPath] = useState('')
  const [renamingMediaPath, setRenamingMediaPath] = useState('')
  const [renameDraft, setRenameDraft] = useState('')
  const [savingRenamePath, setSavingRenamePath] = useState('')
  const [mediaViewMode, setMediaViewMode] = useState('folders') // 'folders' | 'all'
  const [allMediaAssets, setAllMediaAssets] = useState([])
  const [loadingAllMedia, setLoadingAllMedia] = useState(false)
  const [showDuplicatesOnly, setShowDuplicatesOnly] = useState(false)
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const [autoOptimiseImages, setAutoOptimiseImages] = useState(true)
  const [autoOptimiseVideos, setAutoOptimiseVideos] = useState(false)
  const [optimiseStatus, setOptimiseStatus] = useState('')

  // CV Upload State
  const [uploadingPdf, setUploadingPdf] = useState(false)
  const [uploadError, setUploadError] = useState('')

  // Taxonomy inputs
  const [newCategoryName, setNewCategoryName] = useState('')
  const [newTagName, setNewTagName] = useState('')

  // Security password change
  const [newPassword, setNewPassword] = useState('')
  const [passwordStatus, setPasswordStatus] = useState('')

  // Inquiries state
  const [inquiries, setInquiries] = useState(() => {
    try {
      const raw = window.localStorage.getItem('cgsapphire_studio_inquiries')
      return raw ? JSON.parse(raw) : []
    } catch {
      return []
    }
  })
  const [inquiriesError, setInquiriesError] = useState('')
  const [inquiryQuery, setInquiryQuery] = useState('')
  const [inquiryFilter, setInquiryFilter] = useState('all') // 'all' | 'unread'
  const [confirmDeleteInquiryId, setConfirmDeleteInquiryId] = useState('')

  const flashStatus = (msg) => {
    setStatusMessage(msg)
    setTimeout(() => setStatusMessage(''), 3400)
  }

  // Hydrate all settings & projects from Supabase on mount
  useEffect(() => {
    if (!supabase) return

    supabase
      .from('studio_settings')
      .select('key, value')
      .then(({ data, error }) => {
        if (error) {
          setSyncError(
            `Supabase table 'studio_settings' error: ${error.message}. Changes currently save to localStorage only and will not appear on external devices.`
          )
          return
        }
        if (!Array.isArray(data)) return
        const nextSettings = getSiteSettings()
        let settingsChanged = false

        for (const row of data) {
          if (row.key === 'contact_config' && row.value) {
            const mergedContact = mergeContactConfig(row.value)
            setContactForm(mergedContact)
            saveContactConfig(mergedContact)
          } else if (row.key === 'cv_documents' && Array.isArray(row.value) && row.value.length > 0) {
            setCvDocs(row.value)
            saveCvDocuments(row.value)
          } else if (
            ['site_identity', 'site_seo', 'home_content', 'discipline_taxonomies'].includes(row.key) &&
            row.value
          ) {
            nextSettings[row.key] = { ...nextSettings[row.key], ...row.value }
            settingsChanged = true
          }
        }

        if (settingsChanged) {
          setSiteSettings(nextSettings)
          saveSiteSettings(nextSettings)
        }
      })
      .catch(() => {})

    fetchPortfolioFromSupabase()
      .then(({ map, error }) => {
        if (error) {
          setSyncError((prev) =>
            prev ||
            `Supabase table 'portfolio_projects' error: ${error.message}. Projects currently save to localStorage only.`
          )
          return
        }
        if (map) {
          setPortfolioMap(map)
        }
      })
      .catch(() => {})
  }, [])

  const fetchInquiries = async () => {
    if (!supabase) return
    try {
      const { data, error } = await supabase
        .from('inquiries')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) {
        setInquiriesError(error.message)
        return
      }
      setInquiriesError('')
      if (Array.isArray(data)) {
        setInquiries(data)
      }
    } catch {
      // ignore transient network errors during background poll
    }
  }

  useEffect(() => {
    if (!supabase) return

    fetchInquiries()

    const channel = supabase
      .channel('admin-inquiries-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'inquiries' },
        () => {
          fetchInquiries()
        }
      )
      .subscribe()

    const intervalId = window.setInterval(() => {
      if (!document.hidden) {
        fetchInquiries()
      }
    }, 15000)

    const handleFocusOrVisible = () => {
      if (!document.hidden) {
        fetchInquiries()
      }
    }

    window.addEventListener('focus', handleFocusOrVisible)
    document.addEventListener('visibilitychange', handleFocusOrVisible)

    return () => {
      window.clearInterval(intervalId)
      window.removeEventListener('focus', handleFocusOrVisible)
      document.removeEventListener('visibilitychange', handleFocusOrVisible)
      supabase.removeChannel(channel)
    }
  }, [])

  const listFolderEntriesPaginated = async (folderPath = '') => {
    if (!supabase) return { entries: [], error: null }
    const entries = []
    const pageSize = 100
    let offset = 0
    while (true) {
      const { data, error } = await supabase.storage
        .from('studio-media')
        .list(folderPath, {
          limit: pageSize,
          offset,
          sortBy: { column: 'created_at', order: 'desc' },
        })
      if (error) return { entries, error }
      if (!Array.isArray(data) || data.length === 0) break
      entries.push(...data)
      if (data.length < pageSize) break
      offset += pageSize
    }
    return { entries, error: null }
  }

  const buildMediaAssetRecord = (item, folderPath, fullPath, cleanName) => {
    const { data: urlData } = supabase.storage
      .from('studio-media')
      .getPublicUrl(fullPath)
    if (!urlData?.publicUrl) return null
    const mimeType = item.metadata?.mimetype || ''
    const isVideo =
      mimeType.startsWith('video/') ||
      /\.(mp4|webm|mov|m4v|ogg)$/i.test(cleanName)
    return {
      id: item.id || fullPath,
      name: cleanName,
      path: fullPath,
      folder: folderPath || '',
      url: urlData.publicUrl,
      isVideo,
      size: typeof item.metadata?.size === 'number' ? item.metadata.size : null,
      createdAt: item.created_at || '',
    }
  }

  const loadMediaFolder = async (folderPath = mediaFolder) => {
    if (!supabase) return
    setLoadingMedia(true)
    setMediaError('')
    setConfirmDeletePath('')
    setRenamingMediaPath('')
    setRenameDraft('')

    const { entries, error } = await listFolderEntriesPaginated(folderPath)
    if (error) {
      setMediaError(`Failed to load Media Library: ${error.message}`)
      setLoadingMedia(false)
      return
    }

    const folders = []
    const files = []

    for (const item of entries) {
      if (!item.name || item.name === '.emptyFolderPlaceholder') continue
      const isFolder = item.id === null || !item.metadata || item.name.endsWith('/')
      const cleanName = item.name.replace(/\/+$/, '')
      const fullPath = folderPath ? `${folderPath}/${cleanName}` : cleanName

      if (isFolder) {
        folders.push({
          name: cleanName,
          path: fullPath,
        })
      } else {
        const record = buildMediaAssetRecord(item, folderPath, fullPath, cleanName)
        if (record) files.push(record)
      }
    }

    setMediaFolders(folders)
    setMediaAssets(files)
    setLoadingMedia(false)
  }

  const loadAllMediaAssets = async () => {
    if (!supabase) return
    setLoadingAllMedia(true)
    setMediaError('')
    try {
      const collected = []
      const seenPaths = new Set()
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

      const walk = async (folderPath, depth = 0) => {
        if (visitedFolders.has(folderPath)) return
        visitedFolders.add(folderPath)

        const { entries, error } = await listFolderEntriesPaginated(folderPath)
        if (error) {
          setMediaError(
            `Failed to list "${folderPath || 'studio-media'}": ${error.message}`
          )
          return
        }
        if (!entries.length) return

        const subFolders = []
        for (const item of entries) {
          if (!item.name || item.name === '.emptyFolderPlaceholder') continue
          const isFolder = item.id === null || !item.metadata || item.name.endsWith('/')
          const cleanName = item.name.replace(/\/+$/, '')
          const fullPath = folderPath ? `${folderPath}/${cleanName}` : cleanName
          if (isFolder) {
            if (depth < 4 && !visitedFolders.has(fullPath)) {
              subFolders.push(fullPath)
            }
          } else if (!seenPaths.has(fullPath)) {
            seenPaths.add(fullPath)
            const record = buildMediaAssetRecord(item, folderPath, fullPath, cleanName)
            if (record) collected.push(record)
          }
        }
        if (subFolders.length > 0) {
          await Promise.all(subFolders.map((sub) => walk(sub, depth + 1)))
        }
      }

      await walk('', 0)
      await Promise.all(KNOWN_SUBFOLDERS.map((sub) => walk(sub, 1)))
      collected.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      setAllMediaAssets(collected)
    } finally {
      setLoadingAllMedia(false)
    }
  }

  useEffect(() => {
    if (!supabase) return
    loadMediaFolder(mediaFolder)
  }, [mediaFolder])

  useEffect(() => {
    if (activeNav === 'media' && mediaViewMode === 'all' && supabase) {
      loadAllMediaAssets()
    }
  }, [activeNav, mediaViewMode])

  // --- Helpers ---
  const persistSettingKey = async (key, value, message) => {
    setSiteSettings((prev) => {
      const next = { ...prev, [key]: value }
      saveSiteSettings(next)
      return next
    })
    if (key === 'site_identity' && value?.faviconUrl) {
      applyFavicon(value.faviconUrl)
    }

    if (supabase) {
      try {
        const { error } = await supabase
          .from('studio_settings')
          .upsert({ key, value }, { onConflict: 'key' })
        if (error) {
          setSyncError(
            `Supabase settings sync failed ('${key}'): ${error.message}. Saved to localStorage only.`
          )
          flashStatus(`Saved locally (Supabase: ${error.message}).`)
          return
        }
        setSyncError('')
      } catch (err) {
        setSyncError(
          `Supabase settings sync failed ('${key}'): ${err?.message || 'Network error'}. Saved to localStorage only.`
        )
        flashStatus('Saved locally.')
        return
      }
    }
    flashStatus(message || 'Saved & synced.')
  }

  const persistContact = async (e) => {
    e.preventDefault()
    const payload = {
      ...contactForm,
      socialsCustomized: true,
      socialsDefaultsVersion: SOCIALS_DEFAULTS_VERSION,
    }
    setContactForm(payload)
    saveContactConfig(payload)
    if (supabase) {
      try {
        const { error } = await supabase
          .from('studio_settings')
          .upsert({ key: 'contact_config', value: payload }, { onConflict: 'key' })
        if (error) {
          setSyncError(
            `Supabase contact sync failed: ${error.message}. Saved to localStorage only.`
          )
          flashStatus(`Saved locally (Supabase: ${error.message}).`)
          return
        }
        setSyncError('')
      } catch (err) {
        setSyncError(
          `Supabase contact sync failed: ${err?.message || 'Network error'}. Saved to localStorage only.`
        )
        flashStatus('Saved locally.')
        return
      }
    }
    flashStatus('Availability & contact synced.')
  }

  const handleSaveProject = async (targetDiscipline, projectPayload, originalDiscipline) => {
    const nextMap = { ...portfolioMap }
    if (originalDiscipline && originalDiscipline !== targetDiscipline) {
      nextMap[originalDiscipline] = (nextMap[originalDiscipline] || []).filter(
        (p) => p.id !== projectPayload.id
      )
    }

    const targetList = nextMap[targetDiscipline] || []
    const exists = targetList.some((p) => p.id === projectPayload.id)
    const savedItem = exists
      ? projectPayload
      : { ...projectPayload, order: targetList.length + 1 }

    nextMap[targetDiscipline] = exists
      ? targetList.map((p) => (p.id === projectPayload.id ? savedItem : p))
      : [...targetList, savedItem]

    setPortfolioMap(nextMap)
    savePortfolioMap(nextMap)
    closeEditor()

    if (supabase) {
      const { error } = await upsertProjectInSupabase(targetDiscipline, savedItem)
      if (error) {
        setSyncError(
          `Supabase write failed ('portfolio_projects'): ${error.message}. Saved to localStorage only.`
        )
        flashStatus(`Saved locally (Supabase error: ${error.message}).`)
        return
      }
      setSyncError('')
    }
    flashStatus('Project saved & synced to Supabase.')
  }

  const moveProject = async (discipline, index, dir) => {
    const list = portfolioMap[discipline] || []
    const target = index + dir
    if (target < 0 || target >= list.length) return
    const copy = [...list]
    ;[copy[index], copy[target]] = [copy[target], copy[index]]
    const reordered = copy.map((p, idx) => ({ ...p, order: idx + 1 }))
    const nextMap = { ...portfolioMap, [discipline]: reordered }
    setPortfolioMap(nextMap)
    savePortfolioMap(nextMap)

    if (supabase) {
      const { error } = await upsertDisciplineProjectsInSupabase(discipline, reordered)
      if (error) {
        setSyncError(`Supabase reorder failed: ${error.message}.`)
        return
      }
      setSyncError('')
    }
    flashStatus('Order updated.')
  }

  const deleteProject = async (discipline, id) => {
    const list = (portfolioMap[discipline] || [])
      .filter((p) => p.id !== id)
      .map((p, idx) => ({ ...p, order: idx + 1 }))
    const nextMap = { ...portfolioMap, [discipline]: list }
    setPortfolioMap(nextMap)
    savePortfolioMap(nextMap)

    if (supabase) {
      const { error } = await deleteProjectInSupabase(id)
      if (error) {
        setSyncError(`Supabase delete failed: ${error.message}.`)
        return
      }
      setSyncError('')
    }
    flashStatus('Project removed.')
  }

  const findAssetReferences = (url) => {
    if (!url) return []
    const refs = []
    for (const key of DISCIPLINE_KEYS) {
      const list = portfolioMap?.[key] || []
      for (const proj of list) {
        if (JSON.stringify(proj).includes(url)) {
          refs.push(proj.title || proj.slug || key)
        }
      }
    }
    if (JSON.stringify(siteSettings).includes(url)) {
      refs.push('Site Settings')
    }
    return refs
  }

  const stripMediaUrlFromProject = (proj, targetUrl) => {
    if (!proj || !targetUrl) return { updatedProj: proj, changed: false }
    const cleanTarget = targetUrl.split('?')[0]
    const matchesTarget = (val) =>
      typeof val === 'string' && val.trim() && val.split('?')[0] === cleanTarget

    let changed = false
    const nextProj = { ...proj }

    for (const field of ['thumbnailUrl', 'videoUrl', 'previewVideo']) {
      if (matchesTarget(nextProj[field])) {
        nextProj[field] = ''
        changed = true
      }
    }
    if (nextProj.hoverHighlight && matchesTarget(nextProj.hoverHighlight.previewVideoUrl)) {
      nextProj.hoverHighlight = { ...nextProj.hoverHighlight, previewVideoUrl: '' }
      changed = true
    }
    if (Array.isArray(nextProj.blocks)) {
      nextProj.blocks = nextProj.blocks.map((blk) => {
        if (!blk || typeof blk !== 'object') return blk
        let blkChanged = false
        const nextBlk = { ...blk }
        for (const f of [
          'mediaUrl',
          'url',
          'imageUrl',
          'secondaryMediaUrl',
          'secondaryUrl',
          'secondUrl',
        ]) {
          if (matchesTarget(nextBlk[f])) {
            nextBlk[f] = ''
            blkChanged = true
          }
        }
        if (blkChanged) {
          changed = true
          return nextBlk
        }
        return blk
      })
    }

    return { updatedProj: nextProj, changed }
  }

  const handleDeleteMediaAsset = async (asset) => {
    if (!supabase || !asset?.path) return
    setDeletingMediaPath(asset.path)
    setMediaError('')
    setMediaWarning('')

    const refs = findAssetReferences(asset.url)
    const { error } = await supabase.storage
      .from('studio-media')
      .remove([asset.path])

    if (error) {
      setMediaError(`Delete failed for "${asset.path}": ${error.message}`)
      flashStatus(`Delete failed: ${error.message}`)
    } else {
      setMediaAssets((prev) => prev.filter((item) => item.path !== asset.path))
      setAllMediaAssets((prev) => prev.filter((item) => item.path !== asset.path))
      setConfirmDeletePath('')

      // Strip deleted URL from saved projects & sync to Supabase
      const changedProjects = []
      const nextMap = { ...portfolioMap }
      for (const key of DISCIPLINE_KEYS) {
        const list = nextMap[key] || []
        nextMap[key] = list.map((proj) => {
          const { updatedProj, changed } = stripMediaUrlFromProject(proj, asset.url)
          if (changed) {
            changedProjects.push({ discipline: key, proj: updatedProj })
          }
          return updatedProj
        })
      }

      if (changedProjects.length > 0) {
        setPortfolioMap(nextMap)
        savePortfolioMap(nextMap)
        const syncResults = await Promise.all(
          changedProjects.map(async ({ discipline, proj }) => {
            try {
              const { error: upsertErr } = await upsertProjectInSupabase(discipline, proj)
              return upsertErr ? `${proj.title || proj.id}: ${upsertErr.message}` : null
            } catch (err) {
              return `${proj.title || proj.id}: ${err?.message || 'Sync error'}`
            }
          })
        )
        const syncErrors = syncResults.filter(Boolean)
        if (syncErrors.length > 0) {
          const errMsg = `Failed to sync deleted media cleanup to portfolio_projects (${syncErrors.join('; ')}).`
          setSyncError(errMsg)
          setMediaError(errMsg)
        } else {
          setSyncError('')
        }
      }

      // Also clean any localStorage project autosave drafts referencing the deleted URL
      try {
        for (let i = 0; i < window.localStorage.length; i += 1) {
          const lsKey = window.localStorage.key(i)
          if (!lsKey || !lsKey.includes('cgsapphire')) continue
          const rawVal = window.localStorage.getItem(lsKey)
          if (!rawVal || !rawVal.includes(asset.url.split('?')[0])) continue
          const parsed = JSON.parse(rawVal)
          if (parsed?.form) {
            const { updatedProj, changed } = stripMediaUrlFromProject(
              parsed.form,
              asset.url
            )
            if (changed) {
              window.localStorage.setItem(
                lsKey,
                JSON.stringify({ ...parsed, form: updatedProj })
              )
            }
          }
        }
      } catch {
        // ignore storage parse errors
      }

      if (changedProjects.length > 0) {
        const titles = changedProjects.map(
          ({ proj, discipline }) => proj.title || proj.slug || discipline
        )
        setMediaWarning(
          `Deleted "${asset.name}" and cleared its URL from: ${titles.join(', ')}.`
        )
      } else if (refs.length > 0) {
        setMediaWarning(
          `Deleted "${asset.name}", but it was referenced by: ${refs.join(', ')}. Remember to replace the URL in those items.`
        )
      }
      flashStatus(`Deleted ${asset.name} from studio-media.`)
    }

    setDeletingMediaPath('')
  }

  const handleRenameMediaAsset = async (asset) => {
    if (!supabase || !asset?.path) return
    setMediaError('')
    setMediaWarning('')

    const rawName = renameDraft.trim()
    if (!rawName) {
      setMediaError('Enter a valid file name.')
      return
    }
    if (rawName.includes('/') || rawName.includes('\\')) {
      setMediaError('File name cannot contain slashes (/ or \\).')
      return
    }

    const lastDot = asset.name.lastIndexOf('.')
    const origExt = lastDot > 0 ? asset.name.slice(lastDot) : ''
    const hasExt = rawName.includes('.') && rawName.lastIndexOf('.') > 0
    const nextName = hasExt || !origExt ? rawName : `${rawName}${origExt}`

    const lastSlash = asset.path.lastIndexOf('/')
    const folderPrefix = lastSlash >= 0 ? asset.path.slice(0, lastSlash + 1) : ''
    const nextPath = `${folderPrefix}${nextName}`

    if (nextPath === asset.path) {
      setRenamingMediaPath('')
      setRenameDraft('')
      return
    }

    if (mediaAssets.some((item) => item.path.toLowerCase() === nextPath.toLowerCase())) {
      setMediaError(`A file named "${nextName}" already exists in this folder.`)
      return
    }

    setSavingRenamePath(asset.path)
    try {
      const refs = findAssetReferences(asset.url)
      let renameError = null

      const { error: moveError } = await supabase.storage
        .from('studio-media')
        .move(asset.path, nextPath)

      if (moveError) {
        // Fallback to copy + remove if move isn't supported by storage policies
        const { error: copyError } = await supabase.storage
          .from('studio-media')
          .copy(asset.path, nextPath)
        if (copyError) {
          renameError = copyError
        } else {
          const { error: removeError } = await supabase.storage
            .from('studio-media')
            .remove([asset.path])
          if (removeError) {
            renameError = removeError
          }
        }
      }

      if (renameError) {
        setMediaError(`Rename failed for "${asset.name}": ${renameError.message}`)
        flashStatus(`Rename failed: ${renameError.message}`)
        return
      }

      setRenamingMediaPath('')
      setRenameDraft('')
      await loadMediaFolder(mediaFolder)
      if (mediaViewMode === 'all' || allMediaAssets.length > 0) {
        loadAllMediaAssets()
      }
      if (ogLibraryAssets.length > 0) {
        loadAllOgLibraryAssets()
      }
      if (refs.length > 0) {
        setMediaWarning(
          `Renamed "${asset.name}" to "${nextName}". Note: ${refs.join(', ')} still references the previous URL.`
        )
      }
      flashStatus(`Renamed "${asset.name}" to "${nextName}".`)
    } finally {
      setSavingRenamePath('')
    }
  }

  const handleUploadAsset = async (
    fileOrEvent,
    folder = 'library',
    { maxWidth = 1600, quality = 0.84 } = {}
  ) => {
    const isEvent = Boolean(fileOrEvent?.target)
    const file = isEvent ? fileOrEvent.target.files?.[0] : fileOrEvent
    if (!file) return ''
    if (!supabase) {
      flashStatus('Supabase is not configured. Check .env.')
      if (isEvent) fileOrEvent.target.value = ''
      return ''
    }

    setUploadingMedia(true)
    setMediaError('')
    setOptimiseStatus('')
    let url = ''

    const result = await optimizeMediaForUpload(file, {
      autoOptimiseImage: autoOptimiseImages,
      autoOptimiseVideo: autoOptimiseVideos,
      maxWidth,
      quality,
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
      const msg = error.message.toLowerCase().includes('bucket')
        ? "Bucket 'studio-media' not found — run the Supabase SQL setup first."
        : `Upload failed: ${error.message}`
      setMediaError(msg)
      flashStatus(msg)
    } else {
      const { data } = supabase.storage.from('studio-media').getPublicUrl(safeName)
      url = data?.publicUrl || ''
      if (url) {
        await loadMediaFolder(mediaFolder)
        if (mediaViewMode === 'all' || allMediaAssets.length > 0) {
          loadAllMediaAssets()
        }
        flashStatus(
          result.statusText
            ? `Uploaded to studio-media (${result.statusText}).`
            : 'Asset uploaded to studio-media.'
        )
      }
    }

    setUploadingMedia(false)
    if (isEvent) fileOrEvent.target.value = ''
    return url
  }

  // CV Handlers
  const syncCv = async (nextDocs, msg) => {
    setCvDocs(nextDocs)
    saveCvDocuments(nextDocs)
    if (supabase) {
      try {
        const { error } = await supabase
          .from('studio_settings')
          .upsert({ key: 'cv_documents', value: nextDocs }, { onConflict: 'key' })
        if (error) {
          setSyncError(
            `Supabase CV sync failed: ${error.message}. Saved to localStorage only.`
          )
          flashStatus(`Saved locally (Supabase: ${error.message}).`)
          return
        }
        setSyncError('')
      } catch (err) {
        setSyncError(
          `Supabase CV sync failed: ${err?.message || 'Network error'}. Saved to localStorage only.`
        )
        flashStatus('Saved locally.')
        return
      }
    }
    if (msg) flashStatus(msg)
  }

  const handleUploadCvPdf = async (fileOrEvent) => {
    const isEvent = Boolean(fileOrEvent?.target)
    const file = isEvent ? fileOrEvent.target.files?.[0] : fileOrEvent
    if (!file) return
    setUploadError('')
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setUploadError('Please choose a valid .pdf file.')
      if (isEvent) fileOrEvent.target.value = ''
      return
    }
    setUploadingPdf(true)
    let pdfUrl = ''
    if (supabase) {
      const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
      const { error } = await supabase.storage
        .from('cv-pdfs')
        .upload(safeName, file, { contentType: 'application/pdf', upsert: true })
      if (!error) {
        const { data } = supabase.storage.from('cv-pdfs').getPublicUrl(safeName)
        pdfUrl = data?.publicUrl || ''
      } else {
        setUploadError(`Bucket fallback (${error.message}). Added using preview URL.`)
      }
    }
    if (!pdfUrl) pdfUrl = URL.createObjectURL(file)

    const sizeLabel =
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`

    const nextDoc = {
      id: `cv-${Date.now()}`,
      title: file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '),
      roleFocus: 'Uploaded CV document.',
      fileName: file.name,
      pdfUrl,
      fileSize: sizeLabel,
      updatedAt: new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
      featured: cvDocs.length === 0,
      active: true,
      order: cvDocs.length + 1,
    }
    await syncCv([...cvDocs, nextDoc], 'CV PDF uploaded & synced.')
    setUploadingPdf(false)
    e.target.value = ''
  }

  const handleUpdatePassword = async (e) => {
    e.preventDefault()
    if (!supabase || newPassword.length < 6) {
      setPasswordStatus('Password must be at least 6 characters.')
      return
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) {
      setPasswordStatus(error.message)
    } else {
      setPasswordStatus('Password updated successfully.')
      setNewPassword('')
    }
  }

  const allNavItems = SIDEBAR_GROUPS.flatMap((g) => g.items)
  const currentModule = allNavItems.find((i) => i.id === activeNav) || allNavItems[0]
  const isDisciplineView = DISCIPLINE_KEYS.some((d) => d.id === activeNav)

  const totalProjects = Object.values(portfolioMap).reduce((sum, list) => sum + list.length, 0)

  return (
    <div className="flex min-h-screen overflow-x-clip bg-[#F5F2EB] text-[#111114]">
      {/* Left Sidebar (Desktop) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[#111114]/12 bg-[#FFFDF9]/80 lg:sticky lg:top-0 lg:flex lg:h-screen lg:self-start">
        <div className="border-b border-[#111114]/10 px-6 py-5">
          <p className="font-mono-label text-[11px] font-semibold tracking-[0.22em] text-[#785308] uppercase">
            CG SAPPHIRE STUDIO
          </p>
          <p className="font-editorial mt-0.5 text-xl font-medium">Management Suite</p>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-4 py-5">
          {SIDEBAR_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="font-mono-label mb-2 px-2 text-[10px] tracking-[0.18em] text-[#71717A] uppercase">
                {group.title}
              </p>
              <ul className="space-y-1">
                {group.items.map(({ id, label, Icon }) => {
                  const active = activeNav === id
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => setActiveNav(id)}
                        className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                          active
                            ? 'bg-[#FFE7A0] font-medium text-[#111114]'
                            : 'text-[#3F3F46] hover:bg-[#FFF6DD] hover:text-[#111114]'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0 text-[#785308]" strokeWidth={1.7} />
                        <span>{label}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-[#111114]/50"
          />
          <aside className="relative z-10 flex w-72 flex-col bg-[#F5F2EB] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#111114]/10 px-5 py-4">
              <span className="font-mono-label text-xs font-semibold tracking-[0.2em] text-[#785308]">
                STUDIO SUITE
              </span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-5 overflow-y-auto p-4">
              {SIDEBAR_GROUPS.map((group) => (
                <div key={group.title}>
                  <p className="font-mono-label mb-1.5 px-2 text-[10px] tracking-[0.18em] text-[#71717A] uppercase">
                    {group.title}
                  </p>
                  <ul className="space-y-1">
                    {group.items.map(({ id, label, Icon }) => (
                      <li key={id}>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveNav(id)
                            setSidebarOpen(false)
                          }}
                          className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${
                            activeNav === id ? 'bg-[#FFE7A0] font-medium' : 'hover:bg-[#FFF6DD]'
                          }`}
                        >
                          <Icon className="h-4 w-4 text-[#785308]" />
                          <span>{label}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#111114]/12 bg-[#F5F2EB]/90 px-5 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-[#111114]/15 bg-[#FFF6DD] p-2 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <p className="font-mono-label text-[10px] tracking-[0.2em] text-[#785308] uppercase">
                STUDIO VAULT // {currentModule.label}
              </p>
              <h1 className="font-editorial text-xl leading-none font-medium text-[#111114] sm:text-2xl">
                {currentModule.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {statusMessage && (
              <span className="hidden items-center gap-1.5 rounded-full bg-[#FFECB5] px-3 py-1 text-xs font-medium sm:inline-flex">
                <Check className="h-3.5 w-3.5 text-[#15803D]" />
                <span>{statusMessage}</span>
              </span>
            )}

            {/* Live Preview Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setPreviewMenuOpen((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#FFE7A0] px-4 py-1.5 text-xs font-medium text-[#111114] shadow-[0_3px_10px_rgba(217,165,58,0.25)] hover:bg-[#FFECB5]"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Live Preview</span>
              </button>

              {previewMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-xl border border-[#111114]/15 bg-[#FFFDF9] p-2 shadow-xl">
                  <p className="font-mono-label px-2 py-1 text-[10px] tracking-[0.16em] text-[#785308] uppercase">
                    Preview as Visitor
                  </p>
                  {PREVIEW_ROUTES.map((r) => (
                    <div
                      key={r.path}
                      className="flex items-center justify-between rounded-lg px-2 py-1.5 text-xs hover:bg-[#FFF6DD]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSplitPreviewPath(r.path)
                          setPreviewMenuOpen(false)
                        }}
                        className="flex-1 cursor-pointer text-left font-medium"
                      >
                        {r.label} (Split)
                      </button>
                      <a
                        href={r.path}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => setPreviewMenuOpen(false)}
                        className="p-1 text-[#785308] hover:text-[#111114]"
                        title="Open in new tab"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#111114]/15 bg-[#FFF6DD] px-3.5 py-1.5 text-xs font-medium hover:bg-[#FFE7A0]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        {/* Body + Optional Split Preview Drawer */}
        <div className="flex flex-1 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 sm:p-8">
            {syncError && (
              <div
                role="alert"
                className="mb-6 rounded-xl border border-[#991B1B]/30 bg-[#FEE2E2] px-4 py-3 text-xs font-medium text-[#991B1B]"
              >
                {syncError}
              </div>
            )}
            {/* OVERVIEW */}
            {activeNav === 'overview' && (
              <div className="space-y-8">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {DISCIPLINE_KEYS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setActiveNav(d.id)}
                      className="cursor-pointer rounded-2xl border border-[#111114]/12 bg-[#FFFDF9]/80 p-5 text-left transition-colors hover:border-[#785308]"
                    >
                      <p className="font-mono-label text-[11px] tracking-[0.16em] text-[#785308] uppercase">
                        {d.label}
                      </p>
                      <p className="font-editorial mt-2 text-4xl font-medium">
                        {(portfolioMap[d.id] || []).length}
                      </p>
                      <p className="mt-1 text-xs text-[#52525B]">Projects in queue</p>
                    </button>
                  ))}
                </div>

                <div className="rounded-2xl border border-[#111114]/15 bg-[#FFFDF9]/80 p-6">
                  <p className="font-mono-label text-xs tracking-[0.18em] text-[#785308] uppercase">
                    Quick Actions
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => openEditor('post-production', null)}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#FFE7A0] px-5 py-2.5 text-sm font-medium hover:bg-[#FFECB5]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>New Project Upload</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveNav('contact')}
                      className="cursor-pointer rounded-full border border-[#111114]/15 bg-[#FFF6DD] px-5 py-2.5 text-sm font-medium hover:bg-[#FFECB5]"
                    >
                      Edit Availability ({contactForm.availability.status})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveNav('cv')}
                      className="cursor-pointer rounded-full border border-[#111114]/15 bg-[#FFF6DD] px-5 py-2.5 text-sm font-medium hover:bg-[#FFECB5]"
                    >
                      Update CV PDFs ({cvDocs.length})
                    </button>
                  </div>
                  <p className="mt-5 text-xs text-[#52525B]">
                    Total indexed projects across all disciplines: <strong>{totalProjects}</strong>
                  </p>
                </div>
              </div>
            )}

            {/* SITE IDENTITY */}
            {activeNav === 'identity' && (
              <div className="max-w-3xl space-y-6 rounded-2xl border border-[#111114]/15 bg-[#FFFDF9]/80 p-6 sm:p-8">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase">
                      Studio Name
                    </label>
                    <input
                      type="text"
                      value={siteSettings.site_identity.studioName}
                      onChange={(e) =>
                        setSiteSettings((prev) => ({
                          ...prev,
                          site_identity: { ...prev.site_identity, studioName: e.target.value },
                        }))
                      }
                      className="mt-2 w-full border-b border-[#111114]/20 bg-transparent py-2 text-sm focus:border-[#785308] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase">
                      Studio Tagline
                    </label>
                    <input
                      type="text"
                      value={siteSettings.site_identity.tagline}
                      onChange={(e) =>
                        setSiteSettings((prev) => ({
                          ...prev,
                          site_identity: { ...prev.site_identity, tagline: e.target.value },
                        }))
                      }
                      className="mt-2 w-full border-b border-[#111114]/20 bg-transparent py-2 text-sm focus:border-[#785308] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Logo & Favicon */}
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label className="font-mono-label text-xs tracking-[0.16em] text-[#785308] uppercase">
                        Studio Logo URL
                      </label>
                      <UploadDropzone
                        compact
                        accept="image/*"
                        disabled={uploadingMedia}
                        uploading={uploadingMedia}
                        label="Drop / Upload"
                        onFileSelect={async (file) => {
                          const url = await handleUploadAsset(file, 'identity')
                          if (url) {
                            setSiteSettings((prev) => ({
                              ...prev,
                              site_identity: { ...prev.site_identity, logoUrl: url },
                            }))
                          }
                        }}
                      />
                    </div>
                    <input
                      type="text"
                      value={siteSettings.site_identity.logoUrl}
                      onChange={(e) =>
                        setSiteSettings((prev) => ({
                          ...prev,
                          site_identity: { ...prev.site_identity, logoUrl: e.target.value },
                        }))
                      }
                      placeholder="/images/logo.png"
                      className="mt-2 w-full border-b border-[#111114]/20 bg-transparent py-2 text-sm focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label className="font-mono-label text-xs tracking-[0.16em] text-[#785308] uppercase">
                        Browser Favicon (.ico/.png/.svg)
                      </label>
                      <UploadDropzone
                        compact
                        accept=".ico,.png,.svg,image/*"
                        disabled={uploadingMedia}
                        uploading={uploadingMedia}
                        label="Drop / Upload"
                        onFileSelect={async (file) => {
                          const url = await handleUploadAsset(file, 'identity')
                          if (url) {
                            applyFavicon(url)
                            setSiteSettings((prev) => ({
                              ...prev,
                              site_identity: { ...prev.site_identity, faviconUrl: url },
                            }))
                          }
                        }}
                      />
                    </div>
                    <input
                      type="text"
                      value={siteSettings.site_identity.faviconUrl}
                      onChange={(e) =>
                        setSiteSettings((prev) => ({
                          ...prev,
                          site_identity: { ...prev.site_identity, faviconUrl: e.target.value },
                        }))
                      }
                      placeholder="/favicon.svg"
                      className="mt-2 w-full border-b border-[#111114]/20 bg-transparent py-2 text-sm focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase">
                    Social Share OG Image URL
                  </label>
                  <input
                    type="text"
                    value={siteSettings.site_identity.ogImageUrl}
                    onChange={(e) =>
                      setSiteSettings((prev) => ({
                        ...prev,
                        site_identity: { ...prev.site_identity, ogImageUrl: e.target.value },
                      }))
                    }
                    placeholder="/images/hero-bg-desktop.webp"
                    className="mt-2 w-full border-b border-[#111114]/20 bg-transparent py-2 text-sm focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    persistSettingKey(
                      'site_identity',
                      siteSettings.site_identity,
                      'Site Identity saved & favicon updated.'
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#FFE7A0] px-6 py-2.5 text-sm font-medium hover:bg-[#FFECB5]"
                >
                  <Save className="h-4 w-4" />
                  <span>Save Identity</span>
                </button>
              </div>
            )}

            {/* SEO & META */}
            {activeNav === 'seo' && (
              <div className="grid max-w-5xl grid-cols-1 gap-8 lg:grid-cols-12">
                <div className="space-y-5 rounded-2xl border border-[#111114]/15 bg-[#FFFDF9]/80 p-6 lg:col-span-7">
                  <div>
                    <label className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase">
                      Default Site Title
                    </label>
                    <input
                      type="text"
                      value={siteSettings.site_seo.defaultTitle}
                      onChange={(e) =>
                        setSiteSettings((prev) => ({
                          ...prev,
                          site_seo: { ...prev.site_seo, defaultTitle: e.target.value },
                        }))
                      }
                      className="mt-2 w-full border-b border-[#111114]/20 bg-transparent py-2 text-sm focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase">
                      Title Template
                    </label>
                    <input
                      type="text"
                      value={siteSettings.site_seo.titleTemplate}
                      onChange={(e) =>
                        setSiteSettings((prev) => ({
                          ...prev,
                          site_seo: { ...prev.site_seo, titleTemplate: e.target.value },
                        }))
                      }
                      className="mt-2 w-full border-b border-[#111114]/20 bg-transparent py-2 text-sm focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase">
                      Meta Description
                    </label>
                    <textarea
                      rows={3}
                      value={siteSettings.site_seo.metaDescription}
                      onChange={(e) =>
                        setSiteSettings((prev) => ({
                          ...prev,
                          site_seo: { ...prev.site_seo, metaDescription: e.target.value },
                        }))
                      }
                      className="mt-2 w-full border-b border-[#111114]/20 bg-transparent py-2 text-sm focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase">
                      Keywords
                    </label>
                    <input
                      type="text"
                      value={siteSettings.site_seo.keywords}
                      onChange={(e) =>
                        setSiteSettings((prev) => ({
                          ...prev,
                          site_seo: { ...prev.site_seo, keywords: e.target.value },
                        }))
                      }
                      className="mt-2 w-full border-b border-[#111114]/20 bg-transparent py-2 text-sm focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      persistSettingKey('site_seo', siteSettings.site_seo, 'SEO & Meta saved.')
                    }
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#FFE7A0] px-6 py-2.5 text-sm font-medium hover:bg-[#FFECB5]"
                  >
                    <Save className="h-4 w-4" />
                    <span>Save SEO</span>
                  </button>
                </div>

                {/* OpenGraph / Google Preview Card */}
                <div className="space-y-4 rounded-2xl border border-[#111114]/15 bg-[#FFFDF9]/80 p-6 lg:col-span-5">
                  <p className="font-mono-label text-xs tracking-[0.16em] text-[#785308] uppercase">
                    Search &amp; Social Preview
                  </p>
                  <div className="rounded-xl border border-[#111114]/10 bg-[#FFF6DD] p-4">
                    <p className="text-xs text-[#15803D]">https://cgsapphire.studio</p>
                    <p className="mt-1 text-base font-semibold text-[#1E40AF]">
                      {siteSettings.site_seo.defaultTitle}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#3F3F46]">
                      {siteSettings.site_seo.metaDescription}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* HOME PAGE EDITOR */}
            {activeNav === 'home' && (
              <div className="max-w-3xl space-y-6 rounded-2xl border border-[#111114]/15 bg-[#FFFDF9]/80 p-6 sm:p-8">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase">
                      Hero Headline
                    </label>
                    <input
                      type="text"
                      value={siteSettings.home_content.heroTitle}
                      onChange={(e) =>
                        setSiteSettings((prev) => ({
                          ...prev,
                          home_content: { ...prev.home_content, heroTitle: e.target.value },
                        }))
                      }
                      className="mt-2 w-full border-b border-[#111114]/20 bg-transparent py-2 text-sm focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase">
                      Hero Subcopy
                    </label>
                    <input
                      type="text"
                      value={siteSettings.home_content.heroTagline}
                      onChange={(e) =>
                        setSiteSettings((prev) => ({
                          ...prev,
                          home_content: { ...prev.home_content, heroTagline: e.target.value },
                        }))
                      }
                      className="mt-2 w-full border-b border-[#111114]/20 bg-transparent py-2 text-sm focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <span className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase">
                    Home Section Visibility
                  </span>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                      { k: 'showAbout', label: '00 About' },
                      { k: 'showSelectedWork', label: '01 Selected Work' },
                      { k: 'showCvStrip', label: '02 CV Strip' },
                      { k: 'showFooter', label: '03 Footer' },
                    ].map((item) => (
                      <label
                        key={item.k}
                        className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#111114]/12 bg-[#FFF6DD] px-3 py-2 text-xs font-medium"
                      >
                        <input
                          type="checkbox"
                          checked={siteSettings.home_content[item.k] !== false}
                          onChange={(e) =>
                            setSiteSettings((prev) => ({
                              ...prev,
                              home_content: {
                                ...prev.home_content,
                                [item.k]: e.target.checked,
                              },
                            }))
                          }
                        />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase">
                    Discipline Section Visibility
                  </span>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {[
                      { k: 'showElectronics', label: 'Show Electronics Section' },
                      { k: 'showWebDev', label: 'Show Web Dev Section' },
                    ].map((item) => (
                      <label
                        key={item.k}
                        className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#111114]/12 bg-[#FFF6DD] px-4 py-3 text-xs font-medium"
                      >
                        <span>{item.label}</span>
                        <input
                          type="checkbox"
                          checked={siteSettings.home_content[item.k] !== false}
                          onChange={(e) =>
                            setSiteSettings((prev) => ({
                              ...prev,
                              home_content: {
                                ...prev.home_content,
                                [item.k]: e.target.checked,
                              },
                            }))
                          }
                          className="h-4 w-4 accent-[#785308]"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase">
                    Interactive Effects
                  </span>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {[
                      {
                        key: 'clickSparksEnabled',
                        label: 'Click Sparkles & Embers',
                      },
                      {
                        key: 'heroCursorToggleEnabled',
                        label: 'Hero Image Cursor Switch',
                      },
                    ].map((item) => {
                      const isOn = effectSettings[item.key] !== false
                      return (
                        <label
                          key={item.key}
                          className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#111114]/12 bg-[#FFF6DD] px-4 py-3 text-xs font-medium"
                        >
                          <span>{item.label}</span>
                          <span className="flex items-center gap-2">
                            <span className="font-mono-label text-[11px] text-[#785308] uppercase">
                              {isOn ? 'On' : 'Off'}
                            </span>
                            <input
                              type="checkbox"
                              checked={isOn}
                              onChange={(e) => {
                                updateEffectSettings({ [item.key]: e.target.checked })
                                flashStatus(
                                  `${item.label} turned ${e.target.checked ? 'On' : 'Off'}.`
                                )
                              }}
                              className="h-4 w-4 accent-[#785308]"
                            />
                          </span>
                        </label>
                      )
                    })}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#111114]/12 bg-[#FFF6DD] px-4 py-3 text-xs font-medium">
                    <div>
                      <span>Initial Cursor on Page Load</span>
                      <p className="text-[11px] font-normal text-[#52525B]">
                        Starting cursor mode when a visitor opens the site.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {[
                        { id: 'circle', label: 'Circle' },
                        { id: 'normal', label: 'Normal' },
                      ].map((opt) => {
                        const active =
                          (effectSettings.initialCursorMode || 'circle') === opt.id
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              updateEffectSettings({ initialCursorMode: opt.id })
                              flashStatus(`Initial cursor set to ${opt.label}.`)
                            }}
                            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                              active
                                ? 'bg-[#FFE7A0] text-[#111114] shadow-xs'
                                : 'border border-[#111114]/15 bg-white text-[#52525B] hover:text-[#111114]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>

                {/* Open Graph Image & Title */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase">
                      Open Graph Preview &amp; Meta
                    </span>
                    <span className="font-mono-label text-[11px] text-[#52525B]">
                      Recommended 1200 × 630
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#52525B]">
                    Customize the social link title and preview image (<code className="rounded bg-[#FFF6DD] px-1 py-0.5 text-[11px]">og:title</code>, <code className="rounded bg-[#FFF6DD] px-1 py-0.5 text-[11px]">og:image</code>, and Twitter cards). Drop an image to auto-optimize it or paste a URL / <code className="rounded bg-[#FFF6DD] px-1 py-0.5 text-[11px]">/images/...</code> path.
                  </p>

                  <div className="mt-3 space-y-4 rounded-xl border border-[#111114]/12 bg-[#FFF6DD] p-4">
                    {/* Open Graph Title */}
                    <div>
                      <label className="font-mono-label mb-1.5 block text-[11px] tracking-[0.12em] text-[#785308] uppercase">
                        Open Graph Title
                      </label>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          value={ogTitleInput}
                          onChange={(e) => setOgTitleInput(e.target.value)}
                          placeholder={DEFAULT_OG_TITLE}
                          className="flex-1 rounded-xl border border-[#111114]/15 bg-white px-3.5 py-2 text-xs text-[#111114] placeholder:text-[#52525B]/60 focus:border-[#785308] focus:outline-none"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const nextTitle = normalizeOgTitle(ogTitleInput)
                              setOgTitleInput(nextTitle)
                              updateEffectSettings({ ogTitle: nextTitle })
                              flashStatus('Open Graph title updated.')
                            }}
                            className="cursor-pointer rounded-full bg-[#FFE7A0] px-4 py-2 text-xs font-medium text-[#111114] transition-colors hover:bg-[#F6D983]"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOgTitleInput(DEFAULT_OG_TITLE)
                              updateEffectSettings({ ogTitle: DEFAULT_OG_TITLE })
                              flashStatus('Open Graph title reset to default.')
                            }}
                            className="cursor-pointer rounded-full border border-[#111114]/15 bg-white px-3.5 py-2 text-xs font-medium text-[#52525B] transition-colors hover:text-[#111114]"
                          >
                            Reset Default
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Drag & Drop + Auto Image Optimization */}
                    <div>
                      <label className="font-mono-label mb-1.5 block text-[11px] tracking-[0.12em] text-[#785308] uppercase">
                        Open Graph Image
                      </label>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => ogFileInputRef.current?.click()}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            ogFileInputRef.current?.click()
                          }
                        }}
                        onDragOver={(e) => {
                          e.preventDefault()
                          setOgDragActive(true)
                        }}
                        onDragLeave={(e) => {
                          e.preventDefault()
                          setOgDragActive(false)
                        }}
                        onDrop={(e) => {
                          e.preventDefault()
                          setOgDragActive(false)
                          const droppedFile = e.dataTransfer?.files?.[0]
                          if (droppedFile) handleOgFileSelect(droppedFile)
                        }}
                        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition-colors ${
                          ogDragActive
                            ? 'border-[#785308] bg-[#FFE7A0]/50'
                            : 'border-[#111114]/20 bg-white/80 hover:border-[#785308]/60 hover:bg-white'
                        }`}
                      >
                        <input
                          ref={ogFileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const selected = e.target.files?.[0]
                            if (selected) handleOgFileSelect(selected)
                          }}
                        />
                        <p className="text-xs font-medium text-[#111114]">
                          {ogOptimizing
                            ? 'Optimizing image...'
                            : 'Drag & drop an image here, or click to browse'}
                        </p>
                        <p className="mt-1 text-[11px] text-[#52525B]">
                          Auto-scales up to 1200×630 and compresses to WebP/JPEG automatically.
                        </p>
                      </div>

                      {ogOptimizeNote && (
                        <p className="mt-2 font-mono-label text-[11px] text-[#785308]">
                          {ogOptimizeNote}
                        </p>
                      )}
                    </div>

                    {/* Image URL / Path Input */}
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={ogImageInput}
                        onChange={(e) => {
                          setOgImageInput(e.target.value)
                          setOgImageError('')
                          setOgPreviewFailed(false)
                          setOgOptimizeNote('')
                        }}
                        placeholder={DEFAULT_OG_IMAGE_URL}
                        className="flex-1 rounded-xl border border-[#111114]/15 bg-white px-3.5 py-2 text-xs text-[#111114] placeholder:text-[#52525B]/60 focus:border-[#785308] focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const nextOpen = !ogLibraryOpen
                            setOgLibraryOpen(nextOpen)
                            if (nextOpen && isSupabaseConfigured) {
                              loadAllOgLibraryAssets()
                              if (mediaAssets.length === 0 && !loadingMedia) {
                                loadMediaFolder('')
                              }
                            }
                          }}
                          className="cursor-pointer rounded-full border border-[#785308]/30 bg-white px-3.5 py-2 text-xs font-medium text-[#785308] transition-colors hover:bg-[#FFFBF0]"
                        >
                          {ogLibraryOpen ? 'Close Library' : 'Choose from Library'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const normalized = normalizeOgImageUrl(ogImageInput)
                            if (normalized === null) {
                              setOgImageError(
                                'Enter a valid http(s):// URL or a /path starting with /.'
                              )
                              return
                            }
                            setOgImageError('')
                            setOgPreviewFailed(false)
                            setOgImageInput(normalized)
                            updateEffectSettings({ ogImageUrl: normalized })
                            flashStatus(
                              normalized
                                ? 'Open Graph image updated.'
                                : 'Open Graph image reset to default.'
                            )
                          }}
                          className="cursor-pointer rounded-full bg-[#FFE7A0] px-4 py-2 text-xs font-medium text-[#111114] transition-colors hover:bg-[#F6D983]"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOgImageInput('')
                            setOgImageError('')
                            setOgPreviewFailed(false)
                            setOgOptimizeNote('')
                            updateEffectSettings({ ogImageUrl: '' })
                            flashStatus('Open Graph image reset to default.')
                          }}
                          className="cursor-pointer rounded-full border border-[#111114]/15 bg-white px-3.5 py-2 text-xs font-medium text-[#52525B] transition-colors hover:text-[#111114]"
                        >
                          Reset Default
                        </button>
                      </div>
                    </div>

                    {ogLibraryOpen && (() => {
                      const seen = new Set()
                      const libraryItems = []
                      const pushItem = (label, url) => {
                        const clean = typeof url === 'string' ? url.trim() : ''
                        if (!clean || clean.startsWith('data:') || seen.has(clean)) return
                        const resolved = normalizeOgImageUrl(clean) || clean
                        if (seen.has(resolved)) return
                        seen.add(clean)
                        seen.add(resolved)
                        libraryItems.push({ label, url: resolved })
                      }

                      ogUploadedImages.forEach((item) => pushItem(item.label, item.url))
                      ogLibraryAssets.forEach((item) => pushItem(item.label, item.url))
                      mediaAssets
                        .filter(
                          (asset) =>
                            !asset.isVideo &&
                            /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(asset.name || asset.url || '')
                        )
                        .forEach((asset) => pushItem(asset.path || asset.name || 'Media Asset', asset.url))
                      pushItem('Custom Hero Portrait', siteSettings.heroImageUrl)
                      pushItem('Custom Hero Landscape', siteSettings.heroLandscapeImageUrl)
                      pushItem('Custom Hero Background', siteSettings.heroBgImageUrl)
                      pushItem('Custom Hero BG (Desktop)', siteSettings.heroBgDesktopImageUrl)
                      pushItem('Custom Hero BG (Mobile)', siteSettings.heroBgMobileImageUrl)
                      PUBLIC_LIBRARY_IMAGES.forEach((item) => pushItem(item.label, item.url))

                      return (
                        <div className="rounded-xl border border-[#111114]/15 bg-white p-3.5">
                          <div className="mb-3 flex items-center justify-between gap-2">
                            <span className="font-mono-label text-[11px] tracking-[0.12em] text-[#785308] uppercase">
                              Image Library ({libraryItems.length})
                            </span>
                            <div className="flex items-center gap-1.5">
                              {isSupabaseConfigured && (
                                <button
                                  type="button"
                                  onClick={() => loadAllOgLibraryAssets()}
                                  disabled={loadingOgLibrary}
                                  className="cursor-pointer rounded-full border border-[#111114]/15 px-2.5 py-1 text-[11px] font-medium text-[#785308] hover:bg-[#FFF6DD] disabled:opacity-50"
                                >
                                  {loadingOgLibrary ? 'Loading...' : 'Refresh'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setOgLibraryOpen(false)}
                                className="cursor-pointer rounded-full border border-[#111114]/15 px-2.5 py-1 text-[11px] font-medium text-[#52525B] hover:text-[#111114]"
                              >
                                Close
                              </button>
                            </div>
                          </div>
                          {(loadingOgLibrary || loadingMedia) && (
                            <p className="mb-2 text-[11px] text-[#52525B]">
                              Loading uploaded Media Library assets...
                            </p>
                          )}
                          <div className="grid max-h-72 grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3">
                            {libraryItems.map((item) => {
                              const resolvedUrl = normalizeOgImageUrl(item.url) || item.url
                              const isSelected = ogImageInput.trim() === resolvedUrl
                              return (
                                <button
                                  key={resolvedUrl}
                                  type="button"
                                  title={resolvedUrl}
                                  onClick={() => {
                                    setOgImageInput(resolvedUrl)
                                    setOgImageError('')
                                    setOgPreviewFailed(false)
                                    setOgOptimizeNote('')
                                    updateEffectSettings({ ogImageUrl: resolvedUrl })
                                    setOgLibraryOpen(false)
                                    flashStatus(`Open Graph image set to "${item.label}".`)
                                  }}
                                  className={`group cursor-pointer overflow-hidden rounded-lg border text-left transition-all ${
                                    isSelected
                                      ? 'border-[#785308] ring-2 ring-[#FFE7A0]'
                                      : 'border-[#111114]/12 hover:border-[#785308]/60'
                                  }`}
                                >
                                  <div className="aspect-[1200/630] w-full overflow-hidden bg-[#111114]/5">
                                    <img
                                      src={resolvedUrl}
                                      alt={item.label}
                                      loading="lazy"
                                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                                    />
                                  </div>
                                  <div className="bg-[#FFFDF7] px-2 py-1.5">
                                    <p className="truncate text-[11px] font-medium text-[#111114]">
                                      {item.label}
                                    </p>
                                  </div>
                                </button>
                              )
                            })}
                          </div>
                        </div>
                      )
                    })()}

                    {ogImageError && (
                      <p className="text-xs font-medium text-[#9E1B24]">{ogImageError}</p>
                    )}

                    {/* Live 1200x630 Preview Card */}
                    {(() => {
                      const draftNormalized = normalizeOgImageUrl(ogImageInput)
                      const previewSrc =
                        draftNormalized === null
                          ? resolveOgImageUrl(effectSettings.ogImageUrl)
                          : resolveOgImageUrl(draftNormalized)
                      const crawlerSrc = resolveCrawlerOgImageUrl(previewSrc)
                      const isEmbeddedDataUrl = previewSrc.startsWith('data:image/')
                      const previewTitle = resolveOgTitle(ogTitleInput)
                      return (
                        <div className="space-y-3">
                          {isEmbeddedDataUrl && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#785308]/25 bg-white px-3.5 py-2.5 text-[11px] text-[#52525B]">
                              <span>
                                Social crawlers require a public{' '}
                                <code className="rounded bg-[#FFF6DD] px-1 py-0.5">https://</code> or{' '}
                                <code className="rounded bg-[#FFF6DD] px-1 py-0.5">/images/...</code> URL.
                                Save the optimized file into{' '}
                                <code className="rounded bg-[#FFF6DD] px-1 py-0.5">public/images/</code> or paste a public URL for live sharing; crawlers currently fall back to{' '}
                                <code className="rounded bg-[#FFF6DD] px-1 py-0.5">{DEFAULT_OG_IMAGE_URL}</code>.
                              </span>
                              <a
                                href={previewSrc}
                                download={
                                  previewSrc.startsWith('data:image/jpeg')
                                    ? 'og-preview.jpg'
                                    : 'og-preview.webp'
                                }
                                className="shrink-0 cursor-pointer rounded-full border border-[#785308]/30 bg-[#FFF6DD] px-3 py-1 font-medium text-[#785308] transition-colors hover:bg-[#FFE7A0]"
                              >
                                Download Optimized
                              </a>
                            </div>
                          )}
                          <div className="overflow-hidden rounded-xl border border-[#111114]/15 bg-white">
                            <div className="relative aspect-[1200/630] w-full overflow-hidden bg-[#111114]/5">
                              {ogPreviewFailed ? (
                                <div className="flex h-full w-full items-center justify-center px-4 text-center text-xs text-[#52525B]">
                                  Preview unavailable — check that the image URL or path is reachable.
                                </div>
                              ) : (
                                <img
                                  src={previewSrc}
                                  alt="Open Graph 1200x630 preview"
                                  onError={() => setOgPreviewFailed(true)}
                                  className="h-full w-full object-cover"
                                />
                              )}
                            </div>
                            <div className="border-t border-[#111114]/10 px-4 py-2.5">
                              <p className="font-mono-label text-[10px] tracking-[0.14em] text-[#785308] uppercase">
                                cg-sapphire-studio.vercel.app
                              </p>
                              <p className="mt-0.5 text-xs font-semibold text-[#111114]">
                                {previewTitle}
                              </p>
                              <p className="mt-0.5 truncate text-[11px] text-[#52525B]">
                                Crawler meta URL: {crawlerSrc}
                              </p>
                            </div>
                          </div>
                        </div>
                      )
                    })()}
                  </div>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase">
                      Hero Media (Portrait, Desktop Landscape &amp; Background)
                    </span>
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <label className="flex cursor-pointer items-center gap-1.5 font-medium text-[#111114]">
                        <input
                          type="checkbox"
                          checked={autoOptimiseImages}
                          onChange={(e) => setAutoOptimiseImages(e.target.checked)}
                          className="accent-[#785308]"
                        />
                        <span>Auto Optimise Images</span>
                      </label>
                      {optimiseStatus && (
                        <span className="text-[11px] font-medium text-[#785308]">
                          {optimiseStatus}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {[
                      {
                        field: 'heroImageUrl',
                        label: 'Hero Image (Portrait / Mobile)',
                        fallbackPreview: '/images/hero-desktop.webp',
                        maxWidth: 1600,
                        quality: 0.85,
                      },
                      {
                        field: 'heroLandscapeImageUrl',
                        label: 'Desktop Landscape Hero Image',
                        fallbackPreview: '/images/hero-desktop.webp',
                        maxWidth: 2560,
                        quality: 0.85,
                      },
                      {
                        field: 'heroBgImageUrl',
                        label: 'Hero Background Image',
                        fallbackPreview: '/images/hero-bg-desktop.webp',
                        maxWidth: 2560,
                        quality: 0.85,
                      },
                    ].map((heroField) => {
                      const currentUrl = siteSettings.home_content[heroField.field] || ''
                      const imageAssets = mediaAssets.filter((a) => !a.isVideo)
                      return (
                        <div
                          key={heroField.field}
                          className="space-y-3 rounded-xl border border-[#111114]/12 bg-[#FFF6DD]/70 p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#111114]">
                              {heroField.label}
                            </span>
                            {currentUrl && (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextHome = {
                                    ...siteSettings.home_content,
                                    [heroField.field]: '',
                                  }
                                  persistSettingKey(
                                    'home_content',
                                    nextHome,
                                    `${heroField.label} reset to default.`
                                  )
                                }}
                                className="cursor-pointer text-[11px] font-medium text-[#991B1B] hover:underline"
                              >
                                Reset to Default
                              </button>
                            )}
                          </div>

                          <div className="aspect-video w-full overflow-hidden rounded-lg border border-[#111114]/10 bg-[#E5E8EC]">
                            <img
                              src={currentUrl || heroField.fallbackPreview}
                              alt={heroField.label}
                              className="h-full w-full object-cover"
                            />
                          </div>

                          <input
                            type="url"
                            value={currentUrl}
                            onChange={(e) => {
                              const val = e.target.value
                              setSiteSettings((prev) => ({
                                ...prev,
                                home_content: {
                                  ...prev.home_content,
                                  [heroField.field]: val,
                                },
                              }))
                            }}
                            placeholder="Or paste image URL..."
                            className="w-full rounded-lg border border-[#111114]/15 bg-[#FFFDF9] px-3 py-1.5 text-xs focus:border-[#785308] focus:outline-none"
                          />

                          <UploadDropzone
                            accept="image/*"
                            disabled={uploadingMedia}
                            uploading={uploadingMedia}
                            label="Upload Image"
                            hint="Drag & drop image or click to browse"
                            onFileSelect={async (file) => {
                              const url = await handleUploadAsset(file, 'hero', {
                                maxWidth: heroField.maxWidth,
                                quality: heroField.quality,
                              })
                              if (url) {
                                const nextHome = {
                                  ...siteSettings.home_content,
                                  [heroField.field]: url,
                                }
                                await persistSettingKey(
                                  'home_content',
                                  nextHome,
                                  `${heroField.label} updated.`
                                )
                              }
                            }}
                          />

                          <div className="flex flex-wrap items-center gap-2">

                            {imageAssets.length > 0 && (
                              <select
                                value={currentUrl}
                                onChange={(e) => {
                                  const nextUrl = e.target.value
                                  const nextHome = {
                                    ...siteSettings.home_content,
                                    [heroField.field]: nextUrl,
                                  }
                                  persistSettingKey(
                                    'home_content',
                                    nextHome,
                                    `${heroField.label} updated.`
                                  )
                                }}
                                className="max-w-[180px] rounded-full border border-[#111114]/15 bg-[#FFFDF9] px-3 py-1.5 text-xs focus:outline-none"
                              >
                                <option value="">Select from Media Library...</option>
                                {imageAssets.map((asset) => (
                                  <option key={asset.id} value={asset.url}>
                                    {asset.name}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    persistSettingKey(
                      'home_content',
                      siteSettings.home_content,
                      'Home Page settings saved.'
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#FFE7A0] px-6 py-2.5 text-sm font-medium hover:bg-[#FFECB5]"
                >
                  <Save className="h-4 w-4" />
                  <span>Save Home Content</span>
                </button>
              </div>
            )}

            {/* DRAFTS */}
            {activeNav === 'drafts' && (() => {
              let localNewDraft = null
              try {
                const raw = localStorage.getItem('cgsapphire_project_autosave_new')
                if (raw) {
                  const parsed = JSON.parse(raw)
                  const f = parsed?.form
                  if (
                    f &&
                    (f.title?.trim() ||
                      f.summary?.trim() ||
                      f.description?.trim() ||
                      f.videoUrl?.trim() ||
                      f.thumbnailUrl?.trim() ||
                      (Array.isArray(f.blocks) && f.blocks.length > 0))
                  ) {
                    localNewDraft = parsed
                  }
                }
              } catch {
                localNewDraft = null
              }

              const savedDraftProjects = DISCIPLINE_KEYS.flatMap((d) =>
                (portfolioMap[d.id] || [])
                  .filter((p) => (p.visibility || (p.published === false ? 'draft' : 'published')) === 'draft')
                  .map((p) => ({ discipline: d.id, disciplineLabel: d.label, project: p }))
              )

              return (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="font-editorial text-2xl font-medium">Project Drafts</h2>
                      <p className="text-sm text-[#52525B]">
                        Unpublished drafts and local auto-saved work in progress. Drafts never appear on the public site.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditor('post-production', null)}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#FFE7A0] px-5 py-2.5 text-sm font-medium hover:bg-[#FFECB5]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>New Project</span>
                    </button>
                  </div>

                  {localNewDraft && (
                    <div className="flex flex-col gap-4 rounded-2xl border border-[#785308]/30 bg-[#FFF6DD] p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-mono-label text-[11px] tracking-[0.16em] text-[#785308] uppercase">
                          LOCAL AUTO-SAVED NEW DRAFT •{' '}
                          {DISCIPLINE_KEYS.find((d) => d.id === localNewDraft.discipline)?.label ||
                            localNewDraft.discipline}
                        </p>
                        <h3 className="mt-1 text-base font-semibold uppercase">
                          {localNewDraft.form?.title || 'Untitled New Project'}
                        </h3>
                        <p className="text-xs text-[#52525B]">
                          Auto-saved{' '}
                          {localNewDraft.savedAt
                            ? new Date(localNewDraft.savedAt).toLocaleString()
                            : 'recently'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            openEditor(localNewDraft.discipline || 'post-production', null)
                          }
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#FFE7A0] px-4 py-1.5 text-xs font-medium hover:bg-[#FFECB5]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Continue Editing</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              localStorage.removeItem('cgsapphire_project_autosave_new')
                              sessionStorage.removeItem('cgsapphire_editor_draft_new')
                            } catch {
                              // ignore
                            }
                            flashStatus('Local auto-saved draft deleted.')
                          }}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#111114]/12 bg-white px-3.5 py-1.5 text-xs font-medium text-[#991B1B] hover:bg-[#FEE2E2]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete Draft</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {savedDraftProjects.length === 0 && !localNewDraft ? (
                    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#111114]/12 bg-[#FFFDF9]/80 px-6 py-12 text-center">
                      <p className="text-sm text-[#52525B]">
                        No saved drafts right now. Use &ldquo;Save Draft&rdquo; inside the project editor to save work in progress.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {savedDraftProjects.map(({ discipline: dKey, disciplineLabel, project }) => (
                        <div
                          key={project.id}
                          className="flex flex-col gap-4 rounded-2xl border border-[#111114]/12 bg-[#FFFDF9]/80 p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-center gap-4">
                            <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg bg-[#141418]">
                              {project.thumbnailUrl && (
                                <img
                                  src={project.thumbnailUrl}
                                  alt=""
                                  className="h-full w-full object-cover"
                                />
                              )}
                            </div>
                            <div>
                              <h3 className="text-base font-semibold uppercase">{project.title}</h3>
                              <p className="font-mono-label text-xs text-[#785308]">
                                {disciplineLabel} • {project.category || 'General'} • DRAFT
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditor(dKey, project)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#FFE7A0] px-4 py-1.5 text-xs font-medium hover:bg-[#FFECB5]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>Continue Editing</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteProject(dKey, project.id)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#111114]/12 bg-[#FFF6DD] px-3.5 py-1.5 text-xs font-medium text-[#991B1B] hover:bg-[#FEE2E2]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete Draft</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })()}

            {/* DISCIPLINE WORKSPACES (Post Production / Production / Electronics / Web Dev) */}
            {isDisciplineView && (() => {
              const disciplineList = portfolioMap[activeNav] || []
              const featuredCount = disciplineList.filter((p) => p.featured).length

              const handleToggleFeatured = async (projectId) => {
                const target = disciplineList.find((p) => p.id === projectId)
                if (!target) return
                if (!target.featured && featuredCount >= 2) {
                  flashStatus('Max 2 featured projects per section — uncheck one first.')
                  return
                }
                const updatedItem = { ...target, featured: !target.featured }
                const nextList = disciplineList.map((p) =>
                  p.id === projectId ? updatedItem : p
                )
                const nextMap = { ...portfolioMap, [activeNav]: nextList }
                setPortfolioMap(nextMap)
                savePortfolioMap(nextMap)

                if (supabase) {
                  const { error } = await upsertProjectInSupabase(activeNav, updatedItem)
                  if (error) {
                    setSyncError(`Supabase featured update failed: ${error.message}.`)
                    return
                  }
                  setSyncError('')
                }
                flashStatus(
                  updatedItem.featured ? 'Marked as Featured on Home.' : 'Removed from Featured.'
                )
              }

              return (
              <div className="space-y-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="text-sm text-[#52525B]">
                      Manage projects, visibility, categories, and tags for{' '}
                      <strong className="text-[#111114]">{currentModule.label}</strong>.
                    </p>
                    <span className="font-mono-label rounded-full bg-[#FFECB5] px-3 py-1 text-xs font-medium text-[#111114]">
                      Featured on Home ({featuredCount}/2 slots used)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditor(activeNav, null)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#FFE7A0] px-5 py-2.5 text-sm font-medium shadow-[0_4px_14px_rgba(217,165,58,0.28)] hover:bg-[#FFECB5]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>New Upload</span>
                  </button>
                </div>

                {/* Projects List */}
                {disciplineList.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#111114]/12 bg-[#FFFDF9]/80 px-6 py-12 text-center">
                    <p className="text-sm text-[#52525B]">
                      No projects uploaded in this discipline yet.
                    </p>
                    <button
                      type="button"
                      onClick={() => openEditor(activeNav, null)}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#FFE7A0] px-4 py-2 text-xs font-medium hover:bg-[#FFECB5]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>New Upload</span>
                    </button>
                  </div>
                ) : (
                <div className="space-y-3">
                  {disciplineList.map((project, idx) => {
                    const vis =
                      project.visibility || (project.published === false ? 'draft' : 'published')
                    const disableFeatured = !project.featured && featuredCount >= 2
                    return (
                      <div
                        key={project.id}
                        className="flex flex-col gap-4 rounded-2xl border border-[#111114]/12 bg-[#FFFDF9]/80 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-center gap-4">
                          <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg bg-[#141418]">
                            {project.thumbnailUrl && (
                              <img
                                src={project.thumbnailUrl}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            )}
                            <span className="font-mono-label absolute right-1.5 bottom-1 rounded bg-[#111114]/80 px-1.5 py-0.5 text-[10px] text-white">
                              {project.duration}
                            </span>
                          </div>
                          <div>
                            <h3 className="text-base font-semibold uppercase">{project.title}</h3>
                            <p className="font-mono-label text-xs text-[#785308]">
                              {project.category} • {vis.toUpperCase()}
                              {project.featured ? ' • FEATURED' : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <label
                            title={
                              disableFeatured
                                ? 'Max 2 featured projects per section — uncheck one first'
                                : 'Feature on Home page'
                            }
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                              project.featured
                                ? 'border-[#785308]/40 bg-[#FFECB5] text-[#111114]'
                                : 'border-[#111114]/12 bg-[#FFF6DD] text-[#3F3F46]'
                            } ${
                              disableFeatured ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-[#FFE7A0]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={disableFeatured}
                              checked={Boolean(project.featured)}
                              onChange={() => handleToggleFeatured(project.id)}
                              className="accent-[#785308]"
                            />
                            <span>Featured</span>
                          </label>

                          <button
                            type="button"
                            onClick={() => openEditor(activeNav, project)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#FFE7A0] px-3.5 py-1.5 text-xs font-medium hover:bg-[#FFECB5]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => moveProject(activeNav, idx, -1)}
                            disabled={idx === 0}
                            className="cursor-pointer rounded-full border border-[#111114]/12 bg-[#FFF6DD] p-1.5 disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveProject(activeNav, idx, 1)}
                            disabled={idx === disciplineList.length - 1}
                            className="cursor-pointer rounded-full border border-[#111114]/12 bg-[#FFF6DD] p-1.5 disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteProject(activeNav, project.id)}
                            className="cursor-pointer rounded-full border border-[#111114]/12 bg-[#FFF6DD] p-1.5 text-[#991B1B] hover:bg-[#FEE2E2]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
                )}

                {/* Categories & Tags Taxonomy Editor */}
                <div className="grid grid-cols-1 gap-6 rounded-2xl border border-[#111114]/12 bg-[#FFFDF9]/80 p-6 md:grid-cols-2">
                  <div>
                    <p className="font-mono-label text-xs tracking-[0.16em] text-[#785308] uppercase">
                      Categories
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {(siteSettings.discipline_taxonomies?.[activeNav]?.categories || []).map(
                        (cat) => (
                          <span
                            key={cat}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF6DD] px-3 py-1 text-xs font-medium"
                          >
                            <span>{cat}</span>
                            <button
                              type="button"
                              onClick={() => {
                                const nextTax = {
                                  ...siteSettings.discipline_taxonomies,
                                  [activeNav]: {
                                    ...siteSettings.discipline_taxonomies[activeNav],
                                    categories:
                                      siteSettings.discipline_taxonomies[activeNav].categories.filter(
                                        (c) => c !== cat
                                      ),
                                  },
                                }
                                persistSettingKey('discipline_taxonomies', nextTax, 'Category removed.')
                              }}
                              className="cursor-pointer text-[#991B1B]"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        )
                      )}
                    </div>
                    <div className="mt-3 flex gap-2">
                      <input
                        type="text"
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        placeholder="Add category..."
                        className="flex-1 border-b border-[#111114]/20 bg-transparent py-1 text-xs focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newCategoryName.trim()) return
                          const current =
                            siteSettings.discipline_taxonomies?.[activeNav]?.categories || []
                          const nextTax = {
                            ...siteSettings.discipline_taxonomies,
                            [activeNav]: {
                              ...siteSettings.discipline_taxonomies[activeNav],
                              categories: [...new Set([...current, newCategoryName.trim()])],
                            },
                          }
                          persistSettingKey('discipline_taxonomies', nextTax, 'Category added.')
                          setNewCategoryName('')
                        }}
                        className="cursor-pointer rounded-full bg-[#FFE7A0] px-3 py-1 text-xs font-medium"
                      >
                        Add
                      </button>
                    </div>
                  </div>

                  <div>
                    <p className="font-mono-label text-xs tracking-[0.16em] text-[#785308] uppercase">
                      Software / Tech Tags
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {(siteSettings.discipline_taxonomies?.[activeNav]?.tags || []).map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#FFECB5] px-3 py-1 text-xs font-medium"
                        >
                          <span>{tag}</span>
                          <button
                            type="button"
                            onClick={() => {
                              const nextTax = {
                                ...siteSettings.discipline_taxonomies,
                                [activeNav]: {
                                  ...siteSettings.discipline_taxonomies[activeNav],
                                  tags: siteSettings.discipline_taxonomies[activeNav].tags.filter(
                                    (t) => t !== tag
                                  ),
                                },
                              }
                              persistSettingKey('discipline_taxonomies', nextTax, 'Tag removed.')
                            }}
                            className="cursor-pointer text-[#991B1B]"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="mt-3 flex gap-2">
                      <input
                        type="text"
                        value={newTagName}
                        onChange={(e) => setNewTagName(e.target.value)}
                        placeholder="Add tag..."
                        className="flex-1 border-b border-[#111114]/20 bg-transparent py-1 text-xs focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newTagName.trim()) return
                          const current =
                            siteSettings.discipline_taxonomies?.[activeNav]?.tags || []
                          const nextTax = {
                            ...siteSettings.discipline_taxonomies,
                            [activeNav]: {
                              ...siteSettings.discipline_taxonomies[activeNav],
                              tags: [...new Set([...current, newTagName.trim()])],
                            },
                          }
                          persistSettingKey('discipline_taxonomies', nextTax, 'Tag added.')
                          setNewTagName('')
                        }}
                        className="cursor-pointer rounded-full bg-[#FFE7A0] px-3 py-1 text-xs font-medium"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              )
            })()}

            {/* MEDIA LIBRARY */}
            {activeNav === 'media' && (
              <div className="space-y-6 rounded-2xl border border-[#111114]/15 bg-[#FFFDF9]/80 p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-editorial text-2xl font-medium">Media Library</h2>
                    <p className="text-sm text-[#52525B]">
                      Browse, upload, and delete thumbnails, stills, and clips in Supabase Storage (<code className="font-mono-label text-xs">studio-media</code>).
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#111114]/10 bg-[#FFF6DD]/70 px-4 py-2.5 text-xs">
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
                </div>

                <UploadDropzone
                  accept="image/*,video/*"
                  disabled={uploadingMedia}
                  uploading={uploadingMedia}
                  label={`Upload to ${mediaFolder || 'library'}`}
                  hint="Drag & drop images or videos here, or click to browse"
                  onFileSelect={(file) => handleUploadAsset(file, mediaFolder || 'library')}
                />

                {/* View Switcher & Folder Breadcrumb Bar */}
                {(() => {
                  const baseAssets = mediaViewMode === 'all' ? allMediaAssets : mediaAssets
                  const normalizeDupBase = (name = '') =>
                    name
                      .replace(/\.[^.]+$/, '')
                      .replace(/^\d{10,14}[-_]?/, '')
                      .replace(/-\d+$/, '')
                      .toLowerCase()
                      .trim()
                  const sizeCounts = new Map()
                  const nameCounts = new Map()
                  for (const item of baseAssets) {
                    if (typeof item.size === 'number' && item.size > 0) {
                      sizeCounts.set(item.size, (sizeCounts.get(item.size) || 0) + 1)
                    }
                    const baseKey = normalizeDupBase(item.name)
                    if (baseKey) {
                      nameCounts.set(baseKey, (nameCounts.get(baseKey) || 0) + 1)
                    }
                  }
                  const duplicatePathSet = new Set()
                  for (const item of baseAssets) {
                    const sameSize =
                      typeof item.size === 'number' &&
                      item.size > 0 &&
                      (sizeCounts.get(item.size) || 0) > 1
                    const baseKey = normalizeDupBase(item.name)
                    const sameName = baseKey && (nameCounts.get(baseKey) || 0) > 1
                    if (sameSize || sameName) {
                      duplicatePathSet.add(item.path)
                    }
                  }
                  const displayedAssets = showDuplicatesOnly
                    ? baseAssets.filter((item) => duplicatePathSet.has(item.path))
                    : baseAssets
                  const isLoadingCurrent =
                    mediaViewMode === 'all' ? loadingAllMedia : loadingMedia

                  return (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#111114]/10 bg-[#FFF6DD]/70 px-4 py-2.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#111114]">
                          <div className="mr-1 inline-flex rounded-lg border border-[#111114]/12 bg-white p-0.5">
                            <button
                              type="button"
                              onClick={() => setMediaViewMode('folders')}
                              className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                                mediaViewMode === 'folders'
                                  ? 'bg-[#FFE7A0] text-[#111114]'
                                  : 'text-[#52525B] hover:text-[#111114]'
                              }`}
                            >
                              Folders
                            </button>
                            <button
                              type="button"
                              onClick={() => setMediaViewMode('all')}
                              className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                                mediaViewMode === 'all'
                                  ? 'bg-[#FFE7A0] text-[#111114]'
                                  : 'text-[#52525B] hover:text-[#111114]'
                              }`}
                            >
                              All Files{allMediaAssets.length > 0 ? ` (${allMediaAssets.length})` : ''}
                            </button>
                          </div>

                          {mediaViewMode === 'folders' && (
                            <>
                              <button
                                type="button"
                                onClick={() => setMediaFolder('')}
                                className={`cursor-pointer rounded px-2 py-1 transition-colors ${
                                  mediaFolder === '' ? 'bg-[#FFE7A0]' : 'hover:bg-[#FFE7A0]/50'
                                }`}
                              >
                                studio-media
                              </button>
                              {mediaFolder &&
                                mediaFolder.split('/').map((segment, idx, arr) => {
                                  const targetPath = arr.slice(0, idx + 1).join('/')
                                  const isLast = idx === arr.length - 1
                                  return (
                                    <div key={targetPath} className="flex items-center gap-2">
                                      <span className="text-[#52525B]">/</span>
                                      <button
                                        type="button"
                                        onClick={() => setMediaFolder(targetPath)}
                                        className={`cursor-pointer rounded px-2 py-1 transition-colors ${
                                          isLast ? 'bg-[#FFE7A0]' : 'hover:bg-[#FFE7A0]/50'
                                        }`}
                                      >
                                        {segment}
                                      </button>
                                    </div>
                                  )
                                })}
                            </>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setShowDuplicatesOnly((prev) => !prev)}
                            className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                              showDuplicatesOnly
                                ? 'border-[#B45309] bg-[#FEF3C7] text-[#92400E]'
                                : 'border-[#111114]/15 bg-[#FFFDF9] text-[#52525B] hover:text-[#111114]'
                            }`}
                          >
                            Duplicates Only ({duplicatePathSet.size})
                          </button>

                          {mediaViewMode === 'all' ? (
                            <button
                              type="button"
                              onClick={() => loadAllMediaAssets()}
                              disabled={loadingAllMedia}
                              className="cursor-pointer rounded-lg border border-[#111114]/15 bg-[#FFFDF9] px-3 py-1 text-xs font-medium hover:bg-[#FFE7A0]/50 disabled:opacity-50"
                            >
                              {loadingAllMedia ? 'Scanning...' : 'Refresh'}
                            </button>
                          ) : (
                            mediaFolder && (
                              <button
                                type="button"
                                onClick={() => {
                                  const parts = mediaFolder.split('/')
                                  parts.pop()
                                  setMediaFolder(parts.join('/'))
                                }}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#111114]/15 bg-[#FFFDF9] px-3 py-1 text-xs font-medium hover:bg-[#FFE7A0]/50"
                              >
                                <ArrowLeft className="h-3.5 w-3.5" />
                                <span>Up</span>
                              </button>
                            )
                          )}
                        </div>
                      </div>

                      {mediaError && (
                        <div className="flex items-start justify-between gap-3 rounded-xl border border-[#991B1B]/25 bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]">
                          <span>{mediaError}</span>
                          <button
                            type="button"
                            onClick={() => setMediaError('')}
                            className="cursor-pointer rounded p-0.5 hover:bg-[#991B1B]/10"
                            aria-label="Dismiss error"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}

                      {mediaWarning && (
                        <div className="flex items-start justify-between gap-3 rounded-xl border border-[#B45309]/25 bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
                          <div className="flex items-start gap-2">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>{mediaWarning}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setMediaWarning('')}
                            className="cursor-pointer rounded p-0.5 hover:bg-[#92400E]/10"
                            aria-label="Dismiss warning"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}

                      {isLoadingCurrent ? (
                        <p className="rounded-xl border border-[#111114]/10 bg-[#FFF6DD] p-6 text-center text-sm text-[#52525B]">
                          {mediaViewMode === 'all'
                            ? 'Scanning all folders in studio-media...'
                            : `Loading ${mediaFolder ? `studio-media/${mediaFolder}` : 'studio-media'}...`}
                        </p>
                      ) : (mediaViewMode === 'all' ? displayedAssets.length === 0 : mediaFolders.length === 0 && displayedAssets.length === 0) ? (
                        <p className="rounded-xl border border-[#111114]/10 bg-[#FFF6DD] p-6 text-center text-sm text-[#52525B]">
                          {showDuplicatesOnly
                            ? 'No duplicate files detected in this view.'
                            : 'This folder is empty. Upload an image or clip above.'}
                        </p>
                      ) : (
                        <div className="space-y-5">
                          {mediaViewMode === 'folders' && mediaFolders.length > 0 && !showDuplicatesOnly && (
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                              {mediaFolders.map((folder) => (
                                <button
                                  key={folder.path}
                                  type="button"
                                  onClick={() => setMediaFolder(folder.path)}
                                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#111114]/12 bg-[#FFF6DD] px-4 py-3 text-left transition-colors hover:border-[#111114]/30 hover:bg-[#FFE7A0]/60"
                                >
                                  <Folder className="h-5 w-5 shrink-0 text-[#B45309]" />
                                  <div className="min-w-0">
                                    <div className="truncate text-xs font-semibold text-[#111114]">
                                      {folder.name}
                                    </div>
                                    <div className="text-[11px] text-[#52525B]">Open folder</div>
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}

                          {displayedAssets.length > 0 && (
                            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                              {displayedAssets.map((asset) => {
                                const isConfirming = confirmDeletePath === asset.path
                                const isDeleting = deletingMediaPath === asset.path
                                const isRenaming = renamingMediaPath === asset.path
                                const isSavingRename = savingRenamePath === asset.path
                                const isDuplicate = duplicatePathSet.has(asset.path)
                                const refs = isConfirming ? findAssetReferences(asset.url) : []

                                return (
                                  <div
                                    key={asset.id}
                                    className="flex flex-col overflow-hidden rounded-xl border border-[#111114]/12 bg-[#FFF6DD]"
                                  >
                                    <div className="relative">
                                      {asset.isVideo ? (
                                        <video
                                          src={asset.url}
                                          muted
                                          playsInline
                                          preload="metadata"
                                          className="aspect-video w-full bg-[#111114] object-cover"
                                        />
                                      ) : (
                                        <img
                                          src={asset.url}
                                          alt={asset.name}
                                          loading="lazy"
                                          className="aspect-video w-full object-cover"
                                        />
                                      )}
                                      <div className="pointer-events-none absolute top-2 left-2 flex flex-wrap items-center gap-1">
                                        <span className="font-mono-label rounded bg-[#111114]/75 px-1.5 py-0.5 text-[9px] tracking-[0.1em] text-[#F5F2EB] uppercase">
                                          {asset.isVideo ? 'VIDEO' : 'IMAGE'}
                                        </span>
                                        {isDuplicate && (
                                          <span className="font-mono-label rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[9px] font-semibold tracking-[0.06em] text-[#92400E]">
                                            Duplicate?
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                    {(asset.folder || asset.size !== null) && (
                                      <div className="flex items-center justify-between gap-2 border-b border-[#111114]/8 bg-[#FFFBF0] px-2.5 py-1 text-[10px] text-[#52525B]">
                                        <span className="truncate font-mono-label" title={asset.path}>
                                          {asset.folder ? `${asset.folder}/` : 'root'}
                                        </span>
                                        {asset.size !== null && (
                                          <span className="shrink-0 font-mono-label">
                                            {formatBytes(asset.size)}
                                          </span>
                                        )}
                                      </div>
                                    )}
                              <div className="flex items-center justify-between gap-1.5 p-2.5">
                                <span className="truncate text-xs font-medium" title={asset.path}>
                                  {asset.name}
                                </span>
                                <div className="flex shrink-0 items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard.writeText(asset.url)
                                      flashStatus('Asset URL copied.')
                                    }}
                                    className="cursor-pointer rounded p-1 hover:bg-[#FFE7A0]"
                                    title="Copy URL"
                                  >
                                    <Copy className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmDeletePath('')
                                      if (isRenaming) {
                                        setRenamingMediaPath('')
                                        setRenameDraft('')
                                      } else {
                                        setRenamingMediaPath(asset.path)
                                        setRenameDraft(asset.name)
                                      }
                                    }}
                                    disabled={isDeleting || isSavingRename}
                                    className="cursor-pointer rounded p-1 hover:bg-[#FFE7A0] disabled:opacity-50"
                                    title="Rename file"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRenamingMediaPath('')
                                      setRenameDraft('')
                                      setConfirmDeletePath(isConfirming ? '' : asset.path)
                                    }}
                                    disabled={isDeleting || isSavingRename}
                                    className="cursor-pointer rounded p-1 text-[#991B1B] hover:bg-[#FEE2E2] disabled:opacity-50"
                                    title="Delete from studio-media"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>

                              {isRenaming && (
                                <div className="border-t border-[#111114]/10 bg-[#FFFDF7] px-2.5 py-2 text-[11px]">
                                  <input
                                    type="text"
                                    value={renameDraft}
                                    onChange={(e) => setRenameDraft(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault()
                                        handleRenameMediaAsset(asset)
                                      } else if (e.key === 'Escape') {
                                        setRenamingMediaPath('')
                                        setRenameDraft('')
                                      }
                                    }}
                                    disabled={isSavingRename}
                                    placeholder={asset.name}
                                    autoFocus
                                    className="w-full rounded border border-[#111114]/20 bg-white px-2 py-1 text-xs text-[#111114] focus:border-[#785308] focus:outline-none"
                                  />
                                  <div className="mt-2 flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRenamingMediaPath('')
                                        setRenameDraft('')
                                      }}
                                      disabled={isSavingRename}
                                      className="cursor-pointer rounded border border-[#111114]/15 bg-white px-2 py-0.5 font-medium text-[#111114] hover:bg-[#FFF6DD]"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleRenameMediaAsset(asset)}
                                      disabled={isSavingRename}
                                      className="cursor-pointer rounded bg-[#FFE7A0] px-2.5 py-0.5 font-medium text-[#111114] hover:bg-[#F6D983] disabled:opacity-50"
                                    >
                                      {isSavingRename ? 'Saving...' : 'Save'}
                                    </button>
                                  </div>
                                </div>
                              )}

                              {isConfirming && (
                                <div className="border-t border-[#111114]/10 bg-[#FEF2F2] px-2.5 py-2 text-[11px]">
                                  {refs.length > 0 && (
                                    <p className="mb-1.5 flex items-start gap-1 text-[#92400E]">
                                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                                      <span>Used in: {refs.join(', ')}</span>
                                    </p>
                                  )}
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium text-[#991B1B]">Delete file?</span>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeletePath('')}
                                        disabled={isDeleting}
                                        className="cursor-pointer rounded border border-[#111114]/15 bg-white px-2 py-0.5 font-medium text-[#111114] hover:bg-[#FFF6DD]"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteMediaAsset(asset)}
                                        disabled={isDeleting}
                                        className="cursor-pointer rounded bg-[#991B1B] px-2 py-0.5 font-medium text-white hover:bg-[#7F1D1D] disabled:opacity-50"
                                      >
                                        {isDeleting ? 'Deleting...' : 'Confirm'}
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}
                    </>
                  )
                })()}
              </div>
            )}

            {/* CV / DOCUMENTS */}
            {activeNav === 'cv' && (
              <div className="space-y-6 rounded-2xl border border-[#111114]/15 bg-[#FFFDF9]/80 p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-editorial text-2xl font-medium">CV &amp; PDF Manager</h2>
                    <p className="text-sm text-[#52525B]">
                      Synced live with the Home page CV popup modal.
                    </p>
                  </div>
                  <UploadDropzone
                    compact
                    accept="application/pdf,.pdf"
                    disabled={uploadingPdf}
                    uploading={uploadingPdf}
                    label="Drop / Upload CV PDF"
                    onFileSelect={handleUploadCvPdf}
                  />
                </div>

                {uploadError && (
                  <p className="text-xs font-medium text-[#991B1B]">{uploadError}</p>
                )}

                <div className="space-y-4">
                  {cvDocs.map((doc, idx) => (
                    <div
                      key={doc.id}
                      className="rounded-xl border border-[#111114]/12 bg-[#FFF6DD] p-5"
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex-1 space-y-3">
                          <input
                            type="text"
                            value={doc.title}
                            onChange={(e) =>
                              syncCv(
                                cvDocs.map((d) =>
                                  d.id === doc.id ? { ...d, title: e.target.value } : d
                                )
                              )
                            }
                            className="w-full border-b border-[#111114]/15 bg-transparent pb-1 text-base font-semibold focus:outline-none"
                          />
                          <input
                            type="text"
                            value={doc.roleFocus || ''}
                            onChange={(e) =>
                              syncCv(
                                cvDocs.map((d) =>
                                  d.id === doc.id ? { ...d, roleFocus: e.target.value } : d
                                )
                              )
                            }
                            className="w-full border-b border-[#111114]/12 bg-transparent pb-1 text-sm text-[#3F3F46] focus:outline-none"
                          />
                          <div className="flex flex-wrap items-center gap-4 text-xs">
                            <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium">
                              <input
                                type="checkbox"
                                checked={Boolean(doc.featured)}
                                onChange={(e) =>
                                  syncCv(
                                    cvDocs.map((d) =>
                                      d.id === doc.id ? { ...d, featured: e.target.checked } : d
                                    )
                                  )
                                }
                              />
                              <span>Primary</span>
                            </label>
                            <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium">
                              <input
                                type="checkbox"
                                checked={doc.active !== false}
                                onChange={(e) =>
                                  syncCv(
                                    cvDocs.map((d) =>
                                      d.id === doc.id ? { ...d, active: e.target.checked } : d
                                    )
                                  )
                                }
                              />
                              <span>Active (Visible)</span>
                            </label>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (idx === 0) return
                              const copy = [...cvDocs]
                              ;[copy[idx], copy[idx - 1]] = [copy[idx - 1], copy[idx]]
                              syncCv(copy.map((d, i) => ({ ...d, order: i + 1 })))
                            }}
                            disabled={idx === 0}
                            className="cursor-pointer rounded-full border border-[#111114]/12 bg-[#F5F2EB] p-2 disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (idx === cvDocs.length - 1) return
                              const copy = [...cvDocs]
                              ;[copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]]
                              syncCv(copy.map((d, i) => ({ ...d, order: i + 1 })))
                            }}
                            disabled={idx === cvDocs.length - 1}
                            className="cursor-pointer rounded-full border border-[#111114]/12 bg-[#F5F2EB] p-2 disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              syncCv(
                                cvDocs
                                  .filter((d) => d.id !== doc.id)
                                  .map((d, i) => ({ ...d, order: i + 1 })),
                                'CV removed.'
                              )
                            }
                            className="cursor-pointer rounded-full border border-[#111114]/12 bg-[#F5F2EB] p-2 text-[#991B1B]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* INQUIRIES INBOX */}
            {activeNav === 'inquiries' && (() => {
              const q = inquiryQuery.trim().toLowerCase()
              const filteredInquiries = inquiries.filter((inq) => {
                if (inquiryFilter === 'unread' && inq.is_read) return false
                if (!q) return true
                const hay = [inq.name, inq.email, inq.discipline, inq.message]
                  .filter(Boolean)
                  .join(' ')
                  .toLowerCase()
                return hay.includes(q)
              })

              const toggleRead = async (inq) => {
                const nextVal = !inq.is_read
                setInquiries((prev) =>
                  prev.map((item) => (item.id === inq.id ? { ...item, is_read: nextVal } : item))
                )
                if (supabase) {
                  await supabase.from('inquiries').update({ is_read: nextVal }).eq('id', inq.id)
                }
              }

              const deleteInquiry = async (id) => {
                if (supabase) {
                  const { error } = await supabase.from('inquiries').delete().eq('id', id)
                  if (error) {
                    setInquiriesError(`Delete failed: ${error.message}`)
                    return
                  }
                }
                const next = inquiries.filter((item) => item.id !== id)
                setInquiries(next)
                setConfirmDeleteInquiryId('')
                try {
                  window.localStorage.setItem('cgsapphire_studio_inquiries', JSON.stringify(next))
                } catch {
                  // ignore
                }
                flashStatus('Inquiry deleted.')
              }

              return (
                <div className="max-w-4xl space-y-5 rounded-2xl border border-[#111114]/15 bg-[#FFFDF9]/80 p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="font-editorial text-2xl font-medium">Inquiries Inbox</h2>
                      <p className="text-sm text-[#52525B]">
                        Manage project inquiries submitted from /contact. Delete old inquiries to save storage.
                      </p>
                    </div>
                    <span className="font-mono-label rounded-full bg-[#FFF6DD] px-3 py-1 text-xs font-medium text-[#785308]">
                      {inquiries.filter((i) => !i.is_read).length} unread / {inquiries.length} total
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="search"
                      value={inquiryQuery}
                      onChange={(e) => setInquiryQuery(e.target.value)}
                      placeholder="Search name, email, discipline, or brief..."
                      className="min-w-[220px] flex-1 rounded-full border border-[#111114]/15 bg-white px-4 py-2 text-xs focus:border-[#785308] focus:outline-none"
                    />
                    <div className="flex items-center gap-1.5">
                      {['all', 'unread'].map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setInquiryFilter(mode)}
                          className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium capitalize ${
                            inquiryFilter === mode
                              ? 'bg-[#FFE7A0] text-[#111114]'
                              : 'border border-[#111114]/12 bg-[#FFF6DD] text-[#52525B]'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>

                  {inquiriesError && (
                    <div className="space-y-2 rounded-xl border border-[#B45309]/25 bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                      <p>Supabase table &apos;inquiries&apos; note: {inquiriesError}</p>
                      <pre className="overflow-x-auto rounded bg-white/80 p-2 font-mono text-[10px] text-[#111114]">
{`create table if not exists public.inquiries (
  id text primary key,
  name text not null,
  email text not null,
  discipline text,
  timeline text,
  budget text,
  message text not null,
  is_read boolean default false,
  created_at timestamptz default now()
);
alter table public.inquiries enable row level security;
create policy "Public insert inquiries" on public.inquiries for insert to anon, authenticated with check (true);
create policy "Admin manage inquiries" on public.inquiries for all to authenticated using (auth.jwt()->>'email' = 'cgsapphire01@gmail.com') with check (auth.jwt()->>'email' = 'cgsapphire01@gmail.com');`}
                      </pre>
                    </div>
                  )}

                  {filteredInquiries.length === 0 ? (
                    <p className="rounded-xl border border-[#111114]/10 bg-[#FFF6DD]/60 p-6 text-center text-xs text-[#52525B]">
                      No inquiries match this view.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {filteredInquiries.map((inq) => {
                        const isConfirming = confirmDeleteInquiryId === inq.id
                        const discText =
                          inq.discipline ||
                          (Array.isArray(inq.disciplines) ? inq.disciplines.join(', ') : 'General')
                        return (
                          <div
                            key={inq.id}
                            className={`rounded-xl border p-4 text-xs ${
                              inq.is_read
                                ? 'border-[#111114]/10 bg-[#FFFDF9]'
                                : 'border-[#785308]/30 bg-[#FFF6DD]/80'
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="text-sm font-semibold text-[#111114]">{inq.name}</p>
                                  {!inq.is_read && (
                                    <span className="rounded-full bg-[#FFE7A0] px-2 py-0.5 text-[10px] font-semibold text-[#785308]">
                                      NEW
                                    </span>
                                  )}
                                </div>
                                <a
                                  href={`mailto:${inq.email}`}
                                  className="text-[#785308] underline underline-offset-2"
                                >
                                  {inq.email}
                                </a>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[11px] text-[#52525B]">
                                  {inq.created_at ? new Date(inq.created_at).toLocaleString() : ''}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleRead(inq)}
                                  className="cursor-pointer rounded-full border border-[#111114]/12 bg-white px-2.5 py-1 text-[11px] font-medium hover:bg-[#FFF6DD]"
                                >
                                  {inq.is_read ? 'Mark Unread' : 'Mark Read'}
                                </button>
                                {!isConfirming ? (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteInquiryId(inq.id)}
                                    className="cursor-pointer rounded-full border border-[#991B1B]/20 bg-white px-2.5 py-1 text-[11px] font-medium text-[#991B1B] hover:bg-[#FEE2E2]"
                                  >
                                    Delete
                                  </button>
                                ) : (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteInquiryId('')}
                                      className="cursor-pointer rounded bg-white px-2 py-1 text-[11px] font-medium text-[#111114]"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => deleteInquiry(inq.id)}
                                      className="cursor-pointer rounded bg-[#991B1B] px-2 py-1 text-[11px] font-medium text-white hover:bg-[#7F1D1D]"
                                    >
                                      Confirm Delete
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                            <p className="mt-2 font-medium text-[#785308]">
                              {discText} • {inq.timeline || 'Flexible'} •{' '}
                              {inq.budget || 'To Be Discussed'}
                            </p>
                            <p className="mt-2 whitespace-pre-line leading-relaxed text-[#3F3F46]">
                              {inq.message}
                            </p>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })()}

            {/* AVAILABILITY & CONTACT */}
            {activeNav === 'contact' && (
              <form
                onSubmit={persistContact}
                className="max-w-3xl space-y-6 rounded-2xl border border-[#111114]/15 bg-[#FFFDF9]/80 p-6 sm:p-8"
              >
                <div className="flex flex-wrap gap-2">
                  {['available', 'queued', 'unavailable'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() =>
                        setContactForm((prev) => ({
                          ...prev,
                          availability: { ...prev.availability, status: st },
                        }))
                      }
                      className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium capitalize ${
                        contactForm.availability.status === st
                          ? 'bg-[#FFE7A0]'
                          : 'border border-[#111114]/12 bg-[#FFF6DD]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label className="font-mono-label block text-xs text-[#785308] uppercase">
                      Status Label
                    </label>
                    <input
                      type="text"
                      value={contactForm.availability.label}
                      onChange={(e) =>
                        setContactForm((prev) => ({
                          ...prev,
                          availability: { ...prev.availability, label: e.target.value },
                        }))
                      }
                      className="mt-1.5 w-full border-b border-[#111114]/20 bg-transparent py-2 text-sm focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-mono-label block text-xs text-[#785308] uppercase">
                      Slot Detail
                    </label>
                    <input
                      type="text"
                      value={contactForm.availability.detail}
                      onChange={(e) =>
                        setContactForm((prev) => ({
                          ...prev,
                          availability: { ...prev.availability, detail: e.target.value },
                        }))
                      }
                      className="mt-1.5 w-full border-b border-[#111114]/20 bg-transparent py-2 text-sm focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-mono-label block text-xs text-[#785308] uppercase">
                      Email
                    </label>
                    <input
                      type="email"
                      value={contactForm.email}
                      onChange={(e) =>
                        setContactForm((prev) => ({ ...prev, email: e.target.value }))
                      }
                      className="mt-1.5 w-full border-b border-[#111114]/20 bg-transparent py-2 text-sm focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-mono-label block text-xs text-[#785308] uppercase">
                      WhatsApp Display
                    </label>
                    <input
                      type="text"
                      value={contactForm.whatsapp?.display || ''}
                      onChange={(e) =>
                        setContactForm((prev) => ({
                          ...prev,
                          whatsapp: { ...prev.whatsapp, display: e.target.value },
                        }))
                      }
                      className="mt-1.5 w-full border-b border-[#111114]/20 bg-transparent py-2 text-sm focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-3 border-t border-[#111114]/10 pt-5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-label text-xs text-[#785308] uppercase">
                      Social Links
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setContactForm((prev) => ({
                          ...prev,
                          socials: [
                            ...(prev.socials || []),
                            {
                              id: `social-${Date.now()}`,
                              label: 'Instagram',
                              handle: '@',
                              url: 'https://',
                            },
                          ],
                        }))
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#111114]/15 bg-[#FFF6DD] px-3 py-1 text-[11px] font-medium hover:bg-[#FFE7A0]"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add Social</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {(contactForm.socials || []).map((soc, idx) => (
                      <div
                        key={soc.id || idx}
                        className="grid grid-cols-1 gap-2 rounded-xl border border-[#111114]/10 bg-[#FFF6DD]/60 p-3 sm:grid-cols-12"
                      >
                        <input
                          type="text"
                          value={soc.label || ''}
                          onChange={(e) =>
                            setContactForm((prev) => ({
                              ...prev,
                              socials: prev.socials.map((s, i) =>
                                i === idx ? { ...s, label: e.target.value } : s
                              ),
                            }))
                          }
                          placeholder="Label (e.g. LinkedIn)"
                          className="border-b border-[#111114]/15 bg-transparent py-1 text-xs focus:outline-none sm:col-span-3"
                        />
                        <input
                          type="text"
                          value={soc.handle || ''}
                          onChange={(e) =>
                            setContactForm((prev) => ({
                              ...prev,
                              socials: prev.socials.map((s, i) =>
                                i === idx ? { ...s, handle: e.target.value } : s
                              ),
                            }))
                          }
                          placeholder="Handle (e.g. @cg.sapphire)"
                          className="border-b border-[#111114]/15 bg-transparent py-1 text-xs focus:outline-none sm:col-span-4"
                        />
                        <input
                          type="url"
                          value={soc.url || ''}
                          onChange={(e) =>
                            setContactForm((prev) => ({
                              ...prev,
                              socials: prev.socials.map((s, i) =>
                                i === idx ? { ...s, url: e.target.value } : s
                              ),
                            }))
                          }
                          placeholder="https://..."
                          className="border-b border-[#111114]/15 bg-transparent py-1 text-xs focus:outline-none sm:col-span-4"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setContactForm((prev) => ({
                              ...prev,
                              socials: prev.socials.filter((_, i) => i !== idx),
                            }))
                          }
                          className="inline-flex cursor-pointer items-center justify-center rounded p-1 text-[#991B1B] hover:bg-[#FEE2E2] sm:col-span-1"
                          title="Remove social link"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#FFE7A0] px-6 py-2.5 text-sm font-medium hover:bg-[#FFECB5]"
                >
                  <Save className="h-4 w-4" />
                  <span>Save Contact &amp; Availability</span>
                </button>
              </form>
            )}

            {/* ACCOUNT & SECURITY */}
            {activeNav === 'security' && (
              <div className="max-w-xl space-y-6 rounded-2xl border border-[#111114]/15 bg-[#FFFDF9]/80 p-6 sm:p-8">
                <div>
                  <p className="font-mono-label text-xs tracking-[0.16em] text-[#785308] uppercase">
                    Authenticated Session
                  </p>
                  <p className="mt-2 text-base font-medium">{user.email}</p>
                  <p className="mt-1 text-xs text-[#52525B]">
                    Supabase Connection:{' '}
                    <strong>{isSupabaseConfigured ? 'Configured' : 'Local Fallback'}</strong>
                  </p>
                </div>

                <form
                  onSubmit={handleUpdatePassword}
                  className="space-y-4 border-t border-[#111114]/10 pt-5"
                >
                  <label className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase">
                    Update Admin Password
                  </label>
                  <div className="flex items-center gap-3">
                    <Lock className="h-4 w-4 text-[#785308]" />
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password (min 6 chars)"
                      className="flex-1 border-b border-[#111114]/20 bg-transparent py-2 text-sm focus:outline-none"
                    />
                  </div>
                  {passwordStatus && (
                    <p className="text-xs font-medium text-[#785308]">{passwordStatus}</p>
                  )}
                  <button
                    type="submit"
                    className="cursor-pointer rounded-full bg-[#FFE7A0] px-5 py-2 text-xs font-medium hover:bg-[#FFECB5]"
                  >
                    Update Password
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Optional Split Live Preview Drawer */}
          {splitPreviewPath && (
            <div className="hidden w-[45%] shrink-0 flex-col border-l border-[#111114]/15 bg-white lg:flex">
              <div className="flex items-center justify-between border-b border-[#111114]/10 bg-[#FFF6DD] px-4 py-2.5">
                <span className="font-mono-label text-xs text-[#111114]">
                  Live Preview: {splitPreviewPath}
                </span>
                <div className="flex items-center gap-2">
                  <a
                    href={splitPreviewPath}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium text-[#785308] hover:underline"
                  >
                    Open Tab
                  </a>
                  <button
                    type="button"
                    onClick={() => setSplitPreviewPath(null)}
                    className="cursor-pointer p-1"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <iframe
                title="Live Studio Preview"
                src={splitPreviewPath}
                className="h-full w-full flex-1 border-0"
              />
            </div>
          )}
        </div>
      </div>

      {/* YouTube Studio-Style Upload/Edit Modal */}
      {editorState && (
        <AdminProjectEditor
          initialDiscipline={editorState.discipline}
          initialProject={editorState.project}
          taxonomies={siteSettings.discipline_taxonomies}
          portfolioMap={portfolioMap}
          mediaAssets={mediaAssets}
          onAddCategory={(disc, categoryName) => {
            const current = siteSettings.discipline_taxonomies?.[disc]?.categories || []
            const nextTax = {
              ...siteSettings.discipline_taxonomies,
              [disc]: {
                ...siteSettings.discipline_taxonomies[disc],
                categories: [...new Set([...current, categoryName])],
              },
            }
            persistSettingKey('discipline_taxonomies', nextTax, 'Category added.')
          }}
          onSave={handleSaveProject}
          onClose={closeEditor}
        />
      )}
    </div>
  )
}

export default function Admin() {
  return (
    <AdminAuthGate>
      {({ user, onSignOut }) => <AdminWorkspace user={user} onSignOut={onSignOut} />}
    </AdminAuthGate>
  )
}
