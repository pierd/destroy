import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { TOOLS, TOOLS_BY_ID, type Particle, type ToolContext, type ToolId } from '../lib/tools'
import {
  createTermite,
  drawParticle,
  drawTermite,
  updateParticle,
  updateTermite,
  type Termite,
} from '../lib/effects'
import { audio } from '../lib/audio'

const MAX_DIMENSION = 2400
const DISCRETE_STEP = 14

const SCALE_KEY = 'destroyer:scale'

/** The user's last chosen effect size, if any. */
function initialScale(): number {
  try {
    const saved = Number(localStorage.getItem(SCALE_KEY))
    if (saved >= 0.5 && saved <= 3) return saved
  } catch {
    // storage may be unavailable (private mode etc.)
  }
  return 1
}

/**
 * Canvas pixels per on-screen CSS pixel. Effects are authored in screen pixels,
 * so a large photo shrunk onto a phone screen still gets visibly sized damage.
 */
function pixelRatio(canvas: HTMLCanvasElement): number {
  const w = canvas.getBoundingClientRect().width
  return w > 0 ? canvas.width / w : 1
}

interface PointerState {
  active: boolean
  x: number
  y: number
  px: number
  py: number
  lastX: number
  lastY: number
  lastApply: number
}

interface CanvasRefs {
  baseRef: RefObject<HTMLCanvasElement | null>
  damageRef: RefObject<HTMLCanvasElement | null>
  fxRef: RefObject<HTMLCanvasElement | null>
}

export function useDestroyer(image: HTMLImageElement, refs: CanvasRefs) {
  const { baseRef, damageRef, fxRef } = refs

  const [tool, setTool] = useState<ToolId>('hammer')
  const [muted, setMuted] = useState(false)
  const [scale, setScale] = useState(initialScale)

  const toolRef = useRef(tool)
  useEffect(() => {
    toolRef.current = tool
  }, [tool])

  const scaleRef = useRef(scale)
  useEffect(() => {
    scaleRef.current = scale
    try {
      localStorage.setItem(SCALE_KEY, String(scale))
    } catch {
      // ignore
    }
  }, [scale])

  const particles = useRef<Particle[]>([])
  const termites = useRef<Termite[]>([])
  const pointer = useRef<PointerState>({
    active: false,
    x: 0,
    y: 0,
    px: 0,
    py: 0,
    lastX: 0,
    lastY: 0,
    lastApply: 0,
  })
  const soundHandle = useRef<{ stop: () => void } | null>(null)

  const toolContext = useCallback((): ToolContext | null => {
    const damage = damageRef.current?.getContext('2d')
    const base = baseRef.current
    if (!damage || !base) return null
    const s = scaleRef.current * pixelRatio(base)
    return {
      damage,
      width: base.width,
      height: base.height,
      scale: s,
      addParticle: (p) => particles.current.push(p),
      addTermite: (x, y) => termites.current.push(createTermite(x, y, s)),
    }
  }, [baseRef, damageRef])

  // --- set up canvases from the image ------------------------------------
  useEffect(() => {
    const base = baseRef.current
    const damage = damageRef.current
    const fx = fxRef.current
    if (!base || !damage || !fx) return

    let w = image.naturalWidth || image.width
    let h = image.naturalHeight || image.height
    const scale = Math.min(1, MAX_DIMENSION / Math.max(w, h))
    w = Math.round(w * scale)
    h = Math.round(h * scale)

    for (const c of [base, damage, fx]) {
      c.width = w
      c.height = h
    }

    const bctx = base.getContext('2d')
    if (bctx) {
      bctx.clearRect(0, 0, w, h)
      bctx.drawImage(image, 0, 0, w, h)
    }
    damage.getContext('2d')?.clearRect(0, 0, w, h)
    fx.getContext('2d')?.clearRect(0, 0, w, h)
    particles.current = []
    termites.current = []
  }, [image, baseRef, damageRef, fxRef])

  // --- animation loop -----------------------------------------------------
  useEffect(() => {
    let raf = 0
    let last = performance.now()

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const fx = fxRef.current
      const damage = damageRef.current?.getContext('2d')
      const ctx = fx?.getContext('2d')

      // keep applying continuous tools while the pointer is held, rate-limited
      // by time so the effect density is independent of the refresh rate
      const p = pointer.current
      if (p.active) {
        const active = TOOLS_BY_ID[toolRef.current]
        if (active.continuous && now - p.lastApply >= active.rate) {
          const tc = toolContext()
          if (tc) active.apply(tc, p.x, p.y, p.px, p.py)
          p.lastApply = now
          p.px = p.x
          p.py = p.y
        }
      }

      if (ctx && fx) {
        ctx.clearRect(0, 0, fx.width, fx.height)

        const ps = particles.current
        for (let i = ps.length - 1; i >= 0; i--) {
          if (updateParticle(ps[i], dt)) drawParticle(ctx, ps[i])
          else ps.splice(i, 1)
        }

        if (damage) {
          const ts = termites.current
          for (let i = ts.length - 1; i >= 0; i--) {
            if (updateTermite(ts[i], dt, damage, fx.width, fx.height)) drawTermite(ctx, ts[i])
            else ts.splice(i, 1)
          }
        }
      }

      raf = requestAnimationFrame(frame)
    }

    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [toolContext, damageRef, fxRef])

  // --- mute sync ----------------------------------------------------------
  useEffect(() => {
    audio.setMuted(muted)
  }, [muted])

  // --- keyboard shortcuts -------------------------------------------------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key)
      if (n >= 1 && n <= TOOLS.length) setTool(TOOLS[n - 1].id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // --- pointer plumbing ---------------------------------------------------
  const toCanvas = useCallback((clientX: number, clientY: number) => {
    const fx = fxRef.current!
    const rect = fx.getBoundingClientRect()
    const scaleX = fx.width / rect.width
    const scaleY = fx.height / rect.height
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    }
  }, [fxRef])

  const applyDiscrete = useCallback(
    (x: number, y: number) => {
      const tc = toolContext()
      if (!tc) return
      const active = TOOLS_BY_ID[toolRef.current]
      active.apply(tc, x, y, x, y)
      pointer.current.lastApply = performance.now()
      if (!muted) audio.playOneShot(active.id)
    },
    [toolContext, muted],
  )

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        // some browsers reject capture for synthetic/edge-case pointers
      }
      audio.resume()
      const { x, y } = toCanvas(e.clientX, e.clientY)
      const p = pointer.current
      p.active = true
      p.x = x
      p.y = y
      p.px = x
      p.py = y
      p.lastX = x
      p.lastY = y
      p.lastApply = 0

      const active = TOOLS_BY_ID[toolRef.current]
      if (active.continuous) {
        soundHandle.current = audio.startLoop(active.id)
      } else {
        applyDiscrete(x, y)
      }
    },
    [toCanvas, applyDiscrete],
  )

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const p = pointer.current
      if (!p.active) return
      const { x, y } = toCanvas(e.clientX, e.clientY)
      p.x = x
      p.y = y
      const active = TOOLS_BY_ID[toolRef.current]
      if (!active.continuous) {
        const step = DISCRETE_STEP * pixelRatio(e.currentTarget)
        const movedEnough = Math.hypot(x - p.lastX, y - p.lastY) >= step
        const cooledDown = performance.now() - p.lastApply >= active.rate
        if (movedEnough && cooledDown) {
          p.lastX = x
          p.lastY = y
          applyDiscrete(x, y)
        }
      }
    },
    [toCanvas, applyDiscrete],
  )

  const endStroke = useCallback(() => {
    pointer.current.active = false
    soundHandle.current?.stop()
    soundHandle.current = null
  }, [])

  const reset = useCallback(() => {
    const damage = damageRef.current
    const fx = fxRef.current
    damage?.getContext('2d')?.clearRect(0, 0, damage.width, damage.height)
    fx?.getContext('2d')?.clearRect(0, 0, fx.width, fx.height)
    particles.current = []
    termites.current = []
  }, [damageRef, fxRef])

  const save = useCallback(() => {
    const base = baseRef.current
    const damage = damageRef.current
    if (!base || !damage) return
    const out = document.createElement('canvas')
    out.width = base.width
    out.height = base.height
    const ctx = out.getContext('2d')
    if (!ctx) return
    ctx.drawImage(base, 0, 0)
    ctx.drawImage(damage, 0, 0)
    const link = document.createElement('a')
    link.download = 'destroyed.png'
    link.href = out.toDataURL('image/png')
    link.click()
  }, [baseRef, damageRef])

  const toggleMute = useCallback(() => setMuted((m) => !m), [])

  return {
    tool,
    setTool,
    muted,
    toggleMute,
    scale,
    setScale,
    reset,
    save,
    onPointerDown,
    onPointerMove,
    onPointerUp: endStroke,
    onPointerCancel: endStroke,
    onPointerLeave: endStroke,
  }
}
