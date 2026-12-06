import { useEffect, useState } from 'react'

export const EFFECT_SETTINGS_KEY = 'cgsapphire_effect_settings'
export const EFFECT_SETTINGS_EVENT = 'cgsapphire-effect-settings-updated'
export const ACTIVE_CURSOR_MODE_EVENT = 'cgsapphire-active-cursor-mode-updated'

export const DEFAULT_OG_IMAGE_URL =
  'https://hooyvldlwgjdekysyrqt.supabase.co/storage/v1/object/public/studio-media/og-images/og-preview.webp'
export const DEFAULT_OG_TITLE = 'Indranil Roy — CG Sapphire Studio'

export const DEFAULT_EFFECT_SETTINGS = {
  clickSparksEnabled: true,
  heroCursorToggleEnabled: true,
  initialCursorMode: 'circle', // 'circle' | 'normal'
  ogImageUrl: '',
  ogTitle: DEFAULT_OG_TITLE,
}

export function normalizeOgTitle(raw) {
  if (typeof raw !== 'string') return DEFAULT_OG_TITLE
  const trimmed = raw.trim()
  return trimmed || DEFAULT_OG_TITLE
}

export function resolveOgTitle(raw) {
  return normalizeOgTitle(raw)
}

export function normalizeOgImageUrl(raw) {
  if (typeof raw !== 'string') return ''
  const trimmed = raw.trim()
  if (!trimmed) return ''
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed
  }
  if (/^data:image\/(webp|jpeg|jpg|png);base64,/i.test(trimmed)) {
    return trimmed
  }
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

export function resolveOgImageUrl(raw) {
  const normalized = normalizeOgImageUrl(raw)
  return normalized || DEFAULT_OG_IMAGE_URL
}

export function resolveCrawlerOgImageUrl(
  raw,
  canonicalBase = 'https://cg-sapphire-studio.vercel.app'
) {
  const normalized = normalizeOgImageUrl(raw)
  if (!normalized || normalized.startsWith('data:')) {
    return DEFAULT_OG_IMAGE_URL
  }
  if (normalized.startsWith('/')) {
    const base = (canonicalBase || 'https://cg-sapphire-studio.vercel.app').replace(/\/$/, '')
    return `${base}${normalized}`
  }
  return normalized
}

export function getEffectSettings() {
  if (typeof window === 'undefined') return DEFAULT_EFFECT_SETTINGS
  try {
    const raw = window.localStorage.getItem(EFFECT_SETTINGS_KEY)
    if (!raw) return DEFAULT_EFFECT_SETTINGS
    const parsed = JSON.parse(raw)
    const normalizedOg = normalizeOgImageUrl(parsed?.ogImageUrl)
    return {
      clickSparksEnabled:
        typeof parsed?.clickSparksEnabled === 'boolean'
          ? parsed.clickSparksEnabled
          : DEFAULT_EFFECT_SETTINGS.clickSparksEnabled,
      heroCursorToggleEnabled:
        typeof parsed?.heroCursorToggleEnabled === 'boolean'
          ? parsed.heroCursorToggleEnabled
          : DEFAULT_EFFECT_SETTINGS.heroCursorToggleEnabled,
      initialCursorMode:
        parsed?.initialCursorMode === 'normal' || parsed?.initialCursorMode === 'circle'
          ? parsed.initialCursorMode
          : DEFAULT_EFFECT_SETTINGS.initialCursorMode,
      ogImageUrl: normalizedOg || '',
      ogTitle: normalizeOgTitle(parsed?.ogTitle),
    }
  } catch {
    return DEFAULT_EFFECT_SETTINGS
  }
}

let sessionCursorMode = null

export function getActiveCursorMode() {
  if (sessionCursorMode === 'circle' || sessionCursorMode === 'normal') {
    return sessionCursorMode
  }
  return getEffectSettings().initialCursorMode
}

export function setActiveCursorMode(mode) {
  const valid = mode === 'normal' ? 'normal' : 'circle'
  sessionCursorMode = valid
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ACTIVE_CURSOR_MODE_EVENT, { detail: valid }))
  }
  return valid
}

export function toggleActiveCursorMode() {
  const next = getActiveCursorMode() === 'circle' ? 'normal' : 'circle'
  return setActiveCursorMode(next)
}

export function saveEffectSettings(nextSettings) {
  const normalizedOg = normalizeOgImageUrl(nextSettings?.ogImageUrl)
  const merged = {
    ...DEFAULT_EFFECT_SETTINGS,
    ...nextSettings,
    ogImageUrl: normalizedOg || '',
    ogTitle: normalizeOgTitle(
      nextSettings?.ogTitle !== undefined ? nextSettings.ogTitle : DEFAULT_OG_TITLE
    ),
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(EFFECT_SETTINGS_KEY, JSON.stringify(merged))
    } catch {
      // ignore storage quota errors
    }
    window.dispatchEvent(new CustomEvent(EFFECT_SETTINGS_EVENT, { detail: merged }))
  }
  return merged
}

export function useEffectSettings() {
  const [settings, setSettings] = useState(() => getEffectSettings())

  useEffect(() => {
    const sync = () => setSettings(getEffectSettings())
    window.addEventListener(EFFECT_SETTINGS_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(EFFECT_SETTINGS_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const updateSettings = (patch) => {
    const current = getEffectSettings()
    const next = saveEffectSettings({ ...current, ...patch })
    setSettings(next)
    if (patch?.initialCursorMode) {
      setActiveCursorMode(patch.initialCursorMode)
    }
    return next
  }

  return [settings, updateSettings]
}

export function useActiveCursorMode() {
  const [mode, setMode] = useState(() => getActiveCursorMode())

  useEffect(() => {
    const sync = () => setMode(getActiveCursorMode())
    const handleStorage = () => {
      sessionCursorMode = null
      sync()
    }
    window.addEventListener(ACTIVE_CURSOR_MODE_EVENT, sync)
    window.addEventListener(EFFECT_SETTINGS_EVENT, sync)
    window.addEventListener('storage', handleStorage)
    return () => {
      window.removeEventListener(ACTIVE_CURSOR_MODE_EVENT, sync)
      window.removeEventListener(EFFECT_SETTINGS_EVENT, sync)
      window.removeEventListener('storage', handleStorage)
    }
  }, [])

  return [mode, setActiveCursorMode, toggleActiveCursorMode]
}
