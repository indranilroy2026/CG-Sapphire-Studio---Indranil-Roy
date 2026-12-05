import { useEffect, useState } from 'react'

export const EFFECT_SETTINGS_KEY = 'cgsapphire_effect_settings'
export const EFFECT_SETTINGS_EVENT = 'cgsapphire-effect-settings-updated'

export const DEFAULT_EFFECT_SETTINGS = {
  customCursorEnabled: true,
  clickSparksEnabled: true,
}

export function getEffectSettings() {
  if (typeof window === 'undefined') return DEFAULT_EFFECT_SETTINGS
  try {
    const raw = window.localStorage.getItem(EFFECT_SETTINGS_KEY)
    if (!raw) return DEFAULT_EFFECT_SETTINGS
    const parsed = JSON.parse(raw)
    return {
      customCursorEnabled:
        typeof parsed?.customCursorEnabled === 'boolean'
          ? parsed.customCursorEnabled
          : DEFAULT_EFFECT_SETTINGS.customCursorEnabled,
      clickSparksEnabled:
        typeof parsed?.clickSparksEnabled === 'boolean'
          ? parsed.clickSparksEnabled
          : DEFAULT_EFFECT_SETTINGS.clickSparksEnabled,
    }
  } catch {
    return DEFAULT_EFFECT_SETTINGS
  }
}

export function saveEffectSettings(nextSettings) {
  const merged = {
    ...DEFAULT_EFFECT_SETTINGS,
    ...nextSettings,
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
    return next
  }

  return [settings, updateSettings]
}
