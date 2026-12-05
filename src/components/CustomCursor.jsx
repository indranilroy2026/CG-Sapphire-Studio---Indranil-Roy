import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import {
  useActiveCursorMode,
  useEffectSettings,
} from '../utils/effectSettings'

const CHAIN_NODES = 6 // Short 6-node spine keeps physical tail length compact
const POOL_SIZE = 15 // 5 primary evenly-spaced dots + 10 midpoint gap-fill dots
const TRAIL_COLORS = Array.from({ length: POOL_SIZE }, (_, i) =>
  i % 2 === 0 ? '#9E1B24' : '#111114'
)

const SPARK_POOL_SIZE = 24 // Supports overlapping 12-particle click bursts with zero allocations
const BURST_COUNT = 12
const SPARK_META = Array.from({ length: SPARK_POOL_SIZE }, (_, i) => {
  const isGold = i % 2 === 0
  const isStreak = i % 3 !== 0
  return {
    color: isGold ? '#F6D983' : '#9E1B24',
    glow: isGold
      ? '0 0 6px rgba(246, 217, 131, 0.85)'
      : '0 0 6px rgba(158, 27, 36, 0.7)',
    w: isStreak ? 5.5 : 3.5,
    h: isStreak ? 2 : 3.5,
  }
})

const INTERACTIVE_SELECTOR = 'a, button, [role="button"], summary'
const FORM_SELECTOR = 'input, textarea, select, [contenteditable="true"]'

export default function CustomCursor() {
  const { pathname } = useLocation()
  const [effectSettings] = useEffectSettings()
  const [activeCursorMode] = useActiveCursorMode()
  const normalizedPath = pathname.toLowerCase()
  const isAdminRoute = normalizedPath === '/admin' || normalizedPath.startsWith('/admin/')
  const customCursorEnabled = !isAdminRoute && activeCursorMode === 'circle'
  const clickSparksEnabled = !isAdminRoute && effectSettings.clickSparksEnabled

  const rootRef = useRef(null)
  const mainDotRef = useRef(null)
  const trailRefs = useRef([])
  const sparkRefs = useRef([])
  const lastPointerRef = useRef({
    x: -100,
    y: -100,
    hasPosition: false,
    insideViewport: false,
    overForm: false,
    isHoveringInteractive: false,
  })

  // Always track latest pointer coordinates on fine-pointer devices, even in 'normal' mode
  useEffect(() => {
    if (typeof window === 'undefined') return
    const fineMq = window.matchMedia('(pointer: fine)')

    const recordPointer = (e) => {
      if (!fineMq.matches || e.pointerType === 'touch') return
      const targetEl = e.target instanceof Element ? e.target : null
      const overForm = Boolean(targetEl?.closest(FORM_SELECTOR))
      const isHoveringInteractive = !overForm && Boolean(targetEl?.closest(INTERACTIVE_SELECTOR))
      lastPointerRef.current = {
        x: e.clientX,
        y: e.clientY,
        hasPosition: true,
        insideViewport: true,
        overForm,
        isHoveringInteractive,
      }
    }

    const markOutside = () => {
      lastPointerRef.current.insideViewport = false
    }

    window.addEventListener('pointermove', recordPointer, { passive: true })
    window.addEventListener('pointerdown', recordPointer, { passive: true })
    window.addEventListener('click', recordPointer, { passive: true })
    document.addEventListener('mouseleave', markOutside)
    window.addEventListener('blur', markOutside)

    return () => {
      window.removeEventListener('pointermove', recordPointer)
      window.removeEventListener('pointerdown', recordPointer)
      window.removeEventListener('click', recordPointer)
      document.removeEventListener('mouseleave', markOutside)
      window.removeEventListener('blur', markOutside)
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return

    if (!customCursorEnabled && !clickSparksEnabled) {
      document.documentElement.classList.remove('has-custom-cursor')
      if (rootRef.current) rootRef.current.style.opacity = '0'
      return
    }

    const fineMq = window.matchMedia('(pointer: fine)')
    const reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!fineMq.matches || reducedMq.matches) {
      document.documentElement.classList.remove('has-custom-cursor')
      return
    }

    let styleEl = null
    if (customCursorEnabled) {
      styleEl = document.createElement('style')
      styleEl.setAttribute('data-custom-cursor', 'true')
      styleEl.textContent = `
        html.has-custom-cursor,
        html.has-custom-cursor *:not(input):not(textarea):not(select):not([contenteditable="true"]) {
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
    } else {
      document.documentElement.classList.remove('has-custom-cursor')
      if (mainDotRef.current) mainDotRef.current.style.opacity = '0'
      for (let i = 0; i < POOL_SIZE; i += 1) {
        if (trailRefs.current[i]) trailRefs.current[i].style.opacity = '0'
      }
    }

    const snap = lastPointerRef.current
    const canSnapOnMount = customCursorEnabled && snap.hasPosition && snap.insideViewport

    let targetX = canSnapOnMount ? snap.x : -100
    let targetY = canSnapOnMount ? snap.y : -100
    let prevX = targetX
    let prevY = targetY
    let smoothSpeed = 0
    let overForm = canSnapOnMount ? snap.overForm : false
    let isHoveringInteractive = canSnapOnMount ? snap.isHoveringInteractive : false
    let currentScale = isHoveringInteractive ? 1.5 : 1
    let visible = canSnapOnMount
    let rafId = 0
    let sparkWriteIdx = 0

    const points = Array.from({ length: CHAIN_NODES }, () => ({ x: targetX, y: targetY }))
    const sparks = Array.from({ length: SPARK_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      angle: 0,
      bornAt: 0,
      life: 520,
    }))

    const syncVisibility = () => {
      const root = rootRef.current
      if (!root) return
      const anyActiveSpark = clickSparksEnabled && sparks.some((s) => s.active)
      const showRoot = (customCursorEnabled && visible && !overForm) || anyActiveSpark
      root.style.opacity = showRoot ? '1' : '0'
      if (mainDotRef.current) {
        mainDotRef.current.style.opacity =
          customCursorEnabled && visible && !overForm ? '1' : '0'
      }
    }

    const tick = (now) => {
      let moving = false

      if (customCursorEnabled) {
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

        if (
          smoothSpeed > 0.05 ||
          Math.abs(targetX - points[0].x) >= 0.08 ||
          Math.abs(targetY - points[0].y) >= 0.08
        ) {
          moving = true
        } else {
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

        // Short 6-node spine with snappy 0.44 lerp keeps physical tail length compact
        for (let i = 1; i < CHAIN_NODES; i += 1) {
          const prev = points[i - 1]
          const curr = points[i]
          curr.x += (prev.x - curr.x) * 0.44
          curr.y += (prev.y - curr.y) * 0.44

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
          mainEl.style.opacity = visible && !overForm ? '1' : '0'
        }

        const midpointWeight = Math.max(0, Math.min(1, (speedNorm - 0.1) / 0.42))

        for (let i = 0; i < POOL_SIZE; i += 1) {
          const el = trailRefs.current[i]
          if (!el) continue

          const t = (i + 1) / POOL_SIZE
          const scaledT = t * (CHAIN_NODES - 1)
          const segIdx = Math.min(CHAIN_NODES - 2, Math.floor(scaledT))
          const frac = scaledT - segIdx

          const px = points[segIdx].x + (points[segIdx + 1].x - points[segIdx].x) * frac
          const py = points[segIdx].y + (points[segIdx + 1].y - points[segIdx].y) * frac

          const tucked =
            Math.abs(px - points[0].x) < 0.5 && Math.abs(py - points[0].y) < 0.5
          const isPrimary = (i + 1) % 3 === 0
          const activationWeight = isPrimary ? 1 : midpointWeight
          const trailScale = Math.max(0.15, currentScale * Math.pow(0.28, t))
          const baseOpacity = 0.34 * (1 - t * 0.82)
          const finalOpacity = tucked
            ? 0
            : baseOpacity * activationWeight * (0.4 + 0.6 * speedNorm)

          el.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0) translate(-50%, -50%) scale(${trailScale.toFixed(3)})`
          el.style.opacity = finalOpacity.toFixed(3)
        }
      }

      if (clickSparksEnabled) {
        const ts = now || performance.now()
        for (let i = 0; i < SPARK_POOL_SIZE; i += 1) {
          const s = sparks[i]
          const el = sparkRefs.current[i]
          if (!s.active || !el) continue

          const age = ts - s.bornAt
          if (age >= s.life) {
            s.active = false
            el.style.opacity = '0'
            continue
          }

          moving = true
          const progress = age / s.life
          s.x += s.vx
          s.y += s.vy
          s.vx *= 0.93
          s.vy = s.vy * 0.93 + 0.045

          const alpha = Math.max(0, 1 - progress * progress)
          const scale = Math.max(0.2, 1.15 - progress * 0.75)
          el.style.transform = `translate3d(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px, 0) translate(-50%, -50%) rotate(${s.angle.toFixed(1)}deg) scale(${scale.toFixed(3)})`
          el.style.opacity = (alpha * 0.9).toFixed(3)
        }
      }

      if (!moving) {
        syncVisibility()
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

    if (canSnapOnMount) {
      const mainEl = mainDotRef.current
      if (mainEl) {
        mainEl.style.transform = `translate3d(${targetX.toFixed(2)}px, ${targetY.toFixed(2)}px, 0) translate(-50%, -50%) scale(${currentScale.toFixed(3)})`
        mainEl.style.backgroundColor = isHoveringInteractive ? '#9E1B24' : '#111114'
        mainEl.style.boxShadow = isHoveringInteractive
          ? '0 0 0 2px rgba(158, 27, 36, 0.32)'
          : 'none'
      }
      syncVisibility()
      schedule()
    }

    const handlePointerMove = (e) => {
      if (!customCursorEnabled || e.pointerType === 'touch') return
      const firstShow = !visible
      targetX = e.clientX
      targetY = e.clientY

      if (firstShow) {
        prevX = targetX
        prevY = targetY
        for (let i = 0; i < CHAIN_NODES; i += 1) {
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

    const handlePointerDown = (e) => {
      if (
        !clickSparksEnabled ||
        e.pointerType === 'touch' ||
        e.button !== 0 ||
        reducedMq.matches
      ) {
        return
      }
      const now = performance.now()
      const cx = e.clientX
      const cy = e.clientY

      for (let i = 0; i < BURST_COUNT; i += 1) {
        const slot = sparks[sparkWriteIdx]
        sparkWriteIdx = (sparkWriteIdx + 1) % SPARK_POOL_SIZE

        const baseAngle = (i / BURST_COUNT) * Math.PI * 2
        const angleRad = baseAngle + (Math.random() - 0.5) * 0.42
        const speed = 1.9 + Math.random() * 2.8
        slot.active = true
        slot.x = cx
        slot.y = cy
        slot.vx = Math.cos(angleRad) * speed
        slot.vy = Math.sin(angleRad) * speed - 0.55
        slot.angle = (angleRad * 180) / Math.PI
        slot.bornAt = now
        slot.life = 460 + Math.random() * 140
      }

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

    if (customCursorEnabled) {
      window.addEventListener('pointermove', handlePointerMove, { passive: true })
      document.addEventListener('mouseleave', handleMouseLeave)
      window.addEventListener('blur', handleMouseLeave)
    }
    if (clickSparksEnabled) {
      window.addEventListener('pointerdown', handlePointerDown, { passive: true })
    }
    fineMq.addEventListener?.('change', handlePreferenceChange)
    reducedMq.addEventListener?.('change', handlePreferenceChange)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('mouseleave', handleMouseLeave)
      window.removeEventListener('blur', handleMouseLeave)
      fineMq.removeEventListener?.('change', handlePreferenceChange)
      reducedMq.removeEventListener?.('change', handlePreferenceChange)
      if (rafId) window.cancelAnimationFrame(rafId)
      document.documentElement.classList.remove('has-custom-cursor')
      styleEl?.remove()
      for (let i = 0; i < SPARK_POOL_SIZE; i += 1) {
        if (sparkRefs.current[i]) sparkRefs.current[i].style.opacity = '0'
      }
    }
  }, [customCursorEnabled, clickSparksEnabled])

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999] opacity-0 transition-opacity duration-150"
    >
      {SPARK_META.map((meta, idx) => (
        <span
          key={`spark-${idx}`}
          ref={(el) => {
            sparkRefs.current[idx] = el
          }}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: `${meta.w}px`,
            height: `${meta.h}px`,
            borderRadius: '9999px',
            backgroundColor: meta.color,
            boxShadow: meta.glow,
            opacity: 0,
            willChange: 'transform, opacity',
            transform: 'translate3d(-100px, -100px, 0) translate(-50%, -50%) scale(0.2)',
          }}
        />
      ))}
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
