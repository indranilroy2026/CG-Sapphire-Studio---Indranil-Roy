import { useEffect, useState } from 'react'
import { Image as ImageIcon, X, ZoomIn } from 'lucide-react'
import { getVideoEmbedInfo, sanitizeRichHtml } from '../lib/mediaUtils'

const RICH_TEXT_CLASSES =
  'w-full text-base leading-relaxed text-[#27272A] [&_a]:text-[#785308] [&_a]:underline [&_a]:underline-offset-4 [&_a]:transition-colors hover:[&_a]:text-[#111114] [&_h1]:font-editorial [&_h1]:text-3xl [&_h1]:font-medium [&_h1]:text-[#111114] [&_h1]:my-2 [&_h2]:font-editorial [&_h2]:text-2xl [&_h2]:font-medium [&_h2]:text-[#111114] [&_h2]:my-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-[#111114] [&_h3]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-2'

export function ImageLightbox({ image, onClose }) {
  useEffect(() => {
    if (!image) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [image, onClose])

  if (!image?.src) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={image.alt || 'Full-screen image preview'}
      onClick={onClose}
      className="fixed inset-0 z-[100] flex h-[100svh] w-screen flex-col items-center justify-center bg-black/92 p-3 backdrop-blur-sm sm:p-6"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close full-screen preview"
        className="fixed top-5 right-5 z-10 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/55 text-[#F5F2EB] transition-colors hover:bg-white/15"
      >
        <X className="h-5 w-5" />
      </button>

      <div
        onClick={(e) => e.stopPropagation()}
        className="flex flex-col items-center justify-center"
      >
        <img
          src={image.src}
          alt={image.alt || 'Project frame'}
          className="h-auto max-h-[88svh] w-auto max-w-[94vw] rounded-lg border border-white/10 object-contain shadow-2xl"
        />
        {image.caption && (
          <p className="mt-3 max-w-3xl text-center text-sm text-[#D4D4D8]">
            {image.caption}
          </p>
        )}
      </div>
    </div>
  )
}

function ZoomableImage({ src, alt, caption, onOpenLightbox }) {
  const [imgFailed, setImgFailed] = useState(false)

  useEffect(() => {
    setImgFailed(false)
  }, [src])

  if (imgFailed) return null

  if (!src) {
    return (
      <div
        className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-3 rounded-lg border border-[#111114]/12 bg-[#141418] text-[#F5F2EB]/60"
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
    )
  }

  return (
    <button
      type="button"
      onClick={() => onOpenLightbox?.({ src, alt, caption })}
      className="group relative block w-full cursor-zoom-in overflow-hidden rounded-lg border border-[#111114]/12 bg-transparent text-left transition-colors hover:border-[#785308]/45"
      aria-label={`View full-screen: ${alt || 'Project frame'}`}
    >
      <img
        src={src}
        alt={alt || 'Project frame'}
        loading="lazy"
        onError={() => setImgFailed(true)}
        className="block h-auto w-full object-contain transition-opacity duration-200 group-hover:opacity-95"
      />
      <span className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-medium text-[#F5F2EB] opacity-0 transition-opacity duration-200 group-hover:opacity-100">
        <ZoomIn className="h-3 w-3" />
        <span>Expand</span>
      </span>
    </button>
  )
}

export default function ProjectBreakdownBlock({ block, onOpenLightbox }) {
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
            className={`mt-3 ${RICH_TEXT_CLASSES}`}
          />
        )}
      </div>
    )
  }

  if (block.type === 'image') {
    const layout = block.layout || 'single'
    const primarySrc = block.mediaUrl || block.url || block.imageUrl || ''
    const secondarySrc =
      block.secondaryMediaUrl ||
      block.secondaryUrl ||
      block.secondUrl ||
      (Array.isArray(block.images) ? block.images[1] : '') ||
      ''
    const primaryCaption = block.caption || ''
    const secondaryCaption = block.secondaryCaption || block.caption2 || ''
    const richBody = block.body || block.text || ''

    return (
      <figure className="border-t border-[#111114]/10 pt-8">
        {block.title && (
          <h3 className="font-editorial mb-4 text-2xl font-medium text-[#111114] md:text-3xl">
            {block.title}
          </h3>
        )}

        {layout === 'two-column' ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {primarySrc && (
              <div>
                <ZoomableImage
                  src={primarySrc}
                  alt={block.title || primaryCaption || 'Project frame 1'}
                  caption={primaryCaption}
                  onOpenLightbox={onOpenLightbox}
                />
                {primaryCaption && (
                  <figcaption className="mt-2.5 text-sm text-[#52525B]">
                    {primaryCaption}
                  </figcaption>
                )}
              </div>
            )}
            {secondarySrc && (
              <div>
                <ZoomableImage
                  src={secondarySrc}
                  alt={block.title || secondaryCaption || 'Project frame 2'}
                  caption={secondaryCaption}
                  onOpenLightbox={onOpenLightbox}
                />
                {secondaryCaption && (
                  <figcaption className="mt-2.5 text-sm text-[#52525B]">
                    {secondaryCaption}
                  </figcaption>
                )}
              </div>
            )}
          </div>
        ) : layout === 'text-left-image-right' ? (
          <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-2">
            <div>
              {richBody ? (
                <div
                  dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(richBody) }}
                  className={RICH_TEXT_CLASSES}
                />
              ) : (
                <p className="text-sm text-[#52525B]">No breakdown text added yet.</p>
              )}
            </div>
            <div>
              <ZoomableImage
                src={primarySrc}
                alt={block.title || primaryCaption || 'Project frame'}
                caption={primaryCaption}
                onOpenLightbox={onOpenLightbox}
              />
              {primaryCaption && (
                <figcaption className="mt-2.5 text-sm text-[#52525B]">
                  {primaryCaption}
                </figcaption>
              )}
            </div>
          </div>
        ) : layout === 'image-left-caption-right' ? (
          <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12">
            <div className="md:col-span-7">
              <ZoomableImage
                src={primarySrc}
                alt={block.title || primaryCaption || 'Project frame'}
                caption={primaryCaption}
                onOpenLightbox={onOpenLightbox}
              />
            </div>
            <div className="md:col-span-5">
              {primaryCaption && (
                <figcaption
                  dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(primaryCaption) }}
                  className={RICH_TEXT_CLASSES}
                />
              )}
            </div>
          </div>
        ) : (
          <>
            <ZoomableImage
              src={primarySrc}
              alt={block.title || primaryCaption || 'Project frame'}
              caption={primaryCaption}
              onOpenLightbox={onOpenLightbox}
            />
            {primaryCaption && (
              <figcaption className="mt-3 text-sm text-[#52525B]">{primaryCaption}</figcaption>
            )}
          </>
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
          {block.mediaUrl ? (
            (() => {
              const embed = getVideoEmbedInfo(block.mediaUrl)
              if (embed.kind === 'iframe') {
                return (
                  <iframe
                    key={embed.src}
                    src={embed.src}
                    title={block.title || block.caption || 'Project clip'}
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
            })()
          ) : (
            <div
              className="flex h-full w-full flex-col items-center justify-center gap-3 text-[#F5F2EB]/60"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 50% 45%, rgba(255, 231, 160, 0.08), transparent 60%), linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
                backgroundSize: '100% 100%, 40px 40px, 40px 40px',
              }}
            >
              <span className="font-mono-label text-xs tracking-[0.18em] uppercase">
                Breakdown Clip Placeholder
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

