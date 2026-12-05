let activeRafId = 0

/**
 * Smoothly scrolls to a section element or ID using an ease-out curve
 * (fast start, smooth deceleration to a stop), accounting for the fixed Navbar.
 */
export function scrollToSection(targetOrId, { duration = 720 } = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return

  const targetEl =
    typeof targetOrId === 'string'
      ? document.getElementById(targetOrId)
      : targetOrId
  if (!targetEl) return

  const headerEl = document.querySelector('header')
  const navHeight = headerEl ? headerEl.getBoundingClientRect().height : 64
  const startY = window.scrollY
  const targetY = Math.max(
    0,
    startY + targetEl.getBoundingClientRect().top - navHeight
  )

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.scrollTo(0, targetY)
    return
  }

  if (activeRafId) {
    window.cancelAnimationFrame(activeRafId)
    activeRafId = 0
  }

  const distance = targetY - startY
  if (Math.abs(distance) < 2) return

  const startTime = performance.now()
  let cancelled = false

  const cancel = () => {
    cancelled = true
    if (activeRafId) {
      window.cancelAnimationFrame(activeRafId)
      activeRafId = 0
    }
    cleanup()
  }

  const cleanup = () => {
    window.removeEventListener('wheel', cancel)
    window.removeEventListener('touchstart', cancel)
    window.removeEventListener('keydown', cancel)
  }

  window.addEventListener('wheel', cancel, { passive: true, once: true })
  window.addEventListener('touchstart', cancel, { passive: true, once: true })
  window.addEventListener('keydown', cancel, { passive: true, once: true })

  const step = (now) => {
    if (cancelled) return
    const elapsed = now - startTime
    const t = Math.min(1, elapsed / duration)
    // Ease-out quart: brisk start, smooth deceleration to a slow stop
    const eased = 1 - Math.pow(1 - t, 4)
    window.scrollTo(0, startY + distance * eased)

    if (t < 1) {
      activeRafId = window.requestAnimationFrame(step)
    } else {
      activeRafId = 0
      cleanup()
    }
  }

  activeRafId = window.requestAnimationFrame(step)
}
