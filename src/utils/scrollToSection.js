let activeScrollCancel = null

const CANCEL_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  ' ',
  'Home',
  'End',
])

function resolveTargetElement(targetOrId) {
  if (typeof document === 'undefined' || !targetOrId) return null
  if (typeof targetOrId !== 'string') return targetOrId
  const cleanId = targetOrId.replace(/^#/, '')
  if (cleanId === 'hero') return document.querySelector('section[aria-label="Hero"]') || document.body
  const direct = document.getElementById(cleanId)
  if (direct) return direct
  if (cleanId === 'work') return document.getElementById('selected-work')
  return null
}

/**
 * Smoothly scrolls to a section element or ID using an ease-out curve
 * (fast start, smooth deceleration to a stop), dynamically accounting
 * for the fixed Navbar height and cancelling on user scroll input.
 */
export function scrollToSection(
  targetOrId,
  {
    duration = 350,
    onComplete,
    onCancel,
    ignoreWheelDirection = null, // 'down' | 'up' | null
  } = {}
) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {}
  }

  const isHeroTarget =
    targetOrId === 'hero' || targetOrId === '#hero' || targetOrId === 0
  const targetEl = isHeroTarget ? null : resolveTargetElement(targetOrId)
  if (!isHeroTarget && !targetEl) return () => {}

  if (activeScrollCancel) {
    activeScrollCancel()
    activeScrollCancel = null
  }

  const headerEl = document.querySelector('header')
  const navHeight = headerEl ? headerEl.getBoundingClientRect().height : 64
  const startY = window.scrollY
  const targetY = isHeroTarget
    ? 0
    : Math.max(0, startY + targetEl.getBoundingClientRect().top - navHeight)

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.scrollTo(0, targetY)
    onComplete?.()
    return () => {}
  }

  const distance = targetY - startY
  if (Math.abs(distance) < 2) {
    onComplete?.()
    return () => {}
  }

  let rafId = 0
  let finished = false
  const startTime = performance.now()

  const cleanup = () => {
    window.removeEventListener('wheel', handleWheelInterrupt)
    window.removeEventListener('touchstart', handleTouchInterrupt)
    window.removeEventListener('keydown', handleKeyInterrupt)
  }

  const cancel = () => {
    if (finished) return
    finished = true
    if (rafId) {
      window.cancelAnimationFrame(rafId)
      rafId = 0
    }
    cleanup()
    if (activeScrollCancel === cancel) {
      activeScrollCancel = null
    }
    onCancel?.()
  }

  const handleWheelInterrupt = (e) => {
    if (ignoreWheelDirection === 'down' && e.deltaY >= 0) return
    if (ignoreWheelDirection === 'up' && e.deltaY <= 0) return
    cancel()
  }
  const handleTouchInterrupt = () => cancel()
  const handleKeyInterrupt = (e) => {
    if (CANCEL_KEYS.has(e.key)) cancel()
  }

  activeScrollCancel = cancel
  window.requestAnimationFrame(() => {
    if (finished) return
    window.addEventListener('wheel', handleWheelInterrupt, { passive: true })
    window.addEventListener('touchstart', handleTouchInterrupt, { passive: true })
    window.addEventListener('keydown', handleKeyInterrupt, { passive: true })
  })

  const step = (now) => {
    if (finished) return
    const elapsed = now - startTime
    const t = Math.min(1, elapsed / duration)
    // Ease-out cubic: fast start, smooth stop
    const eased = 1 - Math.pow(1 - t, 3)
    window.scrollTo(0, startY + distance * eased)

    if (t < 1) {
      rafId = window.requestAnimationFrame(step)
    } else {
      finished = true
      rafId = 0
      cleanup()
      if (activeScrollCancel === cancel) {
        activeScrollCancel = null
      }
      onComplete?.()
    }
  }

  rafId = window.requestAnimationFrame(step)
  return cancel
}
