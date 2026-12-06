export const CONTACT_STORAGE_KEY = 'cgsapphire_contact_config'
export const CONTACT_UPDATED_EVENT = 'contact-config-updated'

export const contactConfig = {
  eyebrow: '05 // CONTACT',
  heading: 'Contact',
  intro:
    'Have a project, commission, or collaboration in mind? Share a few details below or reach out directly.',
  email: 'cgsapphire01@gmail.com',
  whatsapp: {
    label: 'WhatsApp',
    display: '+91 8981970825',
    href: 'https://wa.me/918981970825',
  },
  location: 'Based in Kolkata • Remote work worldwide',
  responseTime: 'Typically replies within 24–48 hrs',
  availability: {
    status: 'available', // 'available' | 'queued' | 'unavailable'
    label: 'Open for select commissions',
    detail: 'Booking Q1 / Q2 slots — 1 project queued',
  },
  socials: [
    {
      id: 'instagram',
      label: 'Instagram',
      handle: '@indranilroy2021',
      url: 'https://instagram.com/indranilroy2021',
    },
    {
      id: 'instagram-studio',
      label: 'Instagram',
      handle: '@cg.sapphire',
      url: 'https://www.instagram.com/cg.sapphire',
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      handle: 'CG Sapphire Studio',
      url: 'https://www.linkedin.com/company/cg-sapphire-studio',
    },
    {
      id: 'cgtrader',
      label: 'CGTrader',
      handle: 'sapphire01',
      url: 'https://www.cgtrader.com/designers/sapphire01',
    },
  ],
  disciplines: [
    'Post Production',
    'Production',
    'Electronics',
    'Web Dev',
    'Multi-Disciplinary',
  ],
  timelineOptions: [
    'Flexible / Exploratory',
    'Within 2–4 Weeks',
    '1–3 Months',
    'Urgent Turnaround',
  ],
  budgetOptions: [
    'Under $1,000',
    '$1,000 – $3,000',
    '$3,000 – $7,500',
    '$7,500+',
    'To Be Discussed',
  ],
}

export const SOCIALS_DEFAULTS_VERSION = 2

export function mergeContactConfig(parsed = {}) {
  if (!parsed || typeof parsed !== 'object') return contactConfig

  let socials = Array.isArray(parsed.socials)
    ? parsed.socials.filter((item) => item && (item.url || item.handle || item.label))
    : contactConfig.socials

  const needsDefaultMerge =
    (!parsed.socialsCustomized && socials.length < contactConfig.socials.length) ||
    (parsed.socialsDefaultsVersion || 0) < SOCIALS_DEFAULTS_VERSION

  if (needsDefaultMerge) {
    const existingIds = new Set(socials.map((s) => (s.id || '').toLowerCase()))
    const existingUrls = new Set(
      socials.map((s) => (s.url || '').trim().toLowerCase().replace(/\/$/, ''))
    )
    const missingDefaults = contactConfig.socials.filter((def) => {
      const defId = (def.id || '').toLowerCase()
      const defUrl = (def.url || '').trim().toLowerCase().replace(/\/$/, '')
      return !existingIds.has(defId) && !existingUrls.has(defUrl)
    })
    socials = [...socials, ...missingDefaults]
  }

  return {
    ...contactConfig,
    ...parsed,
    whatsapp: { ...contactConfig.whatsapp, ...(parsed.whatsapp || {}) },
    availability: { ...contactConfig.availability, ...(parsed.availability || {}) },
    socials,
  }
}

export function getContactConfig() {
  if (typeof window === 'undefined') return contactConfig
  try {
    const raw = window.localStorage.getItem(CONTACT_STORAGE_KEY)
    if (!raw) return contactConfig
    return mergeContactConfig(JSON.parse(raw))
  } catch {
    return contactConfig
  }
}

export function saveContactConfig(nextConfig) {
  if (typeof window === 'undefined') return
  const merged = mergeContactConfig(nextConfig)
  window.localStorage.setItem(CONTACT_STORAGE_KEY, JSON.stringify(merged))
  window.dispatchEvent(new CustomEvent(CONTACT_UPDATED_EVENT))
}
