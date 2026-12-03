import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Hero from '../components/Hero'
import About from '../components/About'
import SelectedWork from '../components/SelectedWork'
import CvStrip from '../components/CvStrip'
import Footer from '../components/Footer'
import CvModal from '../components/CvModal'
import { useSiteSettings } from '../data/siteSettingsStore'

export default function Home({ openCvOnMount = false }) {
  const [cvModalOpen, setCvModalOpen] = useState(openCvOnMount)
  const location = useLocation()
  const navigate = useNavigate()
  const { home_content: homeContent } = useSiteSettings()

  useEffect(() => {
    if (openCvOnMount) {
      setCvModalOpen(true)
    }
  }, [openCvOnMount, location.pathname])

  useEffect(() => {
    if (!location.hash) return
    const targetId = location.hash.replace(/^#/, '')
    const timer = window.setTimeout(() => {
      const el = document.getElementById(targetId)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' })
      }
    }, 60)
    return () => window.clearTimeout(timer)
  }, [location.hash])

  const handleCloseCv = () => {
    setCvModalOpen(false)
    if (location.pathname === '/cv-documents' || location.pathname === '/cv') {
      navigate('/', { replace: true })
    }
  }

  return (
    <>
      <main>
        <Hero />
        {homeContent?.showAbout !== false && <About />}
        {homeContent?.showSelectedWork !== false && <SelectedWork />}
        {homeContent?.showCvStrip !== false && (
          <CvStrip onOpenCv={() => setCvModalOpen(true)} />
        )}
        {homeContent?.showFooter !== false && <Footer />}
      </main>
      <CvModal isOpen={cvModalOpen} onClose={handleCloseCv} />
    </>
  )
}
