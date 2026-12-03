import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import {
  CONTACT_UPDATED_EVENT,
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
          <div className="grid grid-cols-2 gap-8 lg:col-span-5 lg:pl-6">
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

