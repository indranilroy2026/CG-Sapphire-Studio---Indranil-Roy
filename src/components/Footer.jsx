import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, ExternalLink } from 'lucide-react'
import {
  CONTACT_UPDATED_EVENT,
  contactConfig as defaultContactConfig,
  getContactConfig,
  saveContactConfig,
} from '../data/contactConfig'
import { useSiteSettings } from '../data/siteSettingsStore'
import { supabase } from '../lib/supabaseClient'

const DISCIPLINE_LINKS = [
  { label: 'Post Production', to: '/post-production' },
  { label: 'Production', to: '/production' },
  { label: 'Electronics', to: '/electronics', settingKey: 'showElectronics' },
  { label: 'Web Development', to: '/web-development', settingKey: 'showWebDev' },
]

function SocialPlatformIcon({ label = '', url = '' }) {
  const key = `${label} ${url}`.toLowerCase()
  if (key.includes('cgtrader')) {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 2.5L20 7v10l-8 4.5L4 17V7l8-4.5z" />
        <path d="M12 12l8-5M12 12v9.5M12 12L4 7" />
      </svg>
    )
  }
  if (key.includes('instagram')) {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    )
  }
  if (key.includes('linkedin')) {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="3" />
        <path d="M7 10v7M7 7v.01M11 17v-4a2.5 2.5 0 0 1 5 0v4M11 10v7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }
  if (key.includes('youtube') || key.includes('youtu.be')) {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <rect x="2" y="5" width="20" height="14" rx="4" />
        <path d="M10 9l5 3-5 3V9z" fill="currentColor" stroke="none" />
      </svg>
    )
  }
  if (key.includes('github')) {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
        <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.15-1.11-1.46-1.11-1.46-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.53 2.34 1.09 2.91.83.09-.65.35-1.09.64-1.34-2.22-.25-4.56-1.11-4.56-4.95 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.03A9.6 9.6 0 0 1 12 6.84c.85 0 1.71.11 2.51.34 1.91-1.3 2.75-1.03 2.75-1.03.55 1.38.2 2.4.1 2.65.64.7 1.03 1.6 1.03 2.69 0 3.85-2.34 4.7-4.57 4.95.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2z" />
      </svg>
    )
  }
  if (key.includes('twitter') || key.includes('x.com')) {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
        <path d="M18.244 2H21l-6.56 7.5L22 22h-5.955l-4.663-6.1L6.04 22H3.28l7.02-8.02L2 2h6.106l4.216 5.57L18.244 2zm-1.044 18h1.527L7.02 3.89H5.38L17.2 20z" />
      </svg>
    )
  }
  return <ExternalLink className="h-4 w-4" aria-hidden="true" />
}

export default function Footer() {
  const year = new Date().getFullYear()
  const location = useLocation()
  const navigate = useNavigate()
  const { home_content: homeContent } = useSiteSettings()

  const handleSectionClick = (e, targetId) => {
    e.preventDefault()
    if (location.pathname === '/') {
      const el = document.getElementById(targetId)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' })
      }
      window.history.replaceState(null, '', `/#${targetId}`)
    } else {
      navigate(`/#${targetId}`)
    }
  }
  const [contact, setContact] = useState(() => getContactConfig())

  useEffect(() => {
    const sync = () => setContact(getContactConfig())
    window.addEventListener(CONTACT_UPDATED_EVENT, sync)
    window.addEventListener('storage', sync)

    if (supabase) {
      supabase
        .from('studio_settings')
        .select('value')
        .eq('key', 'contact_config')
        .maybeSingle()
        .then(({ data }) => {
          if (data?.value) {
            saveContactConfig(data.value)
          }
        })
        .catch(() => {})
    }

    return () => {
      window.removeEventListener(CONTACT_UPDATED_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const contactEmail = contact?.email || 'cgsapphire01@gmail.com'
  const visibleDisciplines = DISCIPLINE_LINKS.filter(
    (item) => !item.settingKey || homeContent?.[item.settingKey] !== false
  )

  return (
    <footer
      id="contact"
      aria-label="Contact and Studio Footer"
      className="border-t border-white/10 bg-[#0B0B0D] text-[#F5F2EB]"
    >
      <div className="mx-auto max-w-[1440px] px-6 md:px-14">
        {/* Upper Editorial Split */}
        <div className="grid grid-cols-1 gap-12 pt-20 pb-16 md:pt-24 md:pb-20 lg:grid-cols-12 lg:gap-10">
          {/* Left Column */}
          <div className="lg:col-span-7">
            <p className="font-mono-label text-xs tracking-[0.22em] text-[#EF4444] uppercase">
              03 // CONTACT &amp; STUDIO
            </p>
            <h2 className="font-editorial mt-4 text-4xl leading-[1.08] font-medium text-[#F5F2EB] md:text-5xl lg:text-[52px]">
              Let’s build something
              <br />
              <span className="italic">worth keeping</span>
              <span className="text-[#EF4444]">.</span>
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#A1A1AA] md:text-base">
              Reach out for CGI &amp; VFX post-production, film &amp; camera work, custom
              electronics/hardware builds, or web development through CG Sapphire Studio.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Link
                to="/contact"
                className="group inline-flex items-center gap-2 rounded-[4px] bg-[#991B1B] px-6 py-3 text-sm font-medium text-white transition-colors duration-300 hover:bg-[#B91C1C]"
              >
                <span>Start a Conversation</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>

              <a
                href={`mailto:${contactEmail}`}
                className="font-mono-label text-sm text-[#D4D4D8] underline underline-offset-4 transition-colors hover:text-white"
              >
                {contactEmail}
              </a>
            </div>
          </div>

          {/* Right Columns */}
          <div className="flex flex-col justify-between gap-10 lg:col-span-5 lg:pl-6">
            <div className="grid grid-cols-2 gap-8">
              <div>
                <h3 className="font-mono-label mb-4 text-xs tracking-[0.2em] text-[#71717A] uppercase">
                  Disciplines
                </h3>
                <ul className="space-y-3">
                  {visibleDisciplines.map((item) => (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        className="text-sm text-[#D4D4D8] transition-colors hover:text-white"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="font-mono-label mb-4 text-xs tracking-[0.2em] text-[#71717A] uppercase">
                  Studio
                </h3>
                <ul className="space-y-3">
                  <li>
                    <a
                      href="/#about"
                      onClick={(e) => handleSectionClick(e, 'about')}
                      className="text-sm text-[#D4D4D8] transition-colors hover:text-white"
                    >
                      About
                    </a>
                  </li>
                  <li>
                    <a
                      href="/#selected-work"
                      onClick={(e) => handleSectionClick(e, 'selected-work')}
                      className="text-sm text-[#D4D4D8] transition-colors hover:text-white"
                    >
                      Selected Work
                    </a>
                  </li>
                  {homeContent?.showCvStrip !== false && (
                    <li>
                      <Link
                        to="/cv-documents"
                        className="text-sm text-[#D4D4D8] transition-colors hover:text-white"
                      >
                        CV &amp; Documents
                      </Link>
                    </li>
                  )}
                  <li>
                    <Link
                      to="/contact"
                      className="text-sm text-[#D4D4D8] transition-colors hover:text-white"
                    >
                      Contact
                    </Link>
                  </li>
                </ul>
              </div>
            </div>

            {(() => {
              const socialLinks = (
                Array.isArray(contact?.socials) && contact.socials.length > 0
                  ? contact.socials
                  : defaultContactConfig.socials
              ).filter((item) => item && item.url)
              if (socialLinks.length === 0) return null
              return (
                <div>
                  <h3 className="font-mono-label mb-3 text-xs tracking-[0.2em] text-[#71717A] uppercase">
                    Social
                  </h3>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {socialLinks.map((item) => {
                      const labelText = [item.label, item.handle].filter(Boolean).join(' • ')
                      return (
                        <a
                          key={item.id || `${item.label}-${item.url}`}
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={labelText || item.url}
                          title={labelText || item.url}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/[0.03] text-[#F5F2EB] transition-colors duration-200 hover:border-[#FFE7A0]/50 hover:bg-[#FFE7A0]/10 hover:text-[#FFE7A0]"
                        >
                          <SocialPlatformIcon label={item.label} url={item.url} />
                        </a>
                      )
                    })}
                  </div>
                </div>
              )
            })()}
          </div>
        </div>

        {/* Bottom Studio Bar */}
        <div className="flex flex-col items-start justify-between gap-4 border-t border-white/10 py-6 text-xs text-[#71717A] sm:flex-row sm:items-center">
          <p>© {year} Indranil Roy — CG Sapphire Studio. All rights reserved.</p>
          <p className="font-mono-label tracking-[0.16em] text-[#A1A1AA] uppercase">
            VISUAL · FILM · HARDWARE · WEB
          </p>
        </div>
      </div>
    </footer>
  )
}

