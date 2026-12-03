import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Analytics } from '@vercel/analytics/react'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import DisciplineGallery from './components/DisciplineGallery'
import Home from './pages/Home'
import PostProduction from './pages/PostProduction'
import Contact from './pages/Contact'

const DisciplineProjectDetail = lazy(() => import('./components/DisciplineProjectDetail'))
const PostProductionProject = lazy(() => import('./pages/PostProductionProject'))
const Admin = lazy(() => import('./pages/Admin'))
import { productionConfig } from './data/productionWork'
import { electronicsConfig } from './data/electronicsWork'
import { webDevConfig } from './data/webDevWork'
import { usePortfolioProjects } from './data/portfolioStore'
import { useSiteSettings } from './data/siteSettingsStore'

function ScrollToTop() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (pathname === '/cv-documents' || pathname === '/cv' || hash) return
    window.scrollTo(0, 0)
  }, [pathname, hash])

  return null
}

function SiteHeadSync() {
  const { pathname } = useLocation()
  const settings = useSiteSettings()

  useEffect(() => {
    const seo = settings.site_seo
    if (!seo) return
    const override = seo.pageOverrides?.[pathname]
    const nextTitle = override?.title || seo.defaultTitle
    if (nextTitle) document.title = nextTitle

    const metaDesc = document.querySelector('meta[name="description"]')
    const descContent = override?.description || seo.metaDescription
    if (descContent) {
      if (metaDesc) {
        metaDesc.setAttribute('content', descContent)
      } else {
        const meta = document.createElement('meta')
        meta.name = 'description'
        meta.content = descContent
        document.head.appendChild(meta)
      }
    }
  }, [pathname, settings])

  return null
}

function withFooter(element) {
  return (
    <>
      {element}
      <Footer />
    </>
  )
}

function isDisciplineHidden(disciplineKey, homeContent) {
  if (disciplineKey === 'electronics' && homeContent?.showElectronics === false) return true
  if (disciplineKey === 'web-dev' && homeContent?.showWebDev === false) return true
  return false
}

function DisciplineGalleryRoute({ disciplineKey, config, basePath }) {
  const { home_content: homeContent } = useSiteSettings()
  const projects = usePortfolioProjects(disciplineKey)
  if (isDisciplineHidden(disciplineKey, homeContent)) {
    return <Navigate to="/" replace />
  }
  return <DisciplineGallery config={config} projects={projects} basePath={basePath} />
}

function DisciplineDetailRoute({ disciplineKey, config, basePath }) {
  const { home_content: homeContent } = useSiteSettings()
  const projects = usePortfolioProjects(disciplineKey, { includeUnlisted: true })
  if (isDisciplineHidden(disciplineKey, homeContent)) {
    return <Navigate to="/" replace />
  }
  return <DisciplineProjectDetail config={config} projects={projects} basePath={basePath} />
}

function AppShell() {
  const { pathname } = useLocation()
  const isAdminRoute = pathname.startsWith('/admin')

  return (
    <>
      <ScrollToTop />
      <SiteHeadSync />
      {!isAdminRoute && <Navbar />}
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#F5F2EB] text-xs tracking-[0.2em] text-[#52525B] uppercase">
            Loading...
          </div>
        }
      >
        <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/cv" element={<Home openCvOnMount />} />
        <Route path="/cv-documents" element={<Home openCvOnMount />} />

        <Route path="/post-production" element={withFooter(<PostProduction />)} />
        <Route path="/post-production/:slug" element={withFooter(<PostProductionProject />)} />

        <Route
          path="/production"
          element={withFooter(
            <DisciplineGalleryRoute
              disciplineKey="production"
              config={productionConfig}
              basePath="/production"
            />
          )}
        />
        <Route
          path="/production/:slug"
          element={withFooter(
            <DisciplineDetailRoute
              disciplineKey="production"
              config={productionConfig}
              basePath="/production"
            />
          )}
        />

        <Route
          path="/electronics"
          element={withFooter(
            <DisciplineGalleryRoute
              disciplineKey="electronics"
              config={electronicsConfig}
              basePath="/electronics"
            />
          )}
        />
        <Route
          path="/electronics/:slug"
          element={withFooter(
            <DisciplineDetailRoute
              disciplineKey="electronics"
              config={electronicsConfig}
              basePath="/electronics"
            />
          )}
        />

        <Route
          path="/web-dev"
          element={withFooter(
            <DisciplineGalleryRoute
              disciplineKey="web-dev"
              config={webDevConfig}
              basePath="/web-dev"
            />
          )}
        />
        <Route
          path="/web-dev/:slug"
          element={withFooter(
            <DisciplineDetailRoute
              disciplineKey="web-dev"
              config={webDevConfig}
              basePath="/web-dev"
            />
          )}
        />

        <Route
          path="/web-development"
          element={withFooter(
            <DisciplineGalleryRoute
              disciplineKey="web-dev"
              config={webDevConfig}
              basePath="/web-development"
            />
          )}
        />
        <Route
          path="/web-development/:slug"
          element={withFooter(
            <DisciplineDetailRoute
              disciplineKey="web-dev"
              config={webDevConfig}
              basePath="/web-development"
            />
          )}
        />

        <Route path="/contact" element={withFooter(<Contact />)} />
        <Route path="/admin/*" element={<Admin />} />
        </Routes>
      </Suspense>
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
      <Analytics />
    </BrowserRouter>
  )
}
