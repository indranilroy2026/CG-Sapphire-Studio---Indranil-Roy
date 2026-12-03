import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { postProductionConfig } from './postProductionWork'
import { productionConfig } from './productionWork'
import { electronicsConfig } from './electronicsWork'
import { webDevConfig } from './webDevWork'

export const SETTINGS_STORAGE_KEY = 'cgsapphire_site_settings'
export const SETTINGS_UPDATED_EVENT = 'site-settings-updated'

export const DEFAULT_SITE_SETTINGS = {
  site_identity: {
    studioName: 'CG SAPPHIRE STUDIO',
    ownerName: 'Indranil Roy',
    tagline: 'Creative vision. Technical execution.',
    logoUrl: '',
    faviconUrl: '',
    ogImageUrl: '',
  },
  site_seo: {
    titleTemplate: '%s — CG Sapphire Studio',
    defaultTitle: 'Indranil Roy — CG Sapphire Studio',
    metaDescription:
      'Portfolio of Indranil Roy & CG Sapphire Studio across CGI/VFX Post Production, Cinematography, Electronics & Hardware Engineering, and Web Development.',
    keywords: 'Indranil Roy, CG Sapphire Studio, CGI, VFX, 3D Animation, Electronics, Web Development',
    pageOverrides: {
      '/': {
        title: 'Indranil Roy — CG Sapphire Studio',
        description:
          'Portfolio of Indranil Roy & CG Sapphire Studio across CGI/VFX Post Production, Cinematography, Electronics & Hardware Engineering, and Web Development.',
      },
      '/post-production': {
        title: 'Post Production — CG Sapphire Studio',
        description:
          'CGI, VFX, 3D animation, architectural visualization, and video editing work by Indranil Roy at CG Sapphire Studio.',
      },
      '/production': {
        title: 'Production — CG Sapphire Studio',
        description:
          'Cinematography, videography, and photography reels produced by Indranil Roy at CG Sapphire Studio.',
      },
      '/electronics': {
        title: 'Electronics — CG Sapphire Studio',
        description:
          'Embedded systems, robotics, UAV/drones, custom PCB design, and CAD engineering builds by Indranil Roy.',
      },
      '/web-development': {
        title: 'Web Dev — CG Sapphire Studio',
        description:
          'Interactive websites, web applications, frontend architecture, and studio pipeline tools by Indranil Roy.',
      },
      '/cv-documents': {
        title: 'CV & Documents — CG Sapphire Studio',
        description:
          'Curriculum Vitae and technical profile documents for Indranil Roy at CG Sapphire Studio.',
      },
      '/contact': {
        title: 'Contact — CG Sapphire Studio',
        description:
          'Get in touch with Indranil Roy and CG Sapphire Studio for commissions, collaborations, and project inquiries.',
      },
    },
  },
  home_content: {
    eyebrowPrefix: 'CG SAPPHIRE',
    eyebrowAccent: 'STUDIO',
    heroTitle: 'INDRANIL ROY',
    heroTagline: 'Creative vision. Technical execution.',
    ctaLabel: 'Explore Work',
    showAbout: true,
    showSelectedWork: true,
    showCvStrip: true,
    showFooter: true,
    showElectronics: true,
    showWebDev: true,
    heroImageUrl: '',
    heroLandscapeImageUrl: '',
    heroBgImageUrl: '',
  },
  discipline_taxonomies: {
    'post-production': {
      categories: postProductionConfig.categories.filter((c) => c.id !== 'all').map((c) => c.label),
      tags: postProductionConfig.tags,
    },
    production: {
      categories: productionConfig.categories.filter((c) => c.id !== 'all').map((c) => c.label),
      tags: productionConfig.tags,
    },
    electronics: {
      categories: electronicsConfig.categories.filter((c) => c.id !== 'all').map((c) => c.label),
      tags: electronicsConfig.tags,
    },
    'web-dev': {
      categories: webDevConfig.categories.filter((c) => c.id !== 'all').map((c) => c.label),
      tags: webDevConfig.tags,
    },
  },
}

export function getSiteSettings() {
  if (typeof window === 'undefined') return DEFAULT_SITE_SETTINGS
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return DEFAULT_SITE_SETTINGS
    const parsed = JSON.parse(raw)
    return {
      site_identity: { ...DEFAULT_SITE_SETTINGS.site_identity, ...(parsed.site_identity || {}) },
      site_seo: {
        ...DEFAULT_SITE_SETTINGS.site_seo,
        ...(parsed.site_seo || {}),
        pageOverrides: {
          ...DEFAULT_SITE_SETTINGS.site_seo.pageOverrides,
          ...(parsed.site_seo?.pageOverrides || {}),
        },
      },
      home_content: { ...DEFAULT_SITE_SETTINGS.home_content, ...(parsed.home_content || {}) },
      discipline_taxonomies: {
        ...DEFAULT_SITE_SETTINGS.discipline_taxonomies,
        ...(parsed.discipline_taxonomies || {}),
      },
    }
  } catch {
    return DEFAULT_SITE_SETTINGS
  }
}

export function saveSiteSettings(nextSettings) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(nextSettings))
  window.dispatchEvent(new CustomEvent(SETTINGS_UPDATED_EVENT))
}

export function applyFavicon(faviconUrl) {
  if (typeof document === 'undefined' || !faviconUrl) return
  let link = document.querySelector("link[rel~='icon']")
  if (!link) {
    link = document.createElement('link')
    link.rel = 'icon'
    document.head.appendChild(link)
  }
  link.href = faviconUrl
}

export function useSiteSettings() {
  const [settings, setSettings] = useState(() => getSiteSettings())

  useEffect(() => {
    const sync = () => {
      const next = getSiteSettings()
      setSettings(next)
      if (next.site_identity?.faviconUrl) {
        applyFavicon(next.site_identity.faviconUrl)
      }
    }

    sync()
    window.addEventListener(SETTINGS_UPDATED_EVENT, sync)
    window.addEventListener('storage', sync)

    if (supabase) {
      supabase
        .from('studio_settings')
        .select('key, value')
        .in('key', ['site_identity', 'site_seo', 'home_content', 'discipline_taxonomies'])
        .then(({ data }) => {
          if (!Array.isArray(data) || data.length === 0) return
          const current = getSiteSettings()
          const merged = { ...current }
          for (const row of data) {
            if (row.key && row.value) {
              merged[row.key] = { ...merged[row.key], ...row.value }
            }
          }
          saveSiteSettings(merged)
        })
        .catch(() => {})
    }

    return () => {
      window.removeEventListener(SETTINGS_UPDATED_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  return settings
}

