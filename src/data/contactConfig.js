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

export function getContactConfig() {
  if (typeof window === 'undefined') return contactConfig
  try {
    const raw = window.localStorage.getItem(CONTACT_STORAGE_KEY)
    if (!raw) return contactConfig
    const parsed = JSON.parse(raw)
    let socials = Array.isArray(parsed.socials) ? parsed.socials : contactConfig.socials
    if (socials.length === 1 && socials[0]?.id === 'instagram') {
      socials = [
        ...socials,
        ...contactConfig.socials.filter((s) => s.id !== 'instagram'),
      ]
    }
    return {
      ...contactConfig,
      ...parsed,
      whatsapp: { ...contactConfig.whatsapp, ...(parsed.whatsapp || {}) },
      availability: { ...contactConfig.availability, ...(parsed.availability || {}) },
      socials,
    }
  } catch {
    return contactConfig
  }
}

export function saveContactConfig(nextConfig) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(CONTACT_STORAGE_KEY, JSON.stringify(nextConfig))
  window.dispatchEvent(new CustomEvent(CONTACT_UPDATED_EVENT))
}
