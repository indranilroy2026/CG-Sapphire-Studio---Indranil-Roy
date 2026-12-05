import { useEffect, useRef } from 'react'

const TRAIL_COUNT = 12
const TRAIL_COLORS = Array.from({ length: TRAIL_COUNT }, (_, i) =>
  i % 2 === 0 ? '#9E1B24' : '#111114'
)

const INTERACTIVE_SELECTOR = 'a, button, [role="button"], summary'
const FORM_SELECTOR = 'input, textarea, select, [contenteditable="true"]'

export default function CustomCursor() {
  const rootRef = useRef(null)
  const mainDotRef = useRef(null)
  const trailRefs = useRef([])

  useEffect(() => {
    if (typeof window === 'undefined') return

    const fineMq = window.matchMedia('(pointer: fine)')
    const reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!fineMq.matches || reducedMq.matches) return

    const styleEl = document.createElement('style')
    styleEl.setAttribute('data-custom-cursor', 'true')
    styleEl.textContent = `
      html.has-custom-cursor,
      html.has-custom-cursor body,
      html.has-custom-cursor a,
      html.has-custom-cursor button,
      html.has-custom-cursor [role="button"],
      html.has-custom-cursor label {
        cursor: none !important;
      }
      html.has-custom-cursor input,
      html.has-custom-cursor textarea,
      html.has-custom-cursor select,
      html.has-custom-cursor [contenteditable="true"] {
        cursor: auto !important;
      }
      html.has-custom-cursor input[type="text"],
      html.has-custom-cursor input[type="email"],
      html.has-custom-cursor input[type="password"],
      html.has-custom-cursor input[type="search"],
      html.has-custom-cursor input[type="url"],
      html.has-custom-cursor textarea {
        cursor: text !important;
      }
    `
    document.head.appendChild(styleEl)
    document.documentElement.classList.add('has-custom-cursor')

    let targetX = -100
    let targetY = -100
    let prevX = -100
    let prevY = -100
    let smoothSpeed = 0
    let currentScale = 1
    let visible = false
    let overForm = false
    let isHoveringInteractive = false
    let rafId = 0

    const points = Array.from({ length: TRAIL_COUNT + 1 }, () => ({ x: -100, y: -100 }))

    const syncVisibility = () => {
      const root = rootRef.current
      if (!root) return
      root.style.opacity = visible && !overForm ? '1' : '0'
    }

    const tick = () => {
      const rawSpeed = Math.hypot(targetX - prevX, targetY - prevY)
      prevX = targetX
      prevY = targetY

      smoothSpeed += (rawSpeed - smoothSpeed) * 0.14
      if (smoothSpeed < 0.05 && rawSpeed === 0) {
        smoothSpeed = 0
      }

      // Head dot follows pointer tightly for zero-lag feel
      points[0].x += (targetX - points[0].x) * 0.65
      points[0].y += (targetY - points[0].y) * 0.65

      let moving =
        smoothSpeed > 0.05 ||
        Math.abs(targetX - points[0].x) >= 0.08 ||
        Math.abs(targetY - points[0].y) >= 0.08

      if (
        Math.abs(targetX - points[0].x) < 0.08 &&
        Math.abs(targetY - points[0].y) < 0.08
      ) {
        points[0].x = targetX
        points[0].y = targetY
      }

      const speedNorm = Math.min(1, smoothSpeed / 55)
      const velocityScale = 1.0 + speedNorm * 2.0
      const hoverMinScale = isHoveringInteractive ? 1.5 : 1.0
      const targetScale = Math.max(hoverMinScale, velocityScale)
      currentScale += (targetScale - currentScale) * 0.16

      if (Math.abs(targetScale - currentScale) >= 0.005) {
        moving = true
      } else {
        currentScale = targetScale
      }

      // Trailing dots follow previous dot smoothly and tuck under head when idle
      for (let i = 1; i <= TRAIL_COUNT; i += 1) {
        const prev = points[i - 1]
        const curr = points[i]
        curr.x += (prev.x - curr.x) * 0.42
        curr.y += (prev.y - curr.y) * 0.42

        if (Math.abs(prev.x - curr.x) >= 0.08 || Math.abs(prev.y - curr.y) >= 0.08) {
          moving = true
        } else {
          curr.x = prev.x
          curr.y = prev.y
        }
      }

      const mainEl = mainDotRef.current
      if (mainEl) {
        mainEl.style.transform = `translate3d(${points[0].x.toFixed(2)}px, ${points[0].y.toFixed(2)}px, 0) translate(-50%, -50%) scale(${currentScale.toFixed(3)})`
        mainEl.style.backgroundColor = isHoveringInteractive ? '#9E1B24' : '#111114'
        mainEl.style.boxShadow = isHoveringInteractive
          ? '0 0 0 2px rgba(158, 27, 36, 0.32)'
          : 'none'
      }

      // Smoothly ramp active trail count from ~1.5 faint dots at slow speed up to 12 at high speed
      const activeTrailFloat = 1.5 + speedNorm * (TRAIL_COUNT - 1.5)

      for (let i = 0; i < TRAIL_COUNT; i += 1) {
        const el = trailRefs.current[i]
        if (el) {
          const p = points[i + 1]
          const tucked =
            Math.abs(p.x - points[0].x) < 0.5 && Math.abs(p.y - points[0].y) < 0.5
          const activationWeight = Math.max(0, Math.min(1, activeTrailFloat - i))
          const trailScale = Math.max(0.15, currentScale * Math.pow(0.84, i + 1))
          const baseOpacity = 0.34 * (1 - i / (TRAIL_COUNT + 1))
          const finalOpacity = tucked
            ? 0
            : baseOpacity * activationWeight * (0.35 + 0.65 * speedNorm)

          el.style.transform = `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, 0) translate(-50%, -50%) scale(${trailScale.toFixed(3)})`
          el.style.opacity = finalOpacity.toFixed(3)
        }
      }

      if (!moving) {
        rafId = 0
        return
      }
      rafId = window.requestAnimationFrame(tick)
    }

    const schedule = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const handlePointerMove = (e) => {
      if (e.pointerType === 'touch') return
      const firstShow = !visible
      targetX = e.clientX
      targetY = e.clientY

      if (firstShow) {
        prevX = targetX
        prevY = targetY
        for (let i = 0; i <= TRAIL_COUNT; i += 1) {
          points[i].x = targetX
          points[i].y = targetY
        }
      }

      const targetEl = e.target instanceof Element ? e.target : null
      overForm = Boolean(targetEl?.closest(FORM_SELECTOR))
      isHoveringInteractive = !overForm && Boolean(targetEl?.closest(INTERACTIVE_SELECTOR))
      visible = true
      syncVisibility()
      schedule()
    }

    const handleMouseLeave = () => {
      visible = false
      isHoveringInteractive = false
      overForm = false
      syncVisibility()
    }

    const handlePreferenceChange = () => {
      if (!fineMq.matches || reducedMq.matches) {
        visible = false
        syncVisibility()
        document.documentElement.classList.remove('has-custom-cursor')
        if (rafId) {
          window.cancelAnimationFrame(rafId)
          rafId = 0
        }
      }
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    document.addEventListener('mouseleave', handleMouseLeave)
    window.addEventListener('blur', handleMouseLeave)
    fineMq.addEventListener?.('change', handlePreferenceChange)
    reducedMq.addEventListener?.('change', handlePreferenceChange)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      document.removeEventListener('mouseleave', handleMouseLeave)
      window.removeEventListener('blur', handleMouseLeave)
      fineMq.removeEventListener?.('change', handlePreferenceChange)
      reducedMq.removeEventListener?.('change', handlePreferenceChange)
      if (rafId) window.cancelAnimationFrame(rafId)
      document.documentElement.classList.remove('has-custom-cursor')
      styleEl.remove()
    }
  }, [])

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999] opacity-0 transition-opacity duration-150"
    >
      {TRAIL_COLORS.map((color, idx) => (
        <span
          key={idx}
          ref={(el) => {
            trailRefs.current[idx] = el
          }}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '8px',
            height: '8px',
            borderRadius: '9999px',
            backgroundColor: color,
            opacity: 0,
            willChange: 'transform, opacity',
            transform: 'translate3d(-100px, -100px, 0) translate(-50%, -50%) scale(0.15)',
          }}
        />
      ))}
      <span
        ref={mainDotRef}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '8px',
          height: '8px',
          borderRadius: '9999px',
          backgroundColor: '#111114',
          border: '1px solid #F5F2EB',
          boxSizing: 'border-box',
          willChange: 'transform',
          transition: 'background-color 150ms ease, box-shadow 150ms ease',
          transform: 'translate3d(-100px, -100px, 0) translate(-50%, -50%) scale(1)',
        }}
      />
    </div>
  )
}
