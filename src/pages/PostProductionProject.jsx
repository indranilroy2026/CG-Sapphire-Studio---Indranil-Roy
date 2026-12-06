import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Film, Image as ImageIcon, Play, X } from 'lucide-react'
import { usePortfolioProjects } from '../data/portfolioStore'
import { useSiteSettings } from '../data/siteSettingsStore'
import {
  extractYouTubeId,
  getVideoEmbedInfo,
  sanitizeRichHtml,
} from '../lib/mediaUtils'
import PostProductionCard from '../components/PostProductionCard'

const EASE_OUT = [0.22, 1, 0.36, 1]

function ProjectBlock({ block }) {
  if (block.type === 'text') {
    const cleanHtml = sanitizeRichHtml(block.body || '')
    return (
      <div className="border-t border-[#111114]/10 pt-8">
        {block.title && (
          <h3 className="font-editorial text-2xl font-medium text-[#111114] md:text-3xl">
            {block.title}
          </h3>
        )}
        {cleanHtml && (
          <div
            dangerouslySetInnerHTML={{ __html: cleanHtml }}
            className="mt-3 w-full text-base leading-relaxed text-[#27272A] [&_a]:text-[#785308] [&_a]:underline [&_a]:underline-offset-4 [&_a]:transition-colors hover:[&_a]:text-[#111114] [&_h1]:font-editorial [&_h1]:text-3xl [&_h1]:font-medium [&_h1]:text-[#111114] [&_h1]:my-2 [&_h2]:font-editorial [&_h2]:text-2xl [&_h2]:font-medium [&_h2]:text-[#111114] [&_h2]:my-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-[#111114] [&_h3]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-2"
          />
        )}
      </div>
    )
  }

  if (block.type === 'image') {
    return (
      <figure className="border-t border-[#111114]/10 pt-8">
        {block.title && (
          <h3 className="font-editorial mb-4 text-2xl font-medium text-[#111114] md:text-3xl">
            {block.title}
          </h3>
        )}
        <div className="relative aspect-[16/9] w-full overflow-hidden border border-[#111114]/12 bg-[#141418]">
          {block.mediaUrl ? (
            <img
              src={block.mediaUrl}
              alt={block.title || block.caption || 'Project breakdown frame'}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className="flex h-full w-full flex-col items-center justify-center gap-3 text-[#F5F2EB]/60"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 50% 45%, rgba(255, 231, 160, 0.08), transparent 60%), linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
                backgroundSize: '100% 100%, 40px 40px, 40px 40px',
              }}
            >
              <ImageIcon className="h-6 w-6 text-[#FFE7A0]/70" strokeWidth={1.5} />
              <span className="font-mono-label text-xs tracking-[0.18em] uppercase">
                Still Frame Placeholder
              </span>
            </div>
          )}
        </div>
        {block.caption && (
          <figcaption className="mt-3 text-sm text-[#52525B]">{block.caption}</figcaption>
        )}
      </figure>
    )
  }

  if (block.type === 'video') {
    return (
      <figure className="border-t border-[#111114]/10 pt-8">
        {block.title && (
          <h3 className="font-editorial mb-4 text-2xl font-medium text-[#111114] md:text-3xl">
            {block.title}
          </h3>
        )}
        <div className="relative aspect-video max-h-[72svh] w-full overflow-hidden rounded-lg border border-[#111114]/12 bg-[#141418] lg:max-h-[calc(100svh-11.5rem)]">
          {block.mediaUrl ? (() => {
            const embed = getVideoEmbedInfo(block.mediaUrl)
            if (embed.kind === 'iframe') {
              return (
                <iframe
                  key={embed.src}
                  src={embed.src}
                  title={block.title || block.caption || 'Project breakdown clip'}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              )
            }
            return (
              <video
                src={block.mediaUrl}
                controls
                playsInline
                preload="metadata"
                className="h-full w-full object-cover"
              />
            )
          })() : (
            <div
              className="flex h-full w-full flex-col items-center justify-center gap-3 text-[#F5F2EB]/60"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 50% 45%, rgba(255, 231, 160, 0.08), transparent 60%), linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
                backgroundSize: '100% 100%, 40px 40px, 40px 40px',
              }}
            >
              <Film className="h-6 w-6 text-[#FFE7A0]/70" strokeWidth={1.5} />
              <span className="font-mono-label text-xs tracking-[0.18em] uppercase">
                Inline Video Breakdown
              </span>
            </div>
          )}
        </div>
        {block.caption && (
          <figcaption className="mt-3 text-sm text-[#52525B]">{block.caption}</figcaption>
        )}
      </figure>
    )
  }

  return null
}

export default function PostProductionProject() {
  const { slug } = useParams()
  const heroVideoRef = useRef(null)
  const [videoFailed, setVideoFailed] = useState(false)
  const projects = usePortfolioProjects('post-production', { includeUnlisted: true })
  const { site_seo: siteSeo } = useSiteSettings()

  const project = useMemo(
    () => projects.find((p) => p.slug === slug),
    [projects, slug]
  )

  useEffect(() => {
    if (!project) return
    const template = siteSeo?.titleTemplate || '%s — CG Sapphire Studio'
    document.title = template.includes('%s')
      ? template.replace('%s', project.title)
      : `${project.title} — CG Sapphire Studio`

    const desc = project.summary || project.description || siteSeo?.metaDescription || ''
    if (desc) {
      let meta = document.querySelector('meta[name="description"]')
      if (meta) {
        meta.setAttribute('content', desc)
      } else {
        meta = document.createElement('meta')
        meta.name = 'description'
        meta.content = desc
        document.head.appendChild(meta)
      }
    }
  }, [project, siteSeo])

  useEffect(() => {
    const videoEl = heroVideoRef.current
    if (!videoEl) return
    videoEl.defaultMuted = false
    videoEl.muted = false
    const playPromise = videoEl.play?.()
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Ignore browser autoplay block when unmuted; user can press play with sound enabled
      })
    }
  }, [project?.id, project?.videoUrl])

  const similarProjects = useMemo(() => {
    if (!project) return []
    const byId = new Map(projects.map((p) => [p.id, p]))
    const picked = []

    if (Array.isArray(project.recommendedIds)) {
      for (const id of project.recommendedIds) {
        const candidate = byId.get(id)
        if (candidate && candidate.id !== project.id) {
          picked.push(candidate)
        }
      }
    }

    if (picked.length < 3) {
      const sameCategory = projects.filter(
        (p) => p.id !== project.id && p.category === project.category && !picked.includes(p)
      )
      const others = projects.filter(
        (p) => p.id !== project.id && p.category !== project.category && !picked.includes(p)
      )
      picked.push(...sameCategory, ...others)
    }

    return picked.slice(0, 3)
  }, [projects, project])

  if (!project) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-[#F5F2EB] px-6 pt-24 text-center text-[#111114]">
        <p className="font-mono-label text-xs tracking-[0.22em] text-[#785308] uppercase">
          01 // POST PRODUCTION
        </p>
        <h1 className="font-editorial mt-3 text-4xl font-medium md:text-5xl">
          Project not found
        </h1>
        <Link
          to="/post-production"
          className="mt-6 inline-flex items-center gap-2 rounded-[4px] bg-[#FFE7A0] px-5 py-2.5 text-sm font-medium text-[#111114] transition-colors hover:bg-[#FFECB5]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Post Production
        </Link>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#F5F2EB] pt-24 pb-24 text-[#111114] md:pt-28 md:pb-28">
      <div className="w-full px-6 md:px-14">
        <div className="mx-auto w-full max-w-[calc((100svh-11.5rem)*16/9)]">
        {/* Top Action Bar */}
        <div className="mb-6 flex items-center justify-between border-b border-[#111114]/10 pb-4">
          <Link
            to="/post-production"
            className="group inline-flex items-center gap-2 text-sm font-medium text-[#111114] transition-colors hover:text-[#785308]"
          >
            <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-1" />
            <span>Back to Post Production</span>
          </Link>

          <Link
            to="/post-production"
            aria-label="Close project"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#111114]/15 bg-[#FFF6DD] text-[#111114] transition-colors hover:bg-[#FFE7A0]"
          >
            <X className="h-4 w-4" />
          </Link>
        </div>

        {/* Dominant 16:9 Main Video Player */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: EASE_OUT }}
          className="relative mx-auto aspect-video max-h-[72svh] w-full max-w-[calc((100svh-11.5rem)*16/9)] overflow-hidden rounded-lg border border-[#111114]/12 bg-[#141418] lg:max-h-[calc(100svh-11.5rem)]"
        >
          {(() => {
            const rawVideoUrl =
              project.videoUrl ||
              project.video ||
              project.previewVideo ||
              project.hoverHighlight?.previewVideoUrl ||
              ''
            const embed = getVideoEmbedInfo(rawVideoUrl)
            const ytId = extractYouTubeId(rawVideoUrl)

            if (embed.kind === 'video' && !videoFailed) {
              return (
                <video
                  ref={heroVideoRef}
                  key={embed.src}
                  src={embed.src}
                  poster={project.thumbnailUrl || undefined}
                  controls
                  playsInline
                  autoPlay
                  muted={false}
                  preload="metadata"
                  onError={() => setVideoFailed(true)}
                  className="h-full w-full object-cover"
                />
              )
            }
            if (ytId) {
              return (
                <iframe
                  key={ytId}
                  src={`https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&mute=0&playsinline=1&rel=0&modestbranding=1`}
                  title={project.title}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  className="h-full w-full scale-100 border-0"
                  allowFullScreen
                />
              )
            }
            if (embed.kind === 'iframe') {
              return (
                <iframe
                  src={embed.src}
                  title={project.title}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  className="h-full w-full scale-100 border-0"
                  allowFullScreen
                />
              )
            }
            if (project.thumbnailUrl) {
              return (
                <img
                  src={project.thumbnailUrl}
                  alt={project.title}
                  className="h-full w-full object-cover"
                />
              )
            }
            return (
              <div
                className="flex h-full w-full flex-col items-center justify-center gap-4 text-[#F5F2EB]"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 50% 45%, rgba(255, 231, 160, 0.11), transparent 58%), linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
                  backgroundSize: '100% 100%, 44px 44px, 44px 44px',
                }}
              >
                <span className="flex h-16 w-16 items-center justify-center rounded-full border border-[#FFE7A0]/50 bg-[#111114]/80 text-[#FFE7A0]">
                  <Play className="ml-1 h-6 w-6 fill-current" />
                </span>
                <div className="text-center">
                  <p className="font-mono-label text-xs tracking-[0.2em] text-[#FFE7A0] uppercase">
                    Main 16:9 Master Player
                  </p>
                  <p className="font-mono-label mt-1 text-xs text-[#F5F2EB]/60">
                    {project.duration} · {project.category}
                  </p>
                </div>
              </div>
            )
          })()}
        </motion.div>

        {/* Title, Badges & Description */}
        <div className="mt-8 border-b border-[#111114]/10 pb-10">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono-label text-xs tracking-[0.18em] text-[#785308] uppercase">
              {project.category}
            </span>
            <span className="text-[#111114]/25">·</span>
            <span className="font-mono-label text-xs tracking-[0.14em] text-[#785308]">
              {project.duration}
            </span>
          </div>

          <h1 className="font-editorial mt-3 text-3xl leading-[1.08] font-medium text-[#111114] md:text-5xl">
            {project.title}
          </h1>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {(project.tags?.length ? project.tags : project.cardBadges || []).map((tag) => (
              <span
                key={tag}
                className="font-mono-label rounded-[3px] bg-[#FFECB5] px-2.5 py-1 text-xs font-medium tracking-[0.06em] text-[#111114]"
              >
                {tag}
              </span>
            ))}
          </div>

          {project.description && (
            <p
              dangerouslySetInnerHTML={{
                __html: sanitizeRichHtml(project.description || ''),
              }}
              className="mt-6 w-full text-base leading-relaxed text-[#27272A] md:text-lg [&_a]:text-[#785308] [&_a]:underline [&_a]:underline-offset-4 [&_a]:transition-colors hover:[&_a]:text-[#111114]"
            />
          )}
        </div>

        {/* Modular Inline Blocks */}
        {project.blocks && project.blocks.length > 0 && (
          <div className="mt-10 space-y-12">
            {project.blocks.map((block) => (
              <ProjectBlock key={block.id} block={block} />
            ))}
          </div>
        )}

        {/* Similar Projects 3-Column Row */}
        {similarProjects.length > 0 && (
          <section
            aria-label="Similar Projects"
            className="mt-20 border-t border-[#111114]/10 pt-14"
          >
            <div className="mb-8 flex items-baseline justify-between gap-4">
              <div>
                <p className="font-mono-label text-xs tracking-[0.2em] text-[#785308] uppercase">
                  NEXT IN POST PRODUCTION
                </p>
                <h2 className="font-editorial mt-2 text-3xl font-medium text-[#111114] md:text-4xl">
                  Similar Projects
                </h2>
              </div>

              <Link
                to="/post-production"
                className="text-sm font-medium text-[#111114] underline underline-offset-4 transition-colors hover:text-[#785308]"
              >
                View All
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
              {similarProjects.map((item) => (
                <PostProductionCard key={item.id} project={item} />
              ))}
            </div>
          </section>
        )}
        </div>
      </div>
    </main>
  )
}

