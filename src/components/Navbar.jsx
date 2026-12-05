import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { useSiteSettings } from '../data/siteSettingsStore'

const NAV_LINKS = [
  { label: 'Post Production', to: '/post-production' },
  { label: 'Production', to: '/production' },
  { label: 'Electronics', to: '/electronics', settingKey: 'showElectronics' },
  { label: 'Web Dev', to: '/web-development', settingKey: 'showWebDev' },
  { label: 'Contact', to: '/contact' },
]

export default function Navbar() {
  const [overHero, setOverHero] = useState(true)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const { home_content: homeContent } = useSiteSettings()
  const visibleLinks = NAV_LINKS.filter(
    (item) => !item.settingKey || homeContent?.[item.settingKey] !== false
  )
  const isHomeRoute =
    location.pathname === '/' ||
    location.pathname === '/cv' ||
    location.pathname === '/cv-documents'

  useEffect(() => {
    if (!isHomeRoute) {
      setOverHero(false)
      return
    }

    const updateOverHero = () => {
      const heroEl = document.querySelector('section[aria-label="Hero"]')
      if (heroEl) {
        const rect = heroEl.getBoundingClientRect()
        setOverHero(rect.bottom > 72)
      } else {
        setOverHero(window.scrollY < Math.max(0, window.innerHeight - 72))
      }
    }

    updateOverHero()
    window.addEventListener('scroll', updateOverHero, { passive: true })
    window.addEventListener('resize', updateOverHero, { passive: true })
    return () => {
      window.removeEventListener('scroll', updateOverHero)
      window.removeEventListener('resize', updateOverHero)
    }
  }, [isHomeRoute, location.pathname])

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  const showFrosted = !overHero || mobileOpen

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 isolate transition-colors duration-300 ${
        showFrosted
          ? 'bg-[#F5F2EB]/85 backdrop-blur-md'
          : 'bg-transparent backdrop-blur-none'
      }`}
      style={{
        transform: 'translateZ(0)',
        backfaceVisibility: 'hidden',
      }}
    >
      <div className="w-full px-6 lg:px-10 xl:px-12">
        <nav
          aria-label="Primary Navigation"
          className="flex h-16 items-center justify-between border-b border-black/15"
        >
          <Link
            to="/"
            className="shrink-0 whitespace-nowrap text-sm font-bold tracking-[0.22em] text-[#111114] uppercase transition-colors hover:text-[#991B1B] lg:text-[15px] xl:text-[16px]"
          >
            CG SAPPHIRE STUDIO
          </Link>

          {/* Desktop Links (Title Case) */}
          <ul className="hidden items-center gap-7 lg:flex xl:gap-9">
            {visibleLinks.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  className={({ isActive }) =>
                    `shrink-0 whitespace-nowrap text-[15px] font-normal transition-colors duration-200 xl:text-[16px] ${
                      isActive
                        ? 'text-[#991B1B]'
                        : 'text-[#18181B] hover:text-[#991B1B]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex shrink-0 items-center justify-center p-2 text-[#111114] transition-colors hover:text-[#991B1B] lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </nav>
      </div>

      {/* Mobile Slide-down Menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="overflow-hidden border-b border-black/10 bg-[#EDEFF2]/95 backdrop-blur-md lg:hidden"
          >
            <ul className="flex w-full flex-col px-6 py-4">
              {visibleLinks.map((item) => (
                <li key={item.to} className="border-b border-black/5 last:border-b-0">
                  <NavLink
                    to={item.to}
                    className={({ isActive }) =>
                      `block whitespace-nowrap py-3 text-[15px] font-normal transition-colors ${
                        isActive
                          ? 'text-[#991B1B]'
                          : 'text-[#18181B] hover:text-[#991B1B]'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
