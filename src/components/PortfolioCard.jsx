import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Play } from 'lucide-react'
import {
  extractYouTubeId,
  getVideoEmbedInfo,
  getYouTubeThumbnailUrl,
} from '../lib/mediaUtils'

export default function PortfolioCard({ project, basePath }) {
  const [isHovered, setIsHovered] = useState(false)
  const [imgFailed, setImgFailed] = useState(false)
  const videoRef = useRef(null)

  const highlight = project.hoverHighlight
  const rawVideoUrl =
    project.videoUrl ||
    project.video ||
    project.previewVideo ||
    highlight?.previewVideoUrl ||
    ''
  const embed = getVideoEmbedInfo(rawVideoUrl)
  const isDirectVideo = embed.kind === 'video' && Boolean(embed.src)
  const ytId = !isDirectVideo ? extractYouTubeId(rawVideoUrl) : null
  const hasHoverPlayback = isDirectVideo || Boolean(ytId)
  const thumbUrl =
    project.thumbnailUrl ||
    project.thumbnail ||
    (ytId ? getYouTubeThumbnailUrl(rawVideoUrl) : '')

  useEffect(() => {
    const video = videoRef.current
    if (!video || !isDirectVideo) return

    const start = highlight?.startSeconds ?? 0
    const end = highlight?.endSeconds ?? start + 6

    const handleTimeUpdate = () => {
      if (end > start && video.currentTime >= end) {
        video.currentTime = start
      }
    }

    if (isHovered) {
      try {
        video.currentTime = start
      } catch {
        // ignore if metadata not loaded yet
      }
      video.play().catch(() => {})
      video.addEventListener('timeupdate', handleTimeUpdate)
    } else {
      video.pause()
      try {
        video.currentTime = start
      } catch {
        // ignore if metadata not loaded yet
      }
    }

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate)
    }
  }, [isHovered, isDirectVideo, highlight?.startSeconds, highlight?.endSeconds])

  const softwareList = project.cardBadges?.slice(0, 3).join(', ')

  return (
    <Link
      to={`${basePath}/${project.slug}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsHovered(true)}
      onBlur={() => setIsHovered(false)}
      className="group block"
    >
      {/* 16:9 Widescreen Frame */}
      <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-[#141418] shadow-sm">
        {thumbUrl && !imgFailed ? (
          <img
            src={thumbUrl}
            alt={project.title}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="block h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
          />
        ) : (
          <div
            className="absolute inset-0 transition-transform duration-500 ease-out group-hover:scale-[1.02]"
            style={{
              backgroundImage:
                'radial-gradient(circle at 72% 35%, rgba(255, 231, 160, 0.09), transparent 56%), linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
              backgroundSize: '100% 100%, 36px 36px, 36px 36px',
            }}
          />
        )}

        {/* Direct Video Hover Preview */}
        {isDirectVideo && (
          <video
            ref={videoRef}
            src={embed.src}
            poster={thumbUrl || undefined}
            muted
            loop
            playsInline
            preload="metadata"
            className={`pointer-events-none absolute inset-0 block h-full w-full object-cover transition-opacity duration-300 ${
              isHovered ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}

        {/* YouTube Hover Preview */}
        {!isDirectVideo && ytId && isHovered && (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&mute=1&controls=0&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&fs=0&playsinline=1&loop=1&playlist=${ytId}`}
            title={`${project.title} preview`}
            allow="autoplay; encrypted-media; picture-in-picture"
            className="pointer-events-none absolute inset-0 block h-full w-full scale-100 border-0"
          />
        )}

        {/* Subtle Play Indicator (hidden while hover video plays) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 flex items-center justify-center transition-opacity duration-200 ${
            isHovered && !hasHoverPlayback ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#FFE7A0]/50 bg-[#111114]/75 text-[#FFE7A0] backdrop-blur-xs">
            <Play className="ml-0.5 h-4 w-4 fill-current" />
          </span>
        </div>

        {/* Bottom-Right Duration Pill */}
        <span
          className={`font-mono-label absolute right-3 bottom-3 z-10 rounded bg-[#111114]/80 px-2 py-0.5 text-[11px] font-medium tracking-[0.08em] text-[#F5F2EB] backdrop-blur-xs transition-opacity duration-200 ${
            isHovered && hasHoverPlayback ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {project.duration}
        </span>
      </div>

      {/* Uppercase Title */}
      <h3 className="mt-4 text-base font-semibold tracking-[0.03em] text-[#111114] uppercase transition-colors duration-200 group-hover:text-[#8C6218] md:text-[17px]">
        {project.title}
      </h3>

      {/* Inline Discipline & Tool Line */}
      <p className="mt-1 text-xs leading-snug md:text-[13px]">
        <span className="font-medium text-[#A67C2E] uppercase">{project.category}</span>
        {softwareList && (
          <>
            <span className="mx-1.5 text-[#111114]/35">•</span>
            <span className="text-[#6E3B2E]">{softwareList}</span>
          </>
        )}
      </p>

      {/* Hairline Rule & Concise Summary */}
      <div className="my-2.5 border-b border-[#111114]/15" />
      <p className="text-[14px] leading-relaxed text-[#3F3F46]">{project.summary}</p>
    </Link>
  )
}

