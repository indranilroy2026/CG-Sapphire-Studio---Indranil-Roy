import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Analytics } from '@vercel/analytics/react'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import CustomCursor from './components/CustomCursor'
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
import {
  DEFAULT_OG_TITLE,
  resolveOgImageUrl,
  resolveOgTitle,
  useEffectSettings,
} from './utils/effectSettings'

function ScrollToTop() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (pathname === '/cv-documents' || pathname === '/cv' || hash) return
    window.scrollTo(0, 0)
  }, [pathname, hash])

  return null
}

function upsertMetaTag(key, content, attr = 'name') {
  if (!content || typeof document === 'undefined') return
  let tag = document.querySelector(`meta[${attr}="${key}"]`)
  if (tag) {
    tag.setAttribute('content', content)
  } else {
    tag = document.createElement('meta')
    tag.setAttribute(attr, key)
    tag.setAttribute('content', content)
    document.head.appendChild(tag)
  }
}

function upsertCanonicalLink(href) {
  if (!href || typeof document === 'undefined') return
  let link = document.querySelector('link[rel="canonical"]')
  if (link) {
    link.setAttribute('href', href)
  } else {
    link = document.createElement('link')
    link.rel = 'canonical'
    link.href = href
    document.head.appendChild(link)
  }
}

function SiteHeadSync() {
  const { pathname } = useLocation()
  const settings = useSiteSettings()
  const [effectSettings] = useEffectSettings()

  useEffect(() => {
    const isAdmin = pathname.startsWith('/admin')
    upsertMetaTag('robots', isAdmin ? 'noindex, nofollow' : 'index, follow')

    const canonicalBase = (
      settings.seo?.canonicalDomain ||
      (typeof window !== 'undefined' ? window.location.origin : '') ||
      'https://cg-sapphire-studio.vercel.app'
    ).replace(/\/$/, '')

    if (!isAdmin && typeof window !== 'undefined') {
      const origin = window.location.origin || 'https://cg-sapphire-studio.vercel.app'
      const canonicalPath =
        pathname === '/cv' ? '/cv-documents' : pathname === '/web-dev' ? '/web-development' : pathname
      upsertCanonicalLink(`${origin}${canonicalPath}`)
    }

    const resolvedOgImage = resolveOgImageUrl(effectSettings.ogImageUrl)
    const ogImageAbsolute = resolvedOgImage.startsWith('/')
      ? `${canonicalBase}${resolvedOgImage}`
      : resolvedOgImage
    upsertMetaTag('og:image', ogImageAbsolute, 'property')
    upsertMetaTag('twitter:image', ogImageAbsolute, 'name')

    const resolvedOgTitle = resolveOgTitle(effectSettings.ogTitle)
    upsertMetaTag('og:title', resolvedOgTitle, 'property')
    upsertMetaTag('twitter:title', resolvedOgTitle, 'name')

    if (isAdmin) {
      document.title = 'Admin — CG Sapphire Studio'
      return
    }

    const isProjectDetail = /^\/(?:post-production|production|electronics|web-dev|web-development)\/[^/]+/.test(
      pathname
    )
    if (isProjectDetail) return

    const seo = settings.site_seo
    if (!seo) return
    const normalizedPath =
      pathname === '/cv' ? '/cv-documents' : pathname === '/web-dev' ? '/web-development' : pathname
    const override = seo.pageOverrides?.[normalizedPath]
    const nextTitle =
      override?.title ||
      (resolvedOgTitle !== DEFAULT_OG_TITLE
        ? resolvedOgTitle
        : seo.defaultTitle || resolvedOgTitle)
    if (nextTitle) document.title = nextTitle

    const descContent = override?.description || seo.metaDescription
    upsertMetaTag('description', descContent)
  }, [pathname, settings, effectSettings.ogImageUrl, effectSettings.ogTitle])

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
      <CustomCursor />
      <AppShell />
      <Analytics />
    </BrowserRouter>
  )
}
