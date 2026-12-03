import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { SELECTED_WORK_ROWS } from '../data/selectedWork'
import {
  fetchPortfolioFromSupabase,
  getPortfolioMap,
  PORTFOLIO_UPDATED_EVENT,
} from '../data/portfolioStore'
import {
  extractYouTubeId,
  getVideoEmbedInfo,
  getYouTubeThumbnailUrl,
} from '../lib/mediaUtils'
import { useSiteSettings } from '../data/siteSettingsStore'

const EASE_OUT = [0.22, 1, 0.36, 1]

const ROW_KEY_MAP = {
  '01': 'post-production',
  '02': 'production',
  '03': 'electronics',
  '04': 'web-dev',
}

function getFeaturedTwo(list = []) {
  const published = list.filter((p) => {
    const vis = p.visibility || (p.published === false ? 'draft' : 'published')
    return vis === 'published'
  })
  const featured = published.filter((p) => p.featured)
  const remaining = published.filter((p) => !p.featured)
  return [...featured, ...remaining].slice(0, 2)
}

function FeaturedProjectCard({ project, idx, route }) {
  const [hovered, setHovered] = useState(false)
  const [imgFailed, setImgFailed] = useState(false)
  const videoRef = useRef(null)

  const rawVideoUrl =
    project.videoUrl ||
    project.video ||
    project.previewVideo ||
    project.hoverHighlight?.previewVideoUrl ||
    ''
  const embed = getVideoEmbedInfo(rawVideoUrl)
  const isDirectVideo = embed.kind === 'video' && Boolean(embed.src)
  const ytId = !isDirectVideo ? extractYouTubeId(rawVideoUrl) : null
  const thumbUrl =
    project.thumbnailUrl ||
    project.thumbnail ||
    (ytId ? getYouTubeThumbnailUrl(rawVideoUrl) : '')

  const handleEnter = () => {
    setHovered(true)
    if (isDirectVideo && videoRef.current) {
      videoRef.current.play().catch(() => {})
    }
  }

  const handleLeave = () => {
    setHovered(false)
    if (isDirectVideo && videoRef.current) {
      videoRef.current.pause()
      try {
        videoRef.current.currentTime = 0
      } catch {
        // ignore if metadata not loaded yet
      }
    }
  }

  return (
    <Link
      to={`${route}/${project.slug}`}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onFocus={handleEnter}
      onBlur={handleLeave}
      className="group block"
    >
      {/* Clean Beveled 16:9 Media Frame */}
      <div className="relative aspect-video w-full overflow-hidden rounded-xl shadow-sm">
        {thumbUrl && !imgFailed ? (
          <img
            src={thumbUrl}
            alt={project.title}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 block h-full w-full scale-[1.04] object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.06]"
          />
        ) : (
          <div
            className="absolute inset-0 bg-[#141418] transition-transform duration-500 ease-out group-hover:scale-[1.02]"
            style={{
              backgroundImage:
                'radial-gradient(circle at 70% 35%, rgba(185, 28, 28, 0.14), transparent 55%), linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
              backgroundSize: '100% 100%, 36px 36px, 36px 36px',
            }}
          />
        )}

        {isDirectVideo && (
          <video
            ref={videoRef}
            src={embed.src}
            poster={thumbUrl || undefined}
            muted
            loop
            playsInline
            preload="metadata"
            className={`pointer-events-none absolute inset-0 block h-full w-full object-cover object-center transition-opacity duration-300 ${
              hovered ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}

        {!isDirectVideo && ytId && hovered && (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&mute=1&controls=0&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&fs=0&playsinline=1&loop=1&playlist=${ytId}`}
            title={`${project.title} preview`}
            allow="autoplay; encrypted-media; picture-in-picture"
            className="pointer-events-none absolute inset-0 block h-full w-full scale-[1.38] border-0"
          />
        )}

        <div
          className={`relative z-10 flex items-center justify-between p-4 transition-opacity duration-200 md:p-5 ${
            hovered && (isDirectVideo || ytId) ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <span className="font-mono-label text-xs tracking-[0.18em] text-[#F5F2EB]/60">
            {String(idx + 1).padStart(2, '0')}
          </span>
          <span className="font-mono-label border border-white/10 bg-black/35 px-2.5 py-1 text-[11px] tracking-[0.14em] text-[#F5F2EB]/75 uppercase">
            {project.category}
          </span>
        </div>
      </div>

      <h4 className="mt-4 text-lg font-medium text-[#111114] transition-colors duration-200 group-hover:text-[#991B1B] md:text-xl">
        {project.title}
      </h4>
      <p className="mt-1 text-sm text-[#52525B]">{project.summary}</p>
    </Link>
  )
}

export default function SelectedWork() {
  const [portfolioMap, setPortfolioMap] = useState(() => getPortfolioMap())
  const { home_content: homeContent } = useSiteSettings()

  const visibleRows = SELECTED_WORK_ROWS.filter((row) => {
    const key = ROW_KEY_MAP[row.index]
    if (key === 'electronics' && homeContent?.showElectronics === false) return false
    if (key === 'web-dev' && homeContent?.showWebDev === false) return false
    return true
  })

  useEffect(() => {
    const sync = () => setPortfolioMap(getPortfolioMap())
    window.addEventListener(PORTFOLIO_UPDATED_EVENT, sync)
    window.addEventListener('storage', sync)

    fetchPortfolioFromSupabase().catch(() => {})

    return () => {
      window.removeEventListener(PORTFOLIO_UPDATED_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  return (
    <section
      id="selected-work"
      aria-label="Selected Work"
      className="scroll-mt-24 border-t border-black/10 bg-[#F5F2EB] py-24 text-[#111114] md:py-32"
    >
      <div className="mx-auto max-w-[1440px] px-6 md:px-14">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.12 }}
          transition={{ duration: 0.65, ease: EASE_OUT }}
          className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end"
        >
          <div>
            <p className="font-mono-label text-xs tracking-[0.22em] text-[#991B1B] uppercase">
              01 // SELECTED WORK
            </p>
            <h2 className="font-editorial mt-3 text-4xl leading-[1.08] font-medium md:text-5xl lg:text-[52px]">
              Selected work across
              <br />
              <span className="italic">every discipline</span>
              <span className="text-[#991B1B]">.</span>
            </h2>
          </div>

          <p className="mt-4 max-w-md text-sm leading-relaxed text-[#52525B] md:text-base lg:mt-0">
            Featured highlights across visual post-production, camera work, hardware engineering,
            and web builds.
          </p>
        </motion.div>

        {/* Stacked Category Rows */}
        <div className="mt-16 space-y-16 md:space-y-20">
          {visibleRows.map((row) => {
            const disciplineKey = ROW_KEY_MAP[row.index]
            const featuredProjects = getFeaturedTwo(portfolioMap[disciplineKey] || [])

            return (
              <motion.div
                key={row.index}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.6, ease: EASE_OUT }}
                className="border-t border-black/10 pt-10 md:pt-12"
              >
                {/* Row Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                  <div>
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono-label text-xs font-medium tracking-[0.16em] text-[#991B1B]">
                        {row.index}
                      </span>
                      <h3 className="text-2xl font-medium tracking-tight text-[#111114] md:text-3xl">
                        {row.title}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-[#6B7280] md:text-sm">{row.subLabel}</p>
                  </div>

                  <Link
                    to={row.route}
                    className="group inline-flex shrink-0 items-center gap-1.5 text-sm font-medium whitespace-nowrap text-[#111114] transition-colors duration-200 hover:text-[#991B1B]"
                  >
                    <span>{row.seeAllLabel}</span>
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                </div>

                {/* 2-Column Project Card Grid */}
                {featuredProjects.length > 0 ? (
                  <div className="mt-7 grid grid-cols-1 gap-7 md:grid-cols-2 lg:gap-9">
                    {featuredProjects.map((project, idx) => (
                      <FeaturedProjectCard
                        key={project.id}
                        project={project}
                        idx={idx}
                        route={row.route}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="mt-7 rounded-lg border border-black/10 bg-[#EAE5DA]/45 px-6 py-8 text-sm text-[#52525B]">
                    No published projects in this discipline yet.
                  </div>
                )}
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
