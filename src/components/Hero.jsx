import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { useSiteSettings } from '../data/siteSettingsStore'
import {
  useActiveCursorMode,
  useEffectSettings,
} from '../utils/effectSettings'
import { scrollToSection } from '../utils/scrollToSection'

// ============================================================================
// BACKGROUND IMAGE ANCHOR POINT — Edit X% / Y% values below:
//   - Mobile (< 768px): object-[X%_Y%]   (0% 0% = top-left, 100% 100% = bottom-right)
//   - Tablet/Desktop (>= 768px): md:object-center (or md:object-[X%_Y%])
// BACKGROUND IMAGE ANCHOR POINT — Edit X% Y% values below:
//   - Mobile (< 768px): 'X% Y%'  (Note: on tall portrait screens, a landscape
//     BG fills height via object-cover, so X% shifts left/right visibly)
//   - Tablet/Desktop (>= 768px): 'center' or 'X% Y%'
// HERO BACKGROUND & PORTRAIT CONTROLS (Mobile / Tablet / Desktop)
// Edit any anchor point, size, scale, or offset below:
// ============================================================================
const HERO_BG = {
  mobile: { anchor: '71% 80%', scale: 1 },   // < 768px
  tablet: { anchor: '71% 80%', scale: 1 },   // 768px - 1023px (and portrait)
  desktop: { anchor: '71% 80%', scale: 1 },   // >= 1024px landscape
}

const HERO_PORTRAIT = {
  mobile: {
    width: '200%',
    maxWidth: 'none',
    maxHeight: '80svh',
    anchor: 'bottom center',
    offsetX: '0px',
    offsetY: '4px',
  },
  tablet: {
    width: '100%',
    maxWidth: '540px',
    maxHeight: '56svh',
    anchor: 'bottom center',
    offsetX: '0px',
    offsetY: '4px',
  },
  desktop: {
    right: '15%',
    height: '100%',
    maxHeight: '95%',
    anchor: 'bottom center',
    offsetX: '0px',
    offsetY: '2.5%',
  },
}

// ============================================================================
// HERO TEXT BLOCK CONTROLS (Mobile / Tablet / Desktop)
// anchor: 'left' | 'center' | 'right'
// ============================================================================
const HERO_TEXT = {
  mobile: {
    anchor: 'center',
    paddingTop: '5rem',
    paddingLeft: '1.25rem',
    paddingRight: '1.25rem',
    offsetX: '0px',
    offsetY: '0px',
    scale: 1,
    titleSize: 'clamp(3.3rem, 14.5vw, 4.4rem)',
    titleScaleX: 0.86,
    titleScaleY: 1.35,
  },
  tablet: {
    anchor: 'left',
    paddingTop: '7rem',
    paddingLeft: '3.5rem',
    paddingRight: '3.5rem',
    offsetX: '0px',
    offsetY: '0px',
    scale: 1,
    titleSize: 'clamp(4rem, 10vw, 5.4rem)',
    titleScaleX: 1,
    titleScaleY: 1,
  },
  desktop: {
    anchor: 'left',
    paddingTop: '1%',
    paddingLeft: '7%',
    paddingRight: '2rem',
    offsetX: '0px',
    offsetY: '0px',
    scale: 1,
    titleSize: 'clamp(4.8rem, 8.2vw, 8.8rem)',
    titleScaleX: 1,
    titleScaleY: 1.58,
  },
}

const ANCHOR_FLEX = { left: 'flex-start', center: 'center', right: 'flex-end' }
const ANCHOR_ML = { left: '0', center: 'auto', right: 'auto' }
const ANCHOR_MR = { left: 'auto', center: 'auto', right: '0' }

export default function Hero() {
  const sectionRef = useRef(null)
  const { home_content: homeContent } = useSiteSettings()
  const [effectSettings] = useEffectSettings()
  const [activeCursorMode, , toggleCursorMode] = useActiveCursorMode()
  const customHeroImageUrl = homeContent?.heroImageUrl || ''
  const customHeroLandscapeImageUrl = homeContent?.heroLandscapeImageUrl || ''
  const customHeroBgImageUrl = homeContent?.heroBgImageUrl || ''

  useEffect(() => {
    const el = sectionRef.current
    if (!el || typeof window === 'undefined') return

    const coarseMq = window.matchMedia('(pointer: coarse)')
    const reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (coarseMq.matches || reducedMq.matches) {
      el.style.setProperty('--px', '0')
      el.style.setProperty('--py', '0')
      return
    }

    let targetX = 0
    let targetY = 0
    let curX = 0
    let curY = 0
    let rafId = 0

    const tick = () => {
      const dx = targetX - curX
      const dy = targetY - curY
      curX += dx * 0.08
      curY += dy * 0.08

      if (Math.abs(targetX - curX) < 0.0005 && Math.abs(targetY - curY) < 0.0005) {
        curX = targetX
        curY = targetY
        el.style.setProperty('--px', curX.toFixed(4))
        el.style.setProperty('--py', curY.toFixed(4))
        rafId = 0
        return
      }

      el.style.setProperty('--px', curX.toFixed(4))
      el.style.setProperty('--py', curY.toFixed(4))
      rafId = window.requestAnimationFrame(tick)
    }

    const schedule = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const handlePointerMove = (e) => {
      if (e.pointerType === 'touch' || reducedMq.matches) return
      const rect = el.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
      targetX = Math.max(-1, Math.min(1, nx))
      targetY = Math.max(-1, Math.min(1, ny))
      schedule()
    }

    const handleMouseLeave = () => {
      targetX = 0
      targetY = 0
      schedule()
    }

    const handleMotionChange = () => {
      if (reducedMq.matches) {
        targetX = 0
        targetY = 0
        curX = 0
        curY = 0
        if (rafId) {
          window.cancelAnimationFrame(rafId)
          rafId = 0
        }
        el.style.setProperty('--px', '0')
        el.style.setProperty('--py', '0')
      }
    }

    el.addEventListener('pointermove', handlePointerMove, { passive: true })
    el.addEventListener('mouseleave', handleMouseLeave)
    reducedMq.addEventListener?.('change', handleMotionChange)

    return () => {
      el.removeEventListener('pointermove', handlePointerMove)
      el.removeEventListener('mouseleave', handleMouseLeave)
      reducedMq.removeEventListener?.('change', handleMotionChange)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [])

  // Bidirectional smooth scroll between Hero and #about (~350ms)
  useEffect(() => {
    const el = sectionRef.current
    if (!el || typeof window === 'undefined') return

    const reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)')
    let isAutoScrolling = false
    let activeDirection = null // 'down' | 'up' | null
    let cancelActive = null
    let cooldownUntil = 0
    let touchStartY = null

    const getNextSection = () =>
      document.getElementById('about') || el.nextElementSibling

    const getAboutLandingY = () => {
      const nextSection = getNextSection()
      if (!nextSection) return null
      const headerEl = document.querySelector('header')
      const navHeight = headerEl ? headerEl.getBoundingClientRect().height : 64
      return Math.max(
        0,
        window.scrollY + nextSection.getBoundingClientRect().top - navHeight
      )
    }

    const isInsideHero = () => {
      const rect = el.getBoundingClientRect()
      return (
        rect.top <= 4 &&
        rect.bottom > window.innerHeight * 0.45 &&
        window.scrollY < Math.max(80, rect.height * 0.4)
      )
    }

    const isNearAboutTop = () => {
      const aboutY = getAboutLandingY()
      if (aboutY === null) return false
      return (
        window.scrollY > 20 &&
        window.scrollY >= aboutY - 120 &&
        window.scrollY <= aboutY + 120
      )
    }

    const triggerScrollToAbout = () => {
      const nextSection = getNextSection()
      if (!nextSection || reducedMq.matches || isAutoScrolling || Date.now() < cooldownUntil) {
        return
      }
      isAutoScrolling = true
      activeDirection = 'down'
      cooldownUntil = Date.now() + 450
      cancelActive = scrollToSection(nextSection, {
        duration: 350,
        ignoreWheelDirection: 'down',
        onComplete: () => {
          isAutoScrolling = false
          activeDirection = null
          cancelActive = null
        },
        onCancel: () => {
          isAutoScrolling = false
          activeDirection = null
          cancelActive = null
        },
      })
    }

    const triggerScrollToHero = () => {
      if (reducedMq.matches || isAutoScrolling || Date.now() < cooldownUntil) {
        return
      }
      isAutoScrolling = true
      activeDirection = 'up'
      cooldownUntil = Date.now() + 450
      cancelActive = scrollToSection('hero', {
        duration: 350,
        ignoreWheelDirection: 'up',
        onComplete: () => {
          isAutoScrolling = false
          activeDirection = null
          cancelActive = null
        },
        onCancel: () => {
          isAutoScrolling = false
          activeDirection = null
          cancelActive = null
        },
      })
    }

    const handleWheel = (e) => {
      if (reducedMq.matches) return

      if (isAutoScrolling) {
        if (
          (activeDirection === 'down' && e.deltaY < 0) ||
          (activeDirection === 'up' && e.deltaY > 0)
        ) {
          cancelActive?.()
          return
        }
        e.preventDefault()
        return
      }

      if (Date.now() < cooldownUntil) return

      if (e.deltaY > 18 && isInsideHero()) {
        e.preventDefault()
        triggerScrollToAbout()
      } else if (e.deltaY < -18 && isNearAboutTop()) {
        e.preventDefault()
        triggerScrollToHero()
      }
    }

    const handleTouchStart = (e) => {
      if (reducedMq.matches || e.touches.length !== 1) {
        touchStartY = null
        return
      }
      touchStartY = isInsideHero() || isNearAboutTop() ? e.touches[0].clientY : null
    }

    const handleTouchMove = (e) => {
      if (reducedMq.matches || touchStartY === null || e.touches.length !== 1) return
      const deltaY = touchStartY - e.touches[0].clientY

      if (isAutoScrolling) {
        if (
          (activeDirection === 'down' && deltaY < -10) ||
          (activeDirection === 'up' && deltaY > 10)
        ) {
          cancelActive?.()
          touchStartY = null
          return
        }
        e.preventDefault()
        return
      }

      if (Date.now() < cooldownUntil) return

      if (deltaY > 24 && isInsideHero()) {
        e.preventDefault()
        touchStartY = null
        triggerScrollToAbout()
      } else if (deltaY < -24 && isNearAboutTop()) {
        e.preventDefault()
        touchStartY = null
        triggerScrollToHero()
      }
    }

    const handleTouchEnd = () => {
      touchStartY = null
    }

    window.addEventListener('wheel', handleWheel, { passive: false })
    window.addEventListener('touchstart', handleTouchStart, { passive: true })
    window.addEventListener('touchmove', handleTouchMove, { passive: false })
    window.addEventListener('touchend', handleTouchEnd, { passive: true })

    return () => {
      cancelActive?.()
      window.removeEventListener('wheel', handleWheel)
      window.removeEventListener('touchstart', handleTouchStart)
      window.removeEventListener('touchmove', handleTouchMove)
      window.removeEventListener('touchend', handleTouchEnd)
    }
  }, [])

  const handleExploreClick = () => {
    scrollToSection('selected-work')
  }

  const handlePortraitClick = () => {
    if (!effectSettings.heroCursorToggleEnabled) return
    if (typeof window !== 'undefined') {
      const fine = window.matchMedia('(pointer: fine)').matches
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (!fine || reduced) return
    }
    toggleCursorMode()
  }

  return (
    <section
      ref={sectionRef}
      aria-label="Hero"
      className="relative flex min-h-[100svh] w-full flex-col justify-start gap-2 overflow-hidden bg-[#E5E8EC] sm:gap-7 lg:landscape:min-h-screen lg:landscape:flex-row lg:landscape:items-center lg:landscape:gap-0"
      style={{ '--px': 0, '--py': 0 }}
    >
      {/* LAYER 1: Background Artwork Plate (z-0) with subtle +-5px counter-shift */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 select-none"
        style={{
          transform:
            'translate3d(calc(var(--px, 0) * -5px), calc(var(--py, 0) * -4px), 0) scale(1.015)',
        }}
      >
      {customHeroBgImageUrl ? (
        <img
          src={customHeroBgImageUrl}
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          decoding="sync"
          className="hero-bg-anchor pointer-events-none absolute inset-0 z-0 h-full w-full object-cover select-none"
          style={{
            '--bg-anchor-mobile': HERO_BG.mobile.anchor,
            '--bg-scale-mobile': HERO_BG.mobile.scale,
            '--bg-anchor-tablet': HERO_BG.tablet.anchor,
            '--bg-scale-tablet': HERO_BG.tablet.scale,
            '--bg-anchor-desktop': HERO_BG.desktop.anchor,
            '--bg-scale-desktop': HERO_BG.desktop.scale,
          }}
        />
      ) : (
        <picture className="pointer-events-none absolute inset-0 z-0 h-full w-full select-none">
          <source
            media="(max-width: 767px)"
            srcSet="/images/hero-bg-mobile.webp"
            type="image/webp"
          />
          <source
            media="(min-width: 768px)"
            srcSet="/images/hero-bg-desktop.webp"
            type="image/webp"
          />
          <img
            src="/images/hero-bg.png"
            alt=""
            aria-hidden="true"
            fetchPriority="high"
            decoding="sync"
            className="hero-bg-anchor h-full w-full object-cover"
            style={{
              '--bg-anchor-mobile': HERO_BG.mobile.anchor,
              '--bg-scale-mobile': HERO_BG.mobile.scale,
              '--bg-anchor-tablet': HERO_BG.tablet.anchor,
              '--bg-scale-tablet': HERO_BG.tablet.scale,
              '--bg-anchor-desktop': HERO_BG.desktop.anchor,
              '--bg-scale-desktop': HERO_BG.desktop.scale,
            }}
          />
        </picture>
      )}
      </div>

      {/* Top misty-silver legibility gradient for stacked/portrait views */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-[52%] bg-gradient-to-b from-[#ECEEF1]/80 via-[#ECEEF1]/45 to-transparent lg:landscape:hidden"
      />

      {/* Bottom-Left Editorial Edge Mark (Desktop Landscape) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-8 left-7 z-20 hidden flex-col items-center gap-3 lg:landscape:flex"
      >
        <span
          className="font-mono-label text-[10px] tracking-[0.26em] text-[#111114]/55 uppercase"
          style={{ writingMode: 'vertical-rl' }}
        >
          IND / STUDIO
        </span>
        <span className="h-14 w-px bg-black/35" />
        <span className="flex h-4 w-4 items-center justify-center rounded-full border border-[#B91C1C]/60">
          <span className="h-1.5 w-1.5 rounded-full bg-[#B91C1C]" />
        </span>
      </div>

      {/* Right Edge Ticks & Bottom-Right 4-Point Star (Desktop Landscape) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-28 right-7 bottom-8 z-20 hidden flex-col items-center justify-between lg:landscape:flex"
      >
        <div className="flex flex-col items-center gap-2 opacity-40">
          <span className="h-3 w-px bg-[#27272A]" />
          <span className="h-px w-2 bg-[#27272A]" />
          <span className="h-16 w-px bg-[#27272A]/60" />
          <span className="h-px w-1.5 bg-[#27272A]" />
        </div>

        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-7 w-7 text-[#27272A]"
        >
          <path
            d="M12 0L14.2 9.8L24 12L14.2 14.2L12 24L9.8 14.2L0 12L9.8 9.8L12 0Z"
            fill="currentColor"
          />
        </svg>
      </div>

      {/* LAYER 3: Typography & CTA Block (z-20) */}
      <div
        className="hero-text-container relative z-20 w-full md:z-10"
        style={{
          '--text-pt-mobile': HERO_TEXT.mobile.paddingTop,
          '--text-pl-mobile': HERO_TEXT.mobile.paddingLeft,
          '--text-pr-mobile': HERO_TEXT.mobile.paddingRight,
          '--text-anchor-mobile': HERO_TEXT.mobile.anchor,
          '--text-align-mobile': ANCHOR_FLEX[HERO_TEXT.mobile.anchor],
          '--text-ml-mobile': ANCHOR_ML[HERO_TEXT.mobile.anchor],
          '--text-mr-mobile': ANCHOR_MR[HERO_TEXT.mobile.anchor],
          '--text-origin-mobile': HERO_TEXT.mobile.anchor,
          '--text-x-mobile': HERO_TEXT.mobile.offsetX,
          '--text-y-mobile': HERO_TEXT.mobile.offsetY,
          '--text-scale-mobile': HERO_TEXT.mobile.scale,
          '--title-size-mobile': HERO_TEXT.mobile.titleSize,
          '--title-sx-mobile': HERO_TEXT.mobile.titleScaleX,
          '--title-sy-mobile': HERO_TEXT.mobile.titleScaleY,
          '--text-pt-tablet': HERO_TEXT.tablet.paddingTop,
          '--text-pl-tablet': HERO_TEXT.tablet.paddingLeft,
          '--text-pr-tablet': HERO_TEXT.tablet.paddingRight,
          '--text-anchor-tablet': HERO_TEXT.tablet.anchor,
          '--text-align-tablet': ANCHOR_FLEX[HERO_TEXT.tablet.anchor],
          '--text-ml-tablet': ANCHOR_ML[HERO_TEXT.tablet.anchor],
          '--text-mr-tablet': ANCHOR_MR[HERO_TEXT.tablet.anchor],
          '--text-origin-tablet': HERO_TEXT.tablet.anchor,
          '--text-x-tablet': HERO_TEXT.tablet.offsetX,
          '--text-y-tablet': HERO_TEXT.tablet.offsetY,
          '--text-scale-tablet': HERO_TEXT.tablet.scale,
          '--title-size-tablet': HERO_TEXT.tablet.titleSize,
          '--title-sx-tablet': HERO_TEXT.tablet.titleScaleX,
          '--title-sy-tablet': HERO_TEXT.tablet.titleScaleY,
          '--text-pt-desktop': HERO_TEXT.desktop.paddingTop,
          '--text-pl-desktop': HERO_TEXT.desktop.paddingLeft,
          '--text-pr-desktop': HERO_TEXT.desktop.paddingRight,
          '--text-anchor-desktop': HERO_TEXT.desktop.anchor,
          '--text-align-desktop': ANCHOR_FLEX[HERO_TEXT.desktop.anchor],
          '--text-ml-desktop': ANCHOR_ML[HERO_TEXT.desktop.anchor],
          '--text-mr-desktop': ANCHOR_MR[HERO_TEXT.desktop.anchor],
          '--text-origin-desktop': HERO_TEXT.desktop.anchor,
          '--text-x-desktop': HERO_TEXT.desktop.offsetX,
          '--text-y-desktop': HERO_TEXT.desktop.offsetY,
          '--text-scale-desktop': HERO_TEXT.desktop.scale,
          '--title-size-desktop': HERO_TEXT.desktop.titleSize,
          '--title-sx-desktop': HERO_TEXT.desktop.titleScaleX,
          '--title-sy-desktop': HERO_TEXT.desktop.titleScaleY,
        }}
      >
        <div className="hero-text-block w-full max-w-3xl">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
            className="flex w-full flex-col"
            style={{ alignItems: 'inherit' }}
          >
            <p className="mb-1.5 text-xs font-bold tracking-[0.26em] uppercase sm:mb-2 sm:text-sm md:text-base md:tracking-[0.28em] lg:landscape:mb-4 lg:landscape:text-[17px] xl:landscape:text-[19px]">
              <span className="text-[#111114]">CG SAPPHIRE </span>
              <span className="text-[#991B1B] lg:landscape:text-[#8B1519]">STUDIO</span>
            </p>

            <h1 className="font-display hero-title-responsive my-3 inline-block bg-gradient-to-tr from-[#0B0B0D] via-[#2A0709] to-[#8B1519] bg-clip-text leading-[0.88] tracking-[0.01em] whitespace-nowrap text-transparent uppercase select-none md:my-0 md:leading-[0.95] lg:landscape:my-7 lg:landscape:leading-[0.85] xl:landscape:my-9">
              INDRANIL ROY
            </h1>

            <p className="mt-2 mb-4 text-[15px] font-normal text-[#18181B] sm:mt-4 sm:mb-7 sm:text-lg md:text-[21px] lg:landscape:mt-4 lg:landscape:mb-8 xl:landscape:text-[24px]">
              Creative vision. Technical execution.
            </p>

            <button
              type="button"
              onClick={handleExploreClick}
              className="group inline-block cursor-pointer rounded-[6px] border border-[#18181B] p-[3px] transition-colors duration-300 hover:border-[#991B1B] lg:landscape:rounded-[7px] lg:landscape:border-[1.5px] lg:landscape:p-[3.5px]"
            >
              <span className="block rounded-[3px] bg-[#18181B] px-7 py-2.5 text-[15px] font-normal tracking-wide text-white transition-colors duration-300 group-hover:bg-[#991B1B] md:px-8 lg:landscape:rounded-[4px] lg:landscape:px-10 lg:landscape:py-3 lg:landscape:text-[16px] xl:landscape:px-12 xl:landscape:py-3.5 xl:landscape:text-[18px]">
                Explore Work
              </span>
            </button>
          </motion.div>
        </div>
      </div>

      {/* LAYER 2: Foreground Cutout Portrait (z-10 mobile, z-20 desktop) */}
      <div
        draggable={false}
        onDragStart={(e) => e.preventDefault()}
        className="pointer-events-none relative z-10 flex w-full flex-1 items-end justify-center select-none md:z-20 lg:landscape:static lg:landscape:w-auto lg:landscape:flex-none"
      >
        {customHeroLandscapeImageUrl && (
          <img
            src={customHeroLandscapeImageUrl}
            alt="Indranil Roy"
            fetchPriority="high"
            decoding="sync"
            draggable={false}
            onDragStart={(e) => e.preventDefault()}
            onClick={handlePortraitClick}
            className={`hero-portrait-mask hero-portrait-responsive hidden select-none drop-shadow-[0_18px_28px_rgba(17,17,20,0.18)] md:z-20 md:landscape:block ${
              effectSettings.heroCursorToggleEnabled
                ? activeCursorMode === 'normal'
                  ? 'pointer-events-auto cursor-pointer'
                  : 'pointer-events-auto'
                : 'pointer-events-none'
            }`}
            style={{
              translate: 'calc(var(--px, 0) * 10px) calc(var(--py, 0) * 7px)',
              WebkitUserDrag: 'none',
              userSelect: 'none',
              '--portrait-w-mobile': HERO_PORTRAIT.mobile.width,
              '--portrait-max-w-mobile': HERO_PORTRAIT.mobile.maxWidth,
              '--portrait-max-h-mobile': HERO_PORTRAIT.mobile.maxHeight,
              '--portrait-pos-mobile': HERO_PORTRAIT.mobile.anchor,
              '--portrait-x-mobile': HERO_PORTRAIT.mobile.offsetX,
              '--portrait-y-mobile': HERO_PORTRAIT.mobile.offsetY,
              '--portrait-w-tablet': HERO_PORTRAIT.tablet.width,
              '--portrait-max-w-tablet': HERO_PORTRAIT.tablet.maxWidth,
              '--portrait-max-h-tablet': HERO_PORTRAIT.tablet.maxHeight,
              '--portrait-pos-tablet': HERO_PORTRAIT.tablet.anchor,
              '--portrait-x-tablet': HERO_PORTRAIT.tablet.offsetX,
              '--portrait-y-tablet': HERO_PORTRAIT.tablet.offsetY,
              '--portrait-right-desktop': HERO_PORTRAIT.desktop.right,
              '--portrait-h-desktop': HERO_PORTRAIT.desktop.height,
              '--portrait-max-h-desktop': HERO_PORTRAIT.desktop.maxHeight,
              '--portrait-pos-desktop': HERO_PORTRAIT.desktop.anchor,
              '--portrait-x-desktop': HERO_PORTRAIT.desktop.offsetX,
              '--portrait-y-desktop': HERO_PORTRAIT.desktop.offsetY,
            }}
          />
        )}
        {customHeroImageUrl ? (
          <img
            src={customHeroImageUrl}
            alt="Indranil Roy"
            fetchPriority="high"
            decoding="sync"
            draggable={false}
            onDragStart={(e) => e.preventDefault()}
            onClick={handlePortraitClick}
            className={`hero-portrait-mask hero-portrait-responsive select-none drop-shadow-[0_18px_28px_rgba(17,17,20,0.18)] md:z-20 portrait:h-auto! portrait:max-h-[68svh]! portrait:w-[110%]! portrait:max-w-none! portrait:shrink-0! md:portrait:max-h-[70svh]! lg:portrait:max-h-[74svh]! ${
              effectSettings.heroCursorToggleEnabled
                ? activeCursorMode === 'normal'
                  ? 'pointer-events-auto cursor-pointer'
                  : 'pointer-events-auto'
                : 'pointer-events-none'
            } ${customHeroLandscapeImageUrl ? 'md:landscape:hidden' : ''}`}
            style={{
              translate: 'calc(var(--px, 0) * 10px) calc(var(--py, 0) * 7px)',
              WebkitUserDrag: 'none',
              userSelect: 'none',
              '--portrait-w-mobile': HERO_PORTRAIT.mobile.width,
              '--portrait-max-w-mobile': HERO_PORTRAIT.mobile.maxWidth,
              '--portrait-max-h-mobile': HERO_PORTRAIT.mobile.maxHeight,
              '--portrait-pos-mobile': HERO_PORTRAIT.mobile.anchor,
              '--portrait-x-mobile': HERO_PORTRAIT.mobile.offsetX,
              '--portrait-y-mobile': HERO_PORTRAIT.mobile.offsetY,
              '--portrait-w-tablet': HERO_PORTRAIT.tablet.width,
              '--portrait-max-w-tablet': HERO_PORTRAIT.tablet.maxWidth,
              '--portrait-max-h-tablet': HERO_PORTRAIT.tablet.maxHeight,
              '--portrait-pos-tablet': HERO_PORTRAIT.tablet.anchor,
              '--portrait-x-tablet': HERO_PORTRAIT.tablet.offsetX,
              '--portrait-y-tablet': HERO_PORTRAIT.tablet.offsetY,
              '--portrait-right-desktop': HERO_PORTRAIT.desktop.right,
              '--portrait-h-desktop': HERO_PORTRAIT.desktop.height,
              '--portrait-max-h-desktop': HERO_PORTRAIT.desktop.maxHeight,
              '--portrait-pos-desktop': HERO_PORTRAIT.desktop.anchor,
              '--portrait-x-desktop': HERO_PORTRAIT.desktop.offsetX,
              '--portrait-y-desktop': HERO_PORTRAIT.desktop.offsetY,
            }}
          />
        ) : (
          <picture
            className={`pointer-events-none flex justify-center select-none lg:landscape:block ${
              customHeroLandscapeImageUrl ? 'md:landscape:hidden' : ''
            }`}
          >
            <source
              media="(max-width: 767px)"
              srcSet="/images/hero-mobile.webp"
              type="image/webp"
            />
            <source
              media="(min-width: 768px)"
              srcSet="/images/hero-desktop.webp"
              type="image/webp"
            />
            <img
              src="/images/hero.png"
              alt="Indranil Roy"
              fetchPriority="high"
              decoding="sync"
              draggable={false}
              onDragStart={(e) => e.preventDefault()}
              onClick={handlePortraitClick}
              className={`hero-portrait-mask hero-portrait-responsive select-none drop-shadow-[0_18px_28px_rgba(17,17,20,0.18)] md:z-20 portrait:h-auto! portrait:max-h-[68svh]! portrait:w-[110%]! portrait:max-w-none! portrait:shrink-0! md:portrait:max-h-[70svh]! lg:portrait:max-h-[74svh]! ${
                effectSettings.heroCursorToggleEnabled
                  ? activeCursorMode === 'normal'
                    ? 'pointer-events-auto cursor-pointer'
                    : 'pointer-events-auto'
                  : 'pointer-events-none'
              }`}
              style={{
                translate: 'calc(var(--px, 0) * 10px) calc(var(--py, 0) * 7px)',
                WebkitUserDrag: 'none',
                userSelect: 'none',
                '--portrait-w-mobile': HERO_PORTRAIT.mobile.width,
                '--portrait-max-w-mobile': HERO_PORTRAIT.mobile.maxWidth,
                '--portrait-max-h-mobile': HERO_PORTRAIT.mobile.maxHeight,
                '--portrait-pos-mobile': HERO_PORTRAIT.mobile.anchor,
                '--portrait-x-mobile': HERO_PORTRAIT.mobile.offsetX,
                '--portrait-y-mobile': HERO_PORTRAIT.mobile.offsetY,
                '--portrait-w-tablet': HERO_PORTRAIT.tablet.width,
                '--portrait-max-w-tablet': HERO_PORTRAIT.tablet.maxWidth,
                '--portrait-max-h-tablet': HERO_PORTRAIT.tablet.maxHeight,
                '--portrait-pos-tablet': HERO_PORTRAIT.tablet.anchor,
                '--portrait-x-tablet': HERO_PORTRAIT.tablet.offsetX,
                '--portrait-y-tablet': HERO_PORTRAIT.tablet.offsetY,
                '--portrait-right-desktop': HERO_PORTRAIT.desktop.right,
                '--portrait-h-desktop': HERO_PORTRAIT.desktop.height,
                '--portrait-max-h-desktop': HERO_PORTRAIT.desktop.maxHeight,
                '--portrait-pos-desktop': HERO_PORTRAIT.desktop.anchor,
                '--portrait-x-desktop': HERO_PORTRAIT.desktop.offsetX,
                '--portrait-y-desktop': HERO_PORTRAIT.desktop.offsetY,
              }}
            />
          </picture>
        )}
      </div>
    </section>
  )
}
